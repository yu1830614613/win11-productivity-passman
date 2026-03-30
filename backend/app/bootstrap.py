from __future__ import annotations

from sqlalchemy import inspect, select, text

from . import crud, models, security
from .config import settings
from .database import Base, SessionLocal, engine

DEFAULT_CONFIG = {
    'sync_enabled': 'true',
    'app_version': 'mvp-0.1',
}


def _table_columns(table_name: str) -> set[str]:
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        return set()
    return {col['name'] for col in inspector.get_columns(table_name)}


def _add_column_if_missing(table_name: str, column_name: str, ddl_fragment: str) -> None:
    if table_name not in inspect(engine).get_table_names():
        return
    if column_name in _table_columns(table_name):
        return
    with engine.begin() as conn:
        conn.execute(text(f'ALTER TABLE {table_name} ADD COLUMN {ddl_fragment}'))


def _migrate_reset_tokens() -> None:
    if 'reset_tokens' not in inspect(engine).get_table_names():
        return
    columns = _table_columns('reset_tokens')
    with engine.begin() as conn:
        if 'token_hash' not in columns and 'token' in columns:
            conn.execute(text('ALTER TABLE reset_tokens RENAME COLUMN token TO token_hash'))
        elif 'token_hash' not in columns:
            conn.execute(text('ALTER TABLE reset_tokens ADD COLUMN token_hash VARCHAR(128)'))


def _migrate_note_attachments() -> None:
    Base.metadata.create_all(bind=engine)
    _add_column_if_missing('note_attachments', 'url', 'url VARCHAR(1000) NOT NULL DEFAULT ""')


def _migrate_notes_notebooks_folders() -> None:
    # Existing installations may have created notes before notebook/folder support existed.
    _add_column_if_missing('notebooks', 'parent_id', 'parent_id INTEGER')
    _add_column_if_missing('notebooks', 'is_pinned', 'is_pinned BOOLEAN NOT NULL DEFAULT 0')
    _add_column_if_missing('notebooks', 'is_favorite', 'is_favorite BOOLEAN NOT NULL DEFAULT 0')
    _add_column_if_missing('notebooks', 'deleted_at', 'deleted_at DATETIME')

    _add_column_if_missing('folders', 'parent_id', 'parent_id INTEGER')
    _add_column_if_missing('folders', 'is_pinned', 'is_pinned BOOLEAN NOT NULL DEFAULT 0')
    _add_column_if_missing('folders', 'is_favorite', 'is_favorite BOOLEAN NOT NULL DEFAULT 0')
    _add_column_if_missing('folders', 'deleted_at', 'deleted_at DATETIME')

    _add_column_if_missing('notes', 'notebook_id', 'notebook_id INTEGER')
    _add_column_if_missing('notes', 'folder_id', 'folder_id INTEGER')
    _add_column_if_missing('notes', 'is_pinned', 'is_pinned BOOLEAN NOT NULL DEFAULT 0')
    _add_column_if_missing('notes', 'is_favorite', 'is_favorite BOOLEAN NOT NULL DEFAULT 0')
    _add_column_if_missing('notes', 'last_edited_at', 'last_edited_at DATETIME')

    _add_column_if_missing('todos', 'is_pinned', 'is_pinned BOOLEAN NOT NULL DEFAULT 0')
    _add_column_if_missing('todos', 'is_favorite', 'is_favorite BOOLEAN NOT NULL DEFAULT 0')

    # If a partial migration created a note_templates table, make sure it has the owner fields.
    if 'note_templates' in inspect(engine).get_table_names():
        _add_column_if_missing('note_templates', 'user_id', 'user_id INTEGER')
        _add_column_if_missing('note_templates', 'title', 'title VARCHAR(255)')
        _add_column_if_missing('note_templates', 'body', 'body TEXT DEFAULT ""')
        _add_column_if_missing('note_templates', 'tags', 'tags TEXT DEFAULT "[]"')
        _add_column_if_missing('note_templates', 'deleted_at', 'deleted_at DATETIME')


def ensure_seed_data() -> None:
    Base.metadata.create_all(bind=engine)
    _migrate_reset_tokens()
    _migrate_notes_notebooks_folders()
    _migrate_note_attachments()
    db = SessionLocal()
    try:
        admin = crud.get_user_by_email(db, settings.admin_email)
        if not settings.admin_password:
            raise RuntimeError('ADMIN_PASSWORD must be injected at initialization')
        if not admin:
            crud.create_user(db, settings.admin_email, settings.admin_password, is_admin=True)
        else:
            try:
                password_ok = crud.security.verify_password(settings.admin_password, admin.hashed_password)
            except Exception:
                password_ok = False
            if not password_ok:
                admin.hashed_password = crud.security.hash_password(settings.admin_password)
                db.add(admin)

        for key, value in DEFAULT_CONFIG.items():
            row = db.scalar(select(models.SystemConfig).where(models.SystemConfig.key == key))
            if row is None:
                db.add(models.SystemConfig(key=key, value=value))
        db.commit()
        # Re-hash any legacy plaintext reset tokens after migration so the DB no longer stores them directly.
        rows = db.scalars(select(models.ResetToken)).all()
        dirty = False
        for row in rows:
            if row.token_hash and len(row.token_hash) != 64:
                row.token_hash = security.hash_reset_token(row.token_hash)
                dirty = True
        if dirty:
            db.commit()
    finally:
        db.close()
