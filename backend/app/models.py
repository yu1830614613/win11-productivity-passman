from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


class User(Base):
    __tablename__ = 'users'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    password_entries = relationship('PasswordEntry', back_populates='owner', cascade='all, delete-orphan')
    notebooks = relationship('Notebook', back_populates='owner', cascade='all, delete-orphan')
    folders = relationship('Folder', back_populates='owner', cascade='all, delete-orphan')
    notes = relationship('Note', back_populates='owner', cascade='all, delete-orphan')
    note_attachments = relationship('NoteAttachment', back_populates='owner', cascade='all, delete-orphan')
    todos = relationship('Todo', back_populates='owner', cascade='all, delete-orphan')
    note_templates = relationship('NoteTemplate', back_populates='owner', cascade='all, delete-orphan')
    reset_tokens = relationship('ResetToken', back_populates='user', cascade='all, delete-orphan')


class PasswordEntry(Base):
    __tablename__ = 'password_entries'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    username: Mapped[str | None] = mapped_column(String(255), nullable=True)
    secret: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey('password_entries.id'), index=True, nullable=True)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    tags: Mapped[str] = mapped_column(Text, default='[]', nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    owner = relationship('User', back_populates='password_entries')
    parent = relationship('PasswordEntry', remote_side=[id], back_populates='children')
    children = relationship('PasswordEntry', back_populates='parent', cascade='all, delete-orphan')


class Notebook(Base):
    __tablename__ = 'notebooks'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey('notebooks.id'), index=True, nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(50), default='note', nullable=False) # 'note', 'password', 'todo'
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    owner = relationship('User', back_populates='notebooks')
    parent = relationship('Notebook', remote_side=[id], back_populates='children')
    children = relationship('Notebook', back_populates='parent', cascade='all, delete-orphan')
    folders = relationship('Folder', back_populates='notebook', cascade='all, delete-orphan', foreign_keys='Folder.notebook_id')
    notes = relationship('Note', back_populates='notebook', cascade='all, delete-orphan', foreign_keys='Note.notebook_id')


class Folder(Base):
    __tablename__ = 'folders'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    notebook_id: Mapped[int] = mapped_column(ForeignKey('notebooks.id'), index=True, nullable=False)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey('folders.id'), index=True, nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    owner = relationship('User', back_populates='folders')
    notebook = relationship('Notebook', back_populates='folders')
    parent = relationship('Folder', remote_side=[id], back_populates='children')
    children = relationship('Folder', back_populates='parent', cascade='all, delete-orphan')
    notes = relationship('Note', back_populates='folder', cascade='all, delete-orphan', foreign_keys='Note.folder_id')


class Note(Base):
    __tablename__ = 'notes'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    notebook_id: Mapped[int | None] = mapped_column(ForeignKey('notebooks.id'), index=True, nullable=True)
    folder_id: Mapped[int | None] = mapped_column(ForeignKey('folders.id'), index=True, nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, default='', nullable=False)
    tags: Mapped[str] = mapped_column(Text, default='[]', nullable=False)
    last_edited_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    owner = relationship('User', back_populates='notes')
    notebook = relationship('Notebook', back_populates='notes', foreign_keys=[notebook_id])
    folder = relationship('Folder', back_populates='notes', foreign_keys=[folder_id])
    attachments = relationship('NoteAttachment', back_populates='note', cascade='all, delete-orphan')


class NoteAttachment(Base):
    __tablename__ = 'note_attachments'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    note_id: Mapped[int] = mapped_column(ForeignKey('notes.id'), index=True, nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    original_name: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(255), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    storage_path: Mapped[str] = mapped_column(String(1000), nullable=False)
    url: Mapped[str] = mapped_column(String(1000), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    owner = relationship('User', back_populates='note_attachments')
    note = relationship('Note', back_populates='attachments')


class Todo(Base):
    __tablename__ = 'todos'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    due_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    reminder_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    is_done: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_favorite: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    parent_id: Mapped[int | None] = mapped_column(ForeignKey('todos.id'), index=True, nullable=True)
    owner = relationship('User', back_populates='todos')
    parent = relationship('Todo', remote_side=[id], back_populates='children')
    children = relationship('Todo', back_populates='parent', cascade='all, delete-orphan')


class NoteTemplate(Base):
    __tablename__ = 'note_templates'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, default='', nullable=False)
    tags: Mapped[str] = mapped_column(Text, default='[]', nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    owner = relationship('User', back_populates='note_templates')


class ResetToken(Base):
    __tablename__ = 'reset_tokens'
    __table_args__ = (UniqueConstraint('token_hash', name='uq_reset_tokens_token_hash'),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'), index=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship('User', back_populates='reset_tokens')


class SystemConfig(Base):
    __tablename__ = 'system_config'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    key: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    value: Mapped[str] = mapped_column(Text, default='', nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
