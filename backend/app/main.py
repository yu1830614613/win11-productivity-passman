import csv
import io
import json
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Body, Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from . import crud, models, schemas, security
from .audit import audit_event
from .batch_import import ImportParseError, normalize_record, parse_import_payload
from .bootstrap import ensure_seed_data
from .config import settings
from .database import get_db
from .deps import get_current_user, require_admin
from .errors import api_error, sqlalchemy_exception_handler, unexpected_exception_handler, validation_exception_handler
from . import service

@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_seed_data()
    EMAIL_LOG.parent.mkdir(parents=True, exist_ok=True)
    EMAIL_LOG.touch(exist_ok=True)
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=False,
    allow_methods=['*'],
    allow_headers=['*'],
)

app.add_exception_handler(RequestValidationError, validation_exception_handler)
app.add_exception_handler(SQLAlchemyError, sqlalchemy_exception_handler)
app.add_exception_handler(Exception, unexpected_exception_handler)


@app.exception_handler(HTTPException)
def http_exception_handler(_: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={'detail': exc.detail})


@app.exception_handler(404)
def not_found_handler(_: Request, __):
    return JSONResponse(status_code=404, content={'detail': 'Route not found. Check path and method.'})


@app.exception_handler(405)
def method_not_allowed_handler(_: Request, __):
    return JSONResponse(status_code=405, content={'detail': 'Method not allowed for this path.'})


EMAIL_LOG = Path(settings.mail_log_path)
ALLOWED_CONFIG_KEYS = {'sync_enabled', 'email_reset_enabled'}
ATTACHMENTS_ROOT = Path(settings.note_attachments_root)
ATTACHMENTS_DIR = Path(settings.note_attachments_dir)
ensure_seed_data()
ATTACHMENTS_ROOT.mkdir(parents=True, exist_ok=True)
ATTACHMENTS_DIR.mkdir(parents=True, exist_ok=True)


def _is_admin_user(user: Any) -> bool:
    return bool(user and getattr(user, 'is_admin', False))


def _parse_batch_mode(payload: Any) -> str:
    mode = 'overwrite'
    if isinstance(payload, dict):
        mode = str(payload.get('mode', 'overwrite')).lower().strip()
    if mode not in {'overwrite', 'skip'}:
        raise HTTPException(status_code=400, detail='mode must be overwrite or skip')
    return mode


def _validate_import_limits(items_count: int, raw_size: int | None = None) -> None:
    if raw_size is not None and raw_size > settings.max_import_body_bytes:
        raise HTTPException(status_code=413, detail='Import payload too large')
    if items_count > settings.max_import_rows:
        raise HTTPException(status_code=400, detail=f'Import rows exceed limit: {settings.max_import_rows}')


def _sanitize_optional_text(value: Any, max_len: int) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    if len(text) > max_len:
        return text[:max_len]
    return text


def _to_csv_text(rows: list[dict[str, Any]]) -> str:
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)
    return output.getvalue()


def _password_export_row(row: models.PasswordEntry, include_secret: bool) -> dict[str, Any]:
    return {
        'id': row.id,
        'title': row.title,
        'username': row.username,
        'secret': row.secret if include_secret else None,
        'url': row.url,
        'category': row.category,
        'tags': crud.tags_to_list(row.tags),
        'notes': row.notes,
        'created_at': row.created_at.isoformat() if row.created_at else None,
        'updated_at': row.updated_at.isoformat() if row.updated_at else None,
        'deleted_at': row.deleted_at.isoformat() if row.deleted_at else None,
    }


@app.get('/health')
def health():
    return {'ok': True}


@app.get('/api/health')
def api_health():
    return {'ok': True}


def _folder_out(row: models.Folder) -> schemas.FolderOut:
    return schemas.FolderOut.model_validate(row)


@app.post('/api/auth/register', response_model=schemas.TokenOut)
def register(payload: schemas.RegisterIn, db: Session = Depends(get_db)):
    if crud.get_user_by_email(db, payload.email):
        raise HTTPException(status_code=400, detail='Email already registered')
    user = crud.create_user(db, payload.email, payload.password, is_admin=False)
    audit_event('auth.register', actor=user.email, resource='user', resource_id=user.id)
    return {'access_token': security.create_access_token(user.email, user.is_admin), 'token_type': 'bearer'}


@app.post('/api/auth/login', response_model=schemas.TokenOut)
def login(payload: schemas.LoginIn, db: Session = Depends(get_db)):
    user = crud.authenticate_user(db, payload.email, payload.password)
    if not user:
        audit_event('auth.login', actor=payload.email, resource='user', status='failed')
        raise HTTPException(status_code=401, detail='Invalid credentials')
    audit_event('auth.login', actor=user.email, resource='user', resource_id=user.id)
    return {'access_token': security.create_access_token(user.email, user.is_admin), 'token_type': 'bearer'}


@app.get('/api/auth/me', response_model=schemas.UserPublic)
def me(user=Depends(get_current_user)):
    return user


def _mask_token(token: str) -> str:
    if len(token) <= 10:
        return '*' * len(token)
    return f'{token[:4]}…{token[-4:]}'


@app.post('/api/auth/password-reset/request')
def request_reset(payload: schemas.ResetRequestIn, db: Session = Depends(get_db)):
    user = crud.get_user_by_email(db, payload.email)
    if user:
        rt, token = crud.create_reset_token(db, user)
        prev = EMAIL_LOG.read_text(encoding='utf-8') if EMAIL_LOG.exists() else ''
        EMAIL_LOG.write_text(
            prev + f'RESET_EMAIL to={user.email} token={_mask_token(token)} expires_at={rt.expires_at.isoformat()}\n',
            encoding='utf-8',
        )
        audit_event('auth.password_reset.request', actor=user.email, resource='reset_token', resource_id=rt.id, details={'token': _mask_token(token)})
    return {'ok': True}


