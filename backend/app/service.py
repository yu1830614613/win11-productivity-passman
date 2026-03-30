from __future__ import annotations

from sqlalchemy import asc, desc, select
from sqlalchemy.orm import Session

from . import crud, models, schemas


def _text_match(value: str | None, query: str) -> bool:
    return bool(value) and query.lower() in value.lower()


def list_passwords(db: Session, user_id: int, *, query: str | None = None, category: str | None = None, tag: str | None = None, has_secret: bool | None = None, deleted: bool = False):
    stmt = select(models.PasswordEntry).where(models.PasswordEntry.user_id == user_id)
    if deleted:
        stmt = stmt.where(models.PasswordEntry.deleted_at.is_not(None))
    else:
        stmt = stmt.where(models.PasswordEntry.deleted_at.is_(None))
    rows = db.scalars(stmt.order_by(desc(models.PasswordEntry.updated_at), asc(models.PasswordEntry.id))).all()
    filtered = []
    for row in rows:
        tags = crud.tags_to_list(row.tags)
        if query and not (
            _text_match(row.title, query)
            or _text_match(row.username, query)
            or _text_match(row.url, query)
            or _text_match(row.category, query)
            or _text_match(row.notes, query)
            or any(_text_match(t, query) for t in tags)
        ):
            continue
        if category and (row.category or '') != category:
            continue
        if tag and tag not in tags:
            continue
        if has_secret is True and not row.secret:
            continue
        if has_secret is False and row.secret:
            continue
        filtered.append(row)
    return filtered


def list_notebooks(db: Session, user_id: int, *, query: str | None = None, deleted: bool = False):
    stmt = select(models.Notebook).where(models.Notebook.user_id == user_id)
    stmt = stmt.where(models.Notebook.deleted_at.is_not(None) if deleted else models.Notebook.deleted_at.is_(None))
    rows = db.scalars(stmt.order_by(desc(models.Notebook.updated_at), asc(models.Notebook.id))).all()
    if query:
        rows = [row for row in rows if _text_match(row.title, query)]
    return rows


def list_folders(db: Session, user_id: int, *, notebook_id: int | None = None, query: str | None = None, deleted: bool = False):
    stmt = select(models.Folder).where(models.Folder.user_id == user_id)
    stmt = stmt.where(models.Folder.deleted_at.is_not(None) if deleted else models.Folder.deleted_at.is_(None))
    if notebook_id is not None:
        stmt = stmt.where(models.Folder.notebook_id == notebook_id)
    rows = db.scalars(stmt.order_by(desc(models.Folder.updated_at), asc(models.Folder.id))).all()
    if query:
        rows = [row for row in rows if _text_match(row.title, query)]
    return rows


def list_notes(db: Session, user_id: int, *, query: str | None = None, tag: str | None = None, scope: str | None = None, deleted: bool = False):
    stmt = select(models.Note).where(models.Note.user_id == user_id)
    if deleted:
        stmt = stmt.where(models.Note.deleted_at.is_not(None))
    else:
        stmt = stmt.where(models.Note.deleted_at.is_(None))
    rows = db.scalars(stmt.order_by(desc(models.Note.updated_at), asc(models.Note.id))).all()
    filtered = []
    scope_value = (scope or 'all').lower().strip()
    for row in rows:
        tags = crud.tags_to_list(row.tags)
        in_notebook = row.folder_id is not None or row.notebook_id is not None
        if scope_value == 'notebook' and not row.notebook_id:
            continue
        if scope_value == 'folder' and not row.folder_id:
            continue
        if scope_value == 'global' and in_notebook:
            continue
        if scope_value not in {'all', 'notebook', 'folder', 'global'}:
            continue
        if query and not (_text_match(row.title, query) or _text_match(row.content, query) or any(_text_match(t, query) for t in tags)):
            continue
        if tag and tag not in tags:
            continue
        filtered.append(row)
    return filtered


def list_todos(db: Session, user_id: int, *, query: str | None = None, is_done: bool | None = None, deleted: bool = False):
    stmt = select(models.Todo).where(models.Todo.user_id == user_id)
    if deleted:
        stmt = stmt.where(models.Todo.deleted_at.is_not(None))
    else:
        stmt = stmt.where(models.Todo.deleted_at.is_(None))
    rows = db.scalars(stmt.order_by(desc(models.Todo.updated_at), asc(models.Todo.id))).all()
    filtered = []
    for row in rows:
        if query and not (_text_match(row.title, query) or _text_match(row.description, query)):
            continue
        if is_done is not None and row.is_done != is_done:
            continue
        filtered.append(row)
    return filtered


def batch_soft_delete(db: Session, model_cls, user_id: int, ids: list[int]):
    rows = db.scalars(select(model_cls).where(model_cls.user_id == user_id, model_cls.id.in_(ids))).all()
    found_ids = []
    for row in rows:
        if getattr(row, 'deleted_at', None) is None:
            row.deleted_at = crud.now_utc()
            db.add(row)
            found_ids.append(row.id)
    db.commit()
    missing_ids = [item_id for item_id in ids if item_id not in found_ids]
    return found_ids, missing_ids


def restore_soft_deleted(db: Session, model_cls, user_id: int, ids: list[int]):
    rows = db.scalars(select(model_cls).where(model_cls.user_id == user_id, model_cls.id.in_(ids))).all()
    restored_ids = []
    for row in rows:
        if getattr(row, 'deleted_at', None) is not None:
            row.deleted_at = None
            db.add(row)
            restored_ids.append(row.id)
    db.commit()
    missing_ids = [item_id for item_id in ids if item_id not in restored_ids]
    return restored_ids, missing_ids


def set_todo_done(db: Session, user_id: int, item_id: int, is_done: bool):
    row = db.get(models.Todo, item_id)
    if not row or row.user_id != user_id or row.deleted_at:
        return None
    row.is_done = is_done
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