@app.post('/api/auth/password-reset/confirm')
def confirm_reset(payload: schemas.ResetPasswordIn, db: Session = Depends(get_db)):
    rt = crud.consume_reset_token(db, payload.token)
    if not rt:
        raise HTTPException(status_code=400, detail='Invalid or expired token')
    crud.set_new_password(db, rt.user, payload.new_password)
    audit_event('auth.password_reset.confirm', actor=rt.user.email, resource='reset_token', resource_id=rt.id)
    return {'ok': True}


@app.post('/api/passwords/generate', response_model=schemas.GeneratedPasswordOut)
def gen_password(length: int = Query(20, ge=12, le=64)):
    return {'password': security.generate_password(length)}


def _password_out(item: models.PasswordEntry):
    return schemas.PasswordEntryOut(
        id=item.id,
        title=item.title,
        username=item.username,
        url=item.url,
        category=item.category,
        parent_id=item.parent_id,
        tags=crud.tags_to_list(item.tags),
        notes=item.notes,
        created_at=item.created_at,
        updated_at=item.updated_at,
        deleted_at=item.deleted_at,
    )


def _password_detail_out(item: models.PasswordEntry):
    data = _password_out(item).model_dump()
    data['secret'] = item.secret
    return schemas.PasswordEntryDetailOut(**data)


def _notebook_out(item: models.Notebook):
    return schemas.NotebookOut(
        id=item.id,
        title=item.title,
        parent_id=item.parent_id,
        is_pinned=item.is_pinned,
        is_favorite=item.is_favorite,
        created_at=item.created_at,
        updated_at=item.updated_at,
        deleted_at=item.deleted_at,
    )


def _folder_out(item: models.Folder):
    return schemas.FolderOut(
        id=item.id,
        notebook_id=item.notebook_id,
        parent_id=item.parent_id,
        title=item.title,
        is_pinned=item.is_pinned,
        is_favorite=item.is_favorite,
        created_at=item.created_at,
        updated_at=item.updated_at,
        deleted_at=item.deleted_at,
    )


def _note_out(item: models.Note):
    return schemas.NoteOut(
        id=item.id,
        notebook_id=item.notebook_id,
        folder_id=item.folder_id,
        title=item.title,
        content=item.content,
        tags=crud.tags_to_list(item.tags),
        created_at=item.created_at,
        updated_at=item.updated_at,
        last_edited_at=getattr(item, 'last_edited_at', None),
        deleted_at=item.deleted_at,
    )


def _todo_out(item: models.Todo):
    return schemas.TodoOut(
        id=item.id,
        title=item.title,
        description=item.description,
        due_date=item.due_date,
        reminder_at=item.reminder_at,
        parent_id=item.parent_id,
        is_done=item.is_done,
        is_pinned=item.is_pinned,
        is_favorite=item.is_favorite,
        created_at=item.created_at,
        updated_at=item.updated_at,
        deleted_at=item.deleted_at,
    )


def _note_template_out(item: models.NoteTemplate):
    return schemas.NoteTemplateOut(
        id=item.id,
        title=item.title,
        content=item.body,
        tags=crud.tags_to_list(item.tags),
        created_at=item.created_at,
        updated_at=item.updated_at,
        deleted_at=item.deleted_at,
    )


def _note_template_draft(item: models.NoteTemplate):
    body = item.body or ''
    content = body.replace('{{title}}', item.title)
    return schemas.NoteTemplateDraftOut(
        title=item.title,
        content=content,
        tags=crud.tags_to_list(item.tags),
        source_template_id=item.id,
    )


def _extract_note_links(content: str | None) -> list[str]:
    if not content:
        return []
    import re
    found = []
    for raw in re.findall(r'\[\[([^\]]+)\]\]', content):
        item = raw.strip()
        if item and item not in found:
            found.append(item)
    return found


def _get_owned_note_or_404(db: Session, user_id: int, note_id: int) -> models.Note:
    note = db.get(models.Note, note_id)
    if not note or note.user_id != user_id or note.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    return note


def _attachment_kind_from_mime(mime_type: str | None) -> str | None:
    if not mime_type:
        return None
    if mime_type.startswith('image/'):
        return 'image'
    if mime_type.startswith('audio/'):
        return 'audio'
    if mime_type.startswith('video/'):
        return 'video'
    return None


def _note_attachment_out(item: models.NoteAttachment) -> schemas.NoteAttachmentOut:
    return schemas.NoteAttachmentOut(
        id=item.id,
        user_id=item.user_id,
        note_id=item.note_id,
        kind=item.kind,
        original_name=item.original_name,
        mime_type=item.mime_type,
        size_bytes=item.size_bytes,
        storage_path=item.storage_path,
        url=item.url,
        created_at=item.created_at,
    )


@app.get('/api/uploads/notes/{attachment_id}')
def serve_note_attachment(attachment_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    attachment = db.get(models.NoteAttachment, attachment_id)
    if not attachment or attachment.user_id != user.id:
        raise HTTPException(status_code=404, detail='Not found')
    file_path = Path(attachment.storage_path)
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail='File not found')
    return FileResponse(path=file_path, media_type=attachment.mime_type, filename=attachment.original_name)


@app.get('/api/passwords', response_model=list[schemas.PasswordEntryOut])
def list_passwords(
    query: str | None = Query(None),
    category: str | None = Query(None),
    tag: str | None = Query(None),
    has_secret: bool | None = Query(None),
    deleted: bool = Query(False),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = service.list_passwords(db, user.id, query=query, category=category, tag=tag, has_secret=has_secret, deleted=deleted)
    return [_password_out(x) for x in rows]


@app.get('/api/passwords/{item_id}', response_model=schemas.PasswordEntryDetailOut)
def get_password(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.PasswordEntry, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    return _password_detail_out(row)


@app.post('/api/passwords', response_model=schemas.PasswordEntryOut)
def create_password(payload: schemas.PasswordEntryCreate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = models.PasswordEntry(
        user_id=user.id,
        title=payload.title,
        username=payload.username,
        secret=payload.secret,
        url=payload.url,
        category=payload.category,
        parent_id=payload.parent_id,
        tags=crud.parse_tags(payload.tags),
        notes=payload.notes,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('password.create', actor=user.email, resource='password_entry', resource_id=row.id, details={'title': row.title})
    return _password_out(row)


@app.post('/api/passwords/batch', response_model=schemas.PasswordBatchImportResult)
async def import_passwords(
    request: Request,
    payload: Any = Body(None),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    if raw_body and len(raw_body) > settings.max_import_body_bytes:
        raise HTTPException(status_code=413, detail='Import payload too large')

    if isinstance(payload, (dict, list, str)) and payload is not None:
        data_source = payload
    else:
        data_source = raw_body.decode('utf-8').strip()

    try:
        items, _ = parse_import_payload(data_source)
    except ImportParseError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    _validate_import_limits(len(items), len(raw_body) if raw_body else None)
    mode = _parse_batch_mode(payload)

    results: list[schemas.PasswordBatchImportRowResult] = []
    success = 0
    failure = 0

    for item in items:
        row_number = item.row_number
        data = normalize_record(item.data) if item.data else {}
        title = _sanitize_optional_text(data.get('title'), schemas.MAX_TITLE_LEN)
        if not title:
            results.append(schemas.PasswordBatchImportRowResult(row_number=row_number, status='failed', reason='title is required'))
            failure += 1
            continue

        username = _sanitize_optional_text(data.get('username'), schemas.MAX_USERNAME_LEN)
        existing = db.scalar(
            select(models.PasswordEntry).where(
                models.PasswordEntry.user_id == user.id,
                models.PasswordEntry.deleted_at.is_(None),
                models.PasswordEntry.title == title,
                models.PasswordEntry.username == username,
            )
        )

        if existing and mode == 'skip':
            results.append(schemas.PasswordBatchImportRowResult(row_number=row_number, status='skipped', item_id=existing.id, reason='duplicate skipped'))
            success += 1
            continue

        try:
            if existing:
                row = existing
            else:
                row = models.PasswordEntry(user_id=user.id)
                db.add(row)

            row.title = title
            row.username = username
            row.secret = _sanitize_optional_text(data.get('secret'), schemas.MAX_SECRET_LEN)
            row.url = _sanitize_optional_text(data.get('url'), schemas.MAX_URL_LEN)
            row.category = _sanitize_optional_text(data.get('category'), schemas.MAX_CATEGORY_LEN)
            row.notes = _sanitize_optional_text(data.get('notes'), schemas.MAX_NOTE_LEN)

            db.commit()
            db.refresh(row)
            status = 'updated' if existing else 'created'
            results.append(schemas.PasswordBatchImportRowResult(row_number=row_number, status=status, item_id=row.id))
            success += 1
            audit_event('password.batch_import.row', actor=user.email, resource='password_entry', resource_id=row.id, details={'row_number': row_number, 'status': status})
        except Exception as exc:
            db.rollback()
            results.append(schemas.PasswordBatchImportRowResult(row_number=row_number, status='failed', reason='import failed'))
            failure += 1
            audit_event('password.batch_import.row', actor=user.email, resource='password_entry', status='failed', details={'row_number': row_number, 'reason': str(exc)[:120]})

    return schemas.PasswordBatchImportResult(success_count=success, failure_count=failure, results=results)


@app.put('/api/passwords/{item_id}', response_model=schemas.PasswordEntryOut)
def update_password(item_id: int, payload: schemas.PasswordEntryUpdate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.PasswordEntry, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    for k, v in payload.model_dump(exclude_unset=True).items():
        if k == 'tags':
            setattr(row, k, crud.parse_tags(v))
        elif k == 'parent_id' and v is not None:
            # Simple check to prevent direct self-reference
            if v == row.id:
                raise HTTPException(status_code=400, detail="Cannot set parent to self")
            setattr(row, k, v)
        else:
            setattr(row, k, v)
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('password.update', actor=user.email, resource='password_entry', resource_id=row.id, details={'title': row.title})
    return _password_out(row)


@app.post('/api/passwords/batch-delete', response_model=schemas.PasswordBatchDeleteResult)
def batch_delete_passwords(payload: schemas.PasswordBatchDeleteRequest, user=Depends(get_current_user), db: Session = Depends(get_db)):
    deleted_ids, missing_ids = service.batch_soft_delete(db, models.PasswordEntry, user.id, payload.ids)
    audit_event('password.batch_delete', actor=user.email, resource='password_entry', details={'deleted_ids': deleted_ids, 'missing_ids': missing_ids})
    return {'ok': True, 'deleted_ids': deleted_ids, 'missing_ids': missing_ids}


@app.delete('/api/passwords/{item_id}')
def delete_password(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.PasswordEntry, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = crud.now_utc()
    db.add(row)
    db.commit()
    audit_event('password.delete', actor=user.email, resource='password_entry', resource_id=row.id)
    return {'ok': True}


@app.get('/api/passwords/export')
def export_passwords(
    format: str = Query('json'),
    include_secret: bool = Query(False),
    include_deleted: bool = Query(False),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(models.PasswordEntry).where(models.PasswordEntry.user_id == user.id)
    if include_deleted:
        stmt = stmt.where(models.PasswordEntry.deleted_at.is_not(None))
    else:
        stmt = stmt.where(models.PasswordEntry.deleted_at.is_(None))
    rows = db.scalars(stmt.order_by(models.PasswordEntry.id)).all()

    if len(rows) > settings.max_export_rows:
        raise HTTPException(status_code=400, detail=f'Export rows exceed limit: {settings.max_export_rows}')

    data = [_password_export_row(row, include_secret) for row in rows]
    fmt = format.lower().strip()
    if fmt == 'json':
        audit_event('password.export', actor=user.email, resource='password_entry', details={'format': 'json', 'count': len(data), 'include_secret': include_secret})
        return {'count': len(data), 'items': data}
    if fmt == 'csv':
        csv_rows = []
        for item in data:
            flat = dict(item)
            flat['tags'] = ','.join(item.get('tags') or [])
            csv_rows.append(flat)
        csv_text = _to_csv_text(csv_rows or [{'id': '', 'title': '', 'username': '', 'secret': '', 'url': '', 'category': '', 'tags': '', 'notes': '', 'created_at': '', 'updated_at': '', 'deleted_at': ''}])
        audit_event('password.export', actor=user.email, resource='password_entry', details={'format': 'csv', 'count': len(data), 'include_secret': include_secret})
        return StreamingResponse(
            iter([csv_text]),
            media_type='text/csv; charset=utf-8',
            headers={'Content-Disposition': 'attachment; filename=passwords-export.csv'},
        )

    raise HTTPException(status_code=400, detail='format must be json or csv')


@app.get('/api/notebooks', response_model=list[schemas.NotebookOut])
def list_notebooks(query: str | None = Query(None), deleted: bool = Query(False), user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = service.list_notebooks(db, user.id, query=query, deleted=deleted)
    return [_notebook_out(x) for x in rows]


@app.post('/api/notebooks', response_model=schemas.NotebookOut)
def create_notebook(payload: schemas.NotebookCreate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.parent_id is not None:
        parent = db.get(models.Notebook, payload.parent_id)
        if not parent or parent.user_id != user.id or parent.deleted_at:
            raise HTTPException(status_code=404, detail='Parent notebook not found')
    row = models.Notebook(
        user_id=user.id,
        parent_id=payload.parent_id,
        title=payload.title,
        is_pinned=payload.is_pinned,
        is_favorite=payload.is_favorite,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('notebook.create', actor=user.email, resource='notebook', resource_id=row.id, details={'title': row.title})
    return _notebook_out(row)


@app.put('/api/notebooks/{item_id}', response_model=schemas.NotebookOut)
def update_notebook(item_id: int, payload: schemas.NotebookUpdate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Notebook, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    changes = payload.model_dump(exclude_unset=True)
    if 'parent_id' in changes and changes['parent_id'] is not None:
        parent = db.get(models.Notebook, changes['parent_id'])
        if not parent or parent.user_id != user.id or parent.deleted_at or parent.id == row.id:
            raise HTTPException(status_code=404, detail='Parent notebook not found')
    for k, v in changes.items():
        setattr(row, k, v)
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('notebook.update', actor=user.email, resource='notebook', resource_id=row.id, details={'title': row.title})
    return _notebook_out(row)


@app.delete('/api/notebooks/{item_id}')
def delete_notebook(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Notebook, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = crud.now_utc()
    db.add(row)
    db.commit()
    audit_event('notebook.delete', actor=user.email, resource='notebook', resource_id=row.id)
    return {'ok': True}


@app.post('/api/notebooks/{item_id}/restore', response_model=schemas.NotebookOut)
def restore_notebook(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Notebook, item_id)
    if not row or row.user_id != user.id or not row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = None
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('notebook.restore', actor=user.email, resource='notebook', resource_id=row.id)
    return _notebook_out(row)


@app.get('/api/folders', response_model=list[schemas.FolderOut])
def list_folders(notebook_id: int | None = Query(None), query: str | None = Query(None), deleted: bool = Query(False), user=Depends(get_current_user), db: Session = Depends(get_db)):
    rows = service.list_folders(db, user.id, notebook_id=notebook_id, query=query, deleted=deleted)
    return [_folder_out(x) for x in rows]


@app.post('/api/folders', response_model=schemas.FolderOut)
def create_folder(payload: schemas.FolderCreate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    notebook = crud.get_notebook(db, user.id, payload.notebook_id)
    if not notebook or notebook.deleted_at:
        raise HTTPException(status_code=404, detail='Notebook not found')
    if payload.parent_id is not None:
        parent = db.get(models.Folder, payload.parent_id)
        if not parent or parent.user_id != user.id or parent.deleted_at or parent.notebook_id != payload.notebook_id:
            raise HTTPException(status_code=404, detail='Parent folder not found')
    row = models.Folder(user_id=user.id, notebook_id=payload.notebook_id, parent_id=payload.parent_id, title=payload.title)
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('folder.create', actor=user.email, resource='folder', resource_id=row.id, details={'title': row.title, 'notebook_id': row.notebook_id})
    return _folder_out(row)


@app.put('/api/folders/{item_id}', response_model=schemas.FolderOut)
def update_folder(item_id: int, payload: schemas.FolderUpdate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Folder, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    changes = payload.model_dump(exclude_unset=True)
    if 'notebook_id' in changes and changes['notebook_id'] is not None:
        notebook = crud.get_notebook(db, user.id, changes['notebook_id'])
        if not notebook or notebook.deleted_at:
            raise HTTPException(status_code=404, detail='Notebook not found')
    if 'parent_id' in changes and changes['parent_id'] is not None:
        parent = db.get(models.Folder, changes['parent_id'])
        if not parent or parent.user_id != user.id or parent.deleted_at:
            raise HTTPException(status_code=404, detail='Parent folder not found')
    for k, v in changes.items():
        setattr(row, k, v)
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('folder.update', actor=user.email, resource='folder', resource_id=row.id, details={'title': row.title, 'notebook_id': row.notebook_id})
    return _folder_out(row)


@app.delete('/api/folders/{item_id}')
def delete_folder(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Folder, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = crud.now_utc()
    db.add(row)
    db.commit()
    audit_event('folder.delete', actor=user.email, resource='folder', resource_id=row.id)
    return {'ok': True}


@app.post('/api/folders/{item_id}/restore', response_model=schemas.FolderOut)
def restore_folder(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Folder, item_id)
    if not row or row.user_id != user.id or not row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = None
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('folder.restore', actor=user.email, resource='folder', resource_id=row.id)
    return _folder_out(row)


@app.get('/api/notes', response_model=list[schemas.NoteOut])
def list_notes(
    query: str | None = Query(None),
    tag: str | None = Query(None),
    scope: str | None = Query(None),
    deleted: bool = Query(False),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = service.list_notes(db, user.id, query=query, tag=tag, scope=scope, deleted=deleted)
    return [_note_out(x) for x in rows]


@app.post('/api/notes', response_model=schemas.NoteOut)
def create_note(payload: schemas.NoteCreate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.notebook_id is not None:
        notebook = crud.get_notebook(db, user.id, payload.notebook_id)
        if not notebook or notebook.deleted_at:
            raise HTTPException(status_code=404, detail='Notebook not found')
    if payload.folder_id is not None:
        folder = crud.get_folder(db, user.id, payload.folder_id)
        if not folder or folder.deleted_at:
            raise HTTPException(status_code=404, detail='Folder not found')
    row = models.Note(
        user_id=user.id,
        notebook_id=payload.notebook_id,
        folder_id=payload.folder_id,
        title=payload.title,
        content=payload.content,
        tags=crud.parse_tags(payload.tags),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('note.create', actor=user.email, resource='note', resource_id=row.id, details={'title': row.title, 'notebook_id': row.notebook_id, 'folder_id': row.folder_id})
    return _note_out(row)


@app.put('/api/notes/{item_id}', response_model=schemas.NoteOut)
def update_note(item_id: int, payload: schemas.NoteUpdate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Note, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    changes = payload.model_dump(exclude_unset=True)
    if 'notebook_id' in changes and changes['notebook_id'] is not None:
        notebook = crud.get_notebook(db, user.id, changes['notebook_id'])
        if not notebook or notebook.deleted_at:
            raise HTTPException(status_code=404, detail='Notebook not found')
    if 'folder_id' in changes and changes['folder_id'] is not None:
        folder = crud.get_folder(db, user.id, changes['folder_id'])
        if not folder or folder.deleted_at:
            raise HTTPException(status_code=404, detail='Folder not found')
    for k, v in changes.items():
        setattr(row, k, crud.parse_tags(v) if k == 'tags' else v)
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('note.update', actor=user.email, resource='note', resource_id=row.id, details={'title': row.title, 'notebook_id': row.notebook_id, 'folder_id': row.folder_id})
    return _note_out(row)


@app.delete('/api/notes/{item_id}')
def delete_note(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Note, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = crud.now_utc()
    db.add(row)
    db.commit()
    audit_event('note.delete', actor=user.email, resource='note', resource_id=row.id)
    return {'ok': True}


@app.post('/api/notes/batch-delete', response_model=schemas.NoteBatchDeleteResult)
def batch_delete_notes(payload: schemas.NoteBatchDeleteRequest, user=Depends(get_current_user), db: Session = Depends(get_db)):
    deleted_ids, missing_ids = service.batch_soft_delete(db, models.Note, user.id, payload.ids)
    audit_event('note.batch_delete', actor=user.email, resource='note', details={'deleted_ids': deleted_ids, 'missing_ids': missing_ids})
    return {'ok': True, 'deleted_ids': deleted_ids, 'missing_ids': missing_ids}


@app.post('/api/notes/{item_id}/restore', response_model=schemas.NoteOut)
def restore_note(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Note, item_id)
    if not row or row.user_id != user.id or not row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = None
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('note.restore', actor=user.email, resource='note', resource_id=row.id)
    return _note_out(row)


@app.get('/api/search')
def global_search(q: str = Query(''), user=Depends(get_current_user), db: Session = Depends(get_db)):
    if not q:
        return {'passwords': [], 'notes': [], 'todos': []}
    
    passwords = service.list_passwords(db, user.id, query=q)
    notes = service.list_notes(db, user.id, query=q)
    todos = service.list_todos(db, user.id, query=q)
    
    return {
        'passwords': [_password_out(x) for x in passwords[:10]],
        'notes': [_note_out(x) for x in notes[:10]],
        'todos': [_todo_out(x) for x in todos[:10]]
    }


@app.put('/api/notes/{item_id}/move', response_model=schemas.NoteOut)
def move_note(item_id: int, payload: schemas.NoteUpdate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Note, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    changes = payload.model_dump(exclude_unset=True)
    if 'notebook_id' in changes and changes['notebook_id'] is not None:
        notebook = crud.get_notebook(db, user.id, changes['notebook_id'])
        if not notebook or notebook.deleted_at:
            raise HTTPException(status_code=404, detail='Notebook not found')
    if 'folder_id' in changes and changes['folder_id'] is not None:
        folder = crud.get_folder(db, user.id, changes['folder_id'])
        if not folder or folder.deleted_at:
            raise HTTPException(status_code=404, detail='Folder not found')
    for k, v in changes.items():
        if k == 'parent_id' and v is not None:
             if v == row.id:
                raise HTTPException(status_code=400, detail="Cannot set parent to self")
        setattr(row, k, v)
    db.commit()
    db.refresh(row)
    audit_event('note.move', actor=user.email, resource='note', resource_id=row.id, details={'notebook_id': row.notebook_id, 'folder_id': row.folder_id})
    return _note_out(row)


@app.get('/api/notes/{item_id}/attachments', response_model=list[schemas.NoteAttachmentOut])
def list_note_attachments(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    _get_owned_note_or_404(db, user.id, item_id)
    rows = db.scalars(
        select(models.NoteAttachment)
        .where(models.NoteAttachment.user_id == user.id, models.NoteAttachment.note_id == item_id)
        .order_by(models.NoteAttachment.created_at.desc(), models.NoteAttachment.id.desc())
    ).all()
    return [_note_attachment_out(row) for row in rows]


@app.post('/api/notes/{item_id}/attachments', response_model=schemas.NoteAttachmentOut)
async def upload_note_attachment(
    item_id: int,
    file: UploadFile = File(...),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = _get_owned_note_or_404(db, user.id, item_id)
    kind = _attachment_kind_from_mime(file.content_type)
    if kind is None:
        raise HTTPException(status_code=400, detail='Only image/audio/video files are allowed')

    original_name = Path(file.filename or 'attachment').name or 'attachment'
    suffix = Path(original_name).suffix
    target_dir = ATTACHMENTS_DIR / str(user.id) / str(note.id)
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / f'{uuid.uuid4().hex}{suffix}'

    size_bytes = 0
    try:
        with target_path.open('wb') as buffer:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                size_bytes += len(chunk)
                if size_bytes > settings.note_attachment_max_size_bytes:
                    buffer.close()
                    target_path.unlink(missing_ok=True)
                    raise HTTPException(status_code=413, detail=f'File too large, max {settings.note_attachment_max_size_bytes} bytes')
                buffer.write(chunk)
    finally:
        await file.close()

    relative_path = target_path.resolve().relative_to(Path.cwd().resolve()) if target_path.resolve().is_relative_to(Path.cwd().resolve()) else target_path.resolve()
    url = f'/api/uploads/notes/{0}'
    row = models.NoteAttachment(
        user_id=user.id,
        note_id=note.id,
        kind=kind,
        original_name=original_name,
        mime_type=file.content_type or 'application/octet-stream',
        size_bytes=size_bytes,
        storage_path=str(relative_path).replace('\\', '/'),
        url=url,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    row.url = f'/api/uploads/notes/{row.id}'
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('note.attachment.upload', actor=user.email, resource='note_attachment', resource_id=row.id, details={'note_id': note.id, 'kind': row.kind, 'size_bytes': row.size_bytes})
    return _note_attachment_out(row)


@app.delete('/api/notes/{item_id}/attachments/{attachment_id}')
def delete_note_attachment(item_id: int, attachment_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    _get_owned_note_or_404(db, user.id, item_id)
    row = db.get(models.NoteAttachment, attachment_id)
    if not row or row.user_id != user.id or row.note_id != item_id:
        raise HTTPException(status_code=404, detail='Not found')
    file_path = Path(row.storage_path)
    if not file_path.is_absolute():
        file_path = Path.cwd() / file_path
    file_path.unlink(missing_ok=True)
    parent = file_path.parent
    try:
        if parent.exists() and not any(parent.iterdir()):
            parent.rmdir()
    except OSError:
        pass
    db.delete(row)
    db.commit()
    audit_event('note.attachment.delete', actor=user.email, resource='note_attachment', resource_id=attachment_id, details={'note_id': item_id})
    return {'ok': True}


@app.get('/api/todos', response_model=list[schemas.TodoOut])
def list_todos(
    query: str | None = Query(None),
    is_done: bool | None = Query(None),
    deleted: bool = Query(False),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = service.list_todos(db, user.id, query=query, is_done=is_done, deleted=deleted)
    return [_todo_out(x) for x in rows]



@app.post('/api/todos', response_model=schemas.TodoOut)
def create_todo(payload: schemas.TodoCreate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = models.Todo(
        user_id=user.id,
        title=payload.title,
        description=payload.description,
        due_date=payload.due_date,
        reminder_at=payload.reminder_at,
        is_done=payload.is_done,
        is_pinned=payload.is_pinned,
        is_favorite=payload.is_favorite,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('todo.create', actor=user.email, resource='todo', resource_id=row.id, details={'title': row.title, 'is_done': row.is_done})
    return _todo_out(row)


@app.put('/api/todos/{item_id}', response_model=schemas.TodoOut)
def update_todo(item_id: int, payload: schemas.TodoUpdate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Todo, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    for k, v in payload.model_dump(exclude_unset=True).items():
        if k == 'parent_id' and v is not None:
            if v == row.id:
                raise HTTPException(status_code=400, detail="Cannot set parent to self")
        setattr(row, k, v)
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('todo.update', actor=user.email, resource='todo', resource_id=row.id, details={'title': row.title, 'is_done': row.is_done})
    return _todo_out(row)


@app.post('/api/todos/{item_id}/toggle', response_model=schemas.TodoOut)
def toggle_todo(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    current = db.get(models.Todo, item_id)
    if not current or current.user_id != user.id or current.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row = service.set_todo_done(db, user.id, item_id, not current.is_done)
    if not row:
        raise HTTPException(status_code=404, detail='Not found')
    audit_event('todo.toggle', actor=user.email, resource='todo', resource_id=row.id, details={'is_done': row.is_done})
    return _todo_out(row)


@app.delete('/api/todos/{item_id}')
def delete_todo(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Todo, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = crud.now_utc()
    db.add(row)
    db.commit()
    audit_event('todo.delete', actor=user.email, resource='todo', resource_id=row.id)
    return {'ok': True}


@app.post('/api/todos/batch-delete', response_model=schemas.TodoBatchDeleteResult)
def batch_delete_todos(payload: schemas.TodoBatchDeleteRequest, user=Depends(get_current_user), db: Session = Depends(get_db)):
    deleted_ids, missing_ids = service.batch_soft_delete(db, models.Todo, user.id, payload.ids)
    audit_event('todo.batch_delete', actor=user.email, resource='todo', details={'deleted_ids': deleted_ids, 'missing_ids': missing_ids})
    return {'ok': True, 'deleted_ids': deleted_ids, 'missing_ids': missing_ids}


@app.get('/api/sync/pull', response_model=schemas.SyncPayload)
def sync_pull(user=Depends(get_current_user), db: Session = Depends(get_db)):
    return {
        'password_entries': [
            schemas.PasswordEntrySyncItem(
                id=x.id,
                title=x.title,
                username=x.username,
                secret=x.secret,
                url=x.url,
                category=x.category,
                tags=crud.tags_to_list(x.tags),
                notes=x.notes,
                parent_id=x.parent_id,
                created_at=x.created_at,
                updated_at=x.updated_at,
                deleted_at=x.deleted_at,
            )
            for x in db.scalars(select(models.PasswordEntry).where(models.PasswordEntry.user_id == user.id).order_by(models.PasswordEntry.id)).all()
        ],
        'notebooks': [_notebook_out(x) for x in db.scalars(select(models.Notebook).where(models.Notebook.user_id == user.id).order_by(models.Notebook.id)).all()],
        'folders': [_folder_out(x) for x in db.scalars(select(models.Folder).where(models.Folder.user_id == user.id).order_by(models.Folder.id)).all()],
        'notes': [_note_out(x) for x in db.scalars(select(models.Note).where(models.Note.user_id == user.id).order_by(models.Note.id)).all()],
        'todos': [_todo_out(x) for x in db.scalars(select(models.Todo).where(models.Todo.user_id == user.id).order_by(models.Todo.id)).all()],
    }


@app.post('/api/sync/push')
def sync_push(payload: schemas.SyncPayload, user=Depends(get_current_user), db: Session = Depends(get_db)):
    _validate_import_limits(len(payload.password_entries) + len(payload.notebooks) + len(payload.folders) + len(payload.notes) + len(payload.todos))
    def upsert(model_cls, item, apply):
        row = db.get(model_cls, item.id)
        if row is None:
            row = model_cls(id=item.id, user_id=user.id)
            db.add(row)
        if row.user_id != user.id or (row.updated_at and row.updated_at > item.updated_at):
            return
        apply(row)

    for item in payload.password_entries:
        upsert(
            models.PasswordEntry,
            item,
            lambda r: [
                setattr(r, k, v)
                for k, v in [
                    ('title', item.title),
                    ('username', item.username),
                    ('secret', item.secret),
                    ('url', item.url),
                    ('category', item.category),
                    ('tags', crud.parse_tags(item.tags)),
                    ('notes', item.notes),
                    ('updated_at', item.updated_at),
                    ('deleted_at', item.deleted_at),
                ]
            ],
        )
    for item in payload.notebooks:
        upsert(
            models.Notebook,
            item,
            lambda r: [
                setattr(r, k, v)
                for k, v in [
                    ('title', item.title),
                    ('updated_at', item.updated_at),
                    ('deleted_at', item.deleted_at),
                ]
            ],
        )
    for item in payload.folders:
        upsert(
            models.Folder,
            item,
            lambda r: [
                setattr(r, k, v)
                for k, v in [
                    ('notebook_id', item.notebook_id),
                    ('title', item.title),
                    ('updated_at', item.updated_at),
                    ('deleted_at', item.deleted_at),
                ]
            ],
        )
    for item in payload.notes:
        upsert(
            models.Note,
            item,
            lambda r: [
                setattr(r, k, v)
                for k, v in [
                    ('notebook_id', item.notebook_id),
                    ('folder_id', item.folder_id),
                    ('title', item.title),
                    ('content', item.content),
                    ('tags', crud.parse_tags(item.tags)),
                    ('updated_at', item.updated_at),
                    ('deleted_at', item.deleted_at),
                ]
            ],
        )
    for item in payload.todos:
        upsert(
            models.Todo,
            item,
            lambda r: [
                setattr(r, k, v)
                for k, v in [
                    ('title', item.title),
                    ('description', item.description),
                    ('due_date', item.due_date),
                    ('reminder_at', item.reminder_at),
                    ('parent_id', item.parent_id),
                    ('is_done', item.is_done),
                    ('updated_at', item.updated_at),
                    ('deleted_at', item.deleted_at),
                ]
            ],
        )
    db.commit()
    audit_event('sync.push', actor=user.email, resource='sync', details={'password_entries': len(payload.password_entries), 'notebooks': len(payload.notebooks), 'folders': len(payload.folders), 'notes': len(payload.notes), 'todos': len(payload.todos)})
    return {'ok': True}


@app.post('/api/sync/status')
def sync_status(user=Depends(get_current_user)):
    return {'ok': True, 'status': 'ready', 'sync_enabled': True}


@app.post('/api/admin/login', response_model=schemas.TokenOut)
def admin_login(payload: schemas.LoginIn, db: Session = Depends(get_db)):
    user = crud.authenticate_user(db, payload.email, payload.password)
    if not user or not user.is_admin:
        audit_event('admin.login', actor=payload.email, resource='admin', status='failed')
        raise HTTPException(status_code=401, detail='Invalid admin credentials')
    audit_event('admin.login', actor=user.email, resource='admin', resource_id=user.id)
    return {'access_token': security.create_access_token(user.email, user.is_admin), 'token_type': 'bearer'}


@app.get('/api/admin/users', response_model=list[schemas.UserPublic])
def admin_users(admin=Depends(require_admin), db: Session = Depends(get_db), status: str | None = Query(None)):
    stmt = select(models.User).order_by(models.User.id)
    if status == 'active':
        stmt = stmt.where(models.User.is_active.is_(True))
    elif status == 'disabled':
        stmt = stmt.where(models.User.is_active.is_(False))
    users = db.scalars(stmt).all()
    audit_event('admin.users.list', actor=admin.email, resource='user', details={'count': len(users), 'status_filter': status})
    return users


@app.patch('/api/admin/users/{user_id}/status', response_model=schemas.UserPublic)
def admin_set_user_status(user_id: int, payload: dict[str, Any] = Body(...), admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.get(models.User, user_id)
    if not row:
        raise HTTPException(status_code=404, detail='User not found')
    if 'is_active' not in payload:
        raise HTTPException(status_code=400, detail='is_active is required')
    row.is_active = bool(payload['is_active'])
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('admin.user_status', actor=admin.email, resource='user', resource_id=row.id, details={'is_active': row.is_active})
    return row


@app.get('/api/admin/config', response_model=list[schemas.SystemConfigItem])
def admin_get_config(admin=Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(models.SystemConfig).order_by(models.SystemConfig.key)).all()
    audit_event('admin.config.list', actor=admin.email, resource='system_config', details={'count': len(rows)})
    return [{'key': x.key, 'value': x.value} for x in rows]


@app.put('/api/admin/config', response_model=schemas.SystemConfigUpdateResult)
def admin_set_config(item: schemas.SystemConfigItem, admin=Depends(require_admin), db: Session = Depends(get_db)):
    row = db.scalar(select(models.SystemConfig).where(models.SystemConfig.key == item.key))
    if row is None:
        db.add(models.SystemConfig(key=item.key, value=item.value))
    else:
        row.value = item.value
    db.commit()
    audit_event('admin.config.update', actor=admin.email, resource='system_config', details={'key': item.key})
    return {'ok': True}
@app.post('/api/folders', response_model=schemas.FolderOut)
def create_folder(payload: schemas.FolderCreate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = models.Folder(
        user_id=user.id,
        title=payload.title,
        kind=payload.kind,
        parent_id=payload.parent_id,
        notebook_id=payload.notebook_id
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('folder.create', actor=user.email, resource='folder', resource_id=row.id, details={'title': row.title, 'kind': row.kind})
    return _folder_out(row)


@app.put('/api/folders/{item_id}', response_model=schemas.FolderOut)
def update_folder(item_id: int, payload: schemas.FolderUpdate, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Folder, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    
    changes = payload.model_dump(exclude_unset=True)
    if 'parent_id' in changes:
        if changes['parent_id'] == row.id:
            raise HTTPException(status_code=400, detail="Cannot set parent to self")
        # Optional: Check for circular dependency if parent_id is not None
        if changes['parent_id'] is not None:
            p = db.get(models.Folder, changes['parent_id'])
            if not p or p.kind != row.kind:
                raise HTTPException(status_code=400, detail="Parent folder must belong to the same module")
        
    for k, v in changes.items():
        setattr(row, k, v)
    
    db.add(row)
    db.commit()
    db.refresh(row)
    audit_event('folder.update', actor=user.email, resource='folder', resource_id=row.id, details={'title': row.title})
    return _folder_out(row)


@app.delete('/api/folders/{item_id}')
def delete_folder(item_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(models.Folder, item_id)
    if not row or row.user_id != user.id or row.deleted_at:
        raise HTTPException(status_code=404, detail='Not found')
    row.deleted_at = crud.now_utc()
    db.add(row)
    db.commit()
    audit_event('folder.delete', actor=user.email, resource='folder', resource_id=row.id)
    return {'ok': True}


@app.patch('/api/items/{module}/{item_id}/move')
def move_item(module: str, item_id: int, payload: dict[str, Any] = Body(...), user=Depends(get_current_user), db: Session = Depends(get_db)):
    # module: 'notes', 'passwords', 'todos'
    model_map = {
        'notes': models.Note,
        'passwords': models.PasswordEntry,
        'todos': models.Todo
    }
    if module not in model_map:
        raise HTTPException(status_code=400, detail='Invalid module')
    
    target_model = model_map[module]
    row = db.get(target_model, item_id)
    if not row or row.user_id != user.id:
        raise HTTPException(status_code=404, detail='Item not found')
    
    folder_id = payload.get('folder_id')
    if folder_id:
        f = db.get(models.Folder, folder_id)
        if not f or f.user_id != user.id or f.kind != module.rstrip('s'):
             raise HTTPException(status_code=400, detail='Invalid target folder')
    
    # Common field for folder/category
    if module == 'passwords':
        # Legacy: passwords uses 'category' text, but we added 'parent_id' for folder-based system
        if hasattr(row, 'parent_id'):
            row.parent_id = folder_id
        if folder_id:
            f = db.get(models.Folder, folder_id)
            row.category = f.title
    else:
        row.folder_id = folder_id
        
    db.add(row)
    db.commit()
    audit_event(f'{module}.move', actor=user.email, resource=module.rstrip('s'), resource_id=item_id, details={'folder_id': folder_id})
    return {'ok': True}
