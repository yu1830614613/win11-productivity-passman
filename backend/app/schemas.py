from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

MAX_TITLE_LEN = 255
MAX_USERNAME_LEN = 255
MAX_SECRET_LEN = 1000
MAX_URL_LEN = 1000
MAX_CATEGORY_LEN = 100
MAX_NOTE_LEN = 5000
MAX_TAGS_COUNT = 20
MAX_TAG_LEN = 64
MAX_IMPORT_ITEMS = 1000
MAX_BATCH_DELETE_IDS = 500
MAX_SYNC_ITEMS = 5000


class TokenOut(BaseModel):
    access_token: str
    token_type: str = 'bearer'


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    is_admin: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime
    last_login_at: datetime | None = None


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ResetRequestIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class NotebookBase(BaseModel):
    title: str = Field(min_length=1, max_length=MAX_TITLE_LEN)
    parent_id: int | None = None
    is_pinned: bool = False
    is_favorite: bool = False

    @field_validator('title')
    @classmethod
    def validate_notebook_title(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed


class NotebookCreate(NotebookBase):
    pass


class NotebookUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=MAX_TITLE_LEN)
    parent_id: int | None = None
    is_pinned: bool | None = None
    is_favorite: bool | None = None

    @field_validator('title')
    @classmethod
    def validate_optional_notebook_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed


class NotebookOut(NotebookBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class FolderBase(BaseModel):
    notebook_id: int
    title: str = Field(min_length=1, max_length=MAX_TITLE_LEN)
    parent_id: int | None = None
    is_pinned: bool = False
    is_favorite: bool = False

    @field_validator('title')
    @classmethod
    def validate_folder_title(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed


class FolderCreate(FolderBase):
    pass


class FolderUpdate(BaseModel):
    notebook_id: int | None = None
    title: str | None = Field(default=None, min_length=1, max_length=MAX_TITLE_LEN)
    parent_id: int | None = None
    is_pinned: bool | None = None
    is_favorite: bool | None = None

    @field_validator('title')
    @classmethod
    def validate_optional_folder_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed


class FolderOut(FolderBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class PasswordEntryBase(BaseModel):
    title: str = Field(min_length=1, max_length=MAX_TITLE_LEN)
    username: str | None = Field(default=None, max_length=MAX_USERNAME_LEN)
    secret: str | None = Field(default=None, max_length=MAX_SECRET_LEN)
    url: str | None = Field(default=None, max_length=MAX_URL_LEN)
    category: str | None = Field(default=None, max_length=MAX_CATEGORY_LEN)
    parent_id: int | None = None
    tags: list[str] = []
    notes: str | None = Field(default=None, max_length=MAX_NOTE_LEN)

    @field_validator('title')
    @classmethod
    def validate_title(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('username', 'secret', 'url', 'category', 'notes')
    @classmethod
    def trim_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None

    @field_validator('tags')
    @classmethod
    def normalize_tags(cls, value: list[str]) -> list[str]:
        if len(value) > MAX_TAGS_COUNT:
            raise ValueError(f'tags cannot exceed {MAX_TAGS_COUNT} items')
        result: list[str] = []
        for raw in value:
            if raw is None:
                continue
            tag = str(raw).strip()
            if not tag:
                continue
            if len(tag) > MAX_TAG_LEN:
                raise ValueError(f'tag length cannot exceed {MAX_TAG_LEN}')
            if tag not in result:
                result.append(tag)
        return result


class PasswordEntryCreate(PasswordEntryBase):
    pass


class PasswordEntryUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=MAX_TITLE_LEN)
    username: str | None = Field(default=None, max_length=MAX_USERNAME_LEN)
    secret: str | None = Field(default=None, max_length=MAX_SECRET_LEN)
    url: str | None = Field(default=None, max_length=MAX_URL_LEN)
    category: str | None = Field(default=None, max_length=MAX_CATEGORY_LEN)
    parent_id: int | None = None
    tags: list[str] | None = None
    notes: str | None = Field(default=None, max_length=MAX_NOTE_LEN)

    @field_validator('title')
    @classmethod
    def validate_optional_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('username', 'secret', 'url', 'category', 'notes')
    @classmethod
    def trim_optional_update_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None

    @field_validator('tags')
    @classmethod
    def normalize_optional_tags(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return PasswordEntryBase.normalize_tags(value)


class PasswordEntryPublicBase(BaseModel):
    title: str
    username: str | None = None
    url: str | None = None
    category: str | None = None
    parent_id: int | None = None
    tags: list[str] = []
    notes: str | None = None


class PasswordEntryOut(PasswordEntryPublicBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class PasswordEntryDetailOut(PasswordEntryOut):
    secret: str | None = None


class PasswordEntrySyncItem(PasswordEntryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class PasswordBatchImportOptions(BaseModel):
    mode: str = 'overwrite'


class PasswordBatchImportRequest(BaseModel):
    csv_text: str | None = None
    csv: str | None = None
    items: list[dict[str, object]] | None = None
    mode: str = 'overwrite'

    @field_validator('mode')
    @classmethod
    def validate_mode(cls, value: str) -> str:
        mode = value.lower().strip()
        if mode not in {'overwrite', 'skip'}:
            raise ValueError('mode must be overwrite or skip')
        return mode

    @field_validator('items')
    @classmethod
    def validate_items_size(cls, value: list[dict[str, object]] | None) -> list[dict[str, object]] | None:
        if value is None:
            return None
        if len(value) > MAX_IMPORT_ITEMS:
            raise ValueError(f'items cannot exceed {MAX_IMPORT_ITEMS}')
        return value


class PasswordBatchImportRowResult(BaseModel):
    row_number: int
    status: str
    reason: str | None = None
    item_id: int | None = None


class PasswordBatchImportResult(BaseModel):
    success_count: int
    failure_count: int
    results: list[PasswordBatchImportRowResult]


class PasswordBatchDeleteRequest(BaseModel):
    ids: list[int]

    @field_validator('ids')
    @classmethod
    def validate_ids(cls, value: list[int]) -> list[int]:
        if not value:
            raise ValueError('ids cannot be empty')
        if len(value) > MAX_BATCH_DELETE_IDS:
            raise ValueError(f'ids cannot exceed {MAX_BATCH_DELETE_IDS}')
        return sorted(set(value))


class PasswordBatchDeleteResult(BaseModel):
    ok: bool
    deleted_ids: list[int]
    missing_ids: list[int] = []


class PasswordSearchParams(BaseModel):
    query: str | None = None
    category: str | None = None
    tag: str | None = None
    has_secret: bool | None = None
    deleted: bool = False


class NoteBase(BaseModel):
    notebook_id: int | None = None
    folder_id: int | None = None
    title: str = Field(min_length=1, max_length=MAX_TITLE_LEN)
    content: str = Field(default='', max_length=MAX_NOTE_LEN)
    tags: list[str] = []
    is_pinned: bool = False
    is_favorite: bool = False

    @field_validator('title')
    @classmethod
    def validate_note_title(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('content')
    @classmethod
    def trim_note_content(cls, value: str) -> str:
        return value.strip()

    @field_validator('tags')
    @classmethod
    def normalize_note_tags(cls, value: list[str]) -> list[str]:
        return PasswordEntryBase.normalize_tags(value)


class NoteCreate(NoteBase):
    pass


class NoteUpdate(BaseModel):
    notebook_id: int | None = None
    folder_id: int | None = None
    title: str | None = Field(default=None, min_length=1, max_length=MAX_TITLE_LEN)
    content: str | None = Field(default=None, max_length=MAX_NOTE_LEN)
    tags: list[str] | None = None
    is_pinned: bool | None = None
    is_favorite: bool | None = None

    @field_validator('title')
    @classmethod
    def validate_optional_note_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('content')
    @classmethod
    def trim_optional_note_content(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @field_validator('tags')
    @classmethod
    def normalize_optional_note_tags(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return PasswordEntryBase.normalize_tags(value)


class NoteAttachmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    note_id: int
    kind: str
    original_name: str
    mime_type: str
    size_bytes: int
    storage_path: str
    url: str
    created_at: datetime


class NoteOut(NoteBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    last_edited_at: datetime
    deleted_at: datetime | None = None
    notebook_id: int | None = None
    folder_id: int | None = None


class NoteTemplateBase(BaseModel):
    title: str = Field(min_length=1, max_length=MAX_TITLE_LEN)
    content: str = Field(default='', max_length=MAX_NOTE_LEN)
    tags: list[str] = []

    @field_validator('title')
    @classmethod
    def validate_template_title(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('content')
    @classmethod
    def trim_template_content(cls, value: str) -> str:
        return value.strip()

    @field_validator('tags')
    @classmethod
    def normalize_template_tags(cls, value: list[str]) -> list[str]:
        return PasswordEntryBase.normalize_tags(value)


class NoteTemplateCreate(NoteTemplateBase):
    pass


class NoteTemplateUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=MAX_TITLE_LEN)
    content: str | None = Field(default=None, max_length=MAX_NOTE_LEN)
    tags: list[str] | None = None

    @field_validator('title')
    @classmethod
    def validate_optional_template_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('content')
    @classmethod
    def trim_optional_template_content(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @field_validator('tags')
    @classmethod
    def normalize_optional_template_tags(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return PasswordEntryBase.normalize_tags(value)


class NoteTemplateOut(NoteTemplateBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class NoteTemplateDraftOut(BaseModel):
    title: str
    content: str
    tags: list[str]
    source_template_id: int


class NoteBatchDeleteRequest(BaseModel):
    ids: list[int]

    @field_validator('ids')
    @classmethod
    def validate_ids(cls, value: list[int]) -> list[int]:
        if not value:
            raise ValueError('ids cannot be empty')
        if len(value) > MAX_BATCH_DELETE_IDS:
            raise ValueError(f'ids cannot exceed {MAX_BATCH_DELETE_IDS}')
        return sorted(set(value))


class NoteBatchDeleteResult(BaseModel):
    ok: bool
    deleted_ids: list[int]
    missing_ids: list[int] = []


class NoteSearchParams(BaseModel):
    query: str | None = None
    tag: str | None = None
    scope: str | None = None
    deleted: bool = False


class TodoBase(BaseModel):
    title: str = Field(min_length=1, max_length=MAX_TITLE_LEN)
    parent_id: int | None = None
    description: str | None = Field(default=None, max_length=MAX_NOTE_LEN)
    due_date: datetime | None = None
    reminder_at: datetime | None = None
    is_done: bool = False
    is_pinned: bool = False
    is_favorite: bool = False

    @field_validator('title')
    @classmethod
    def validate_todo_title(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('description')
    @classmethod
    def trim_todo_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None


class TodoCreate(TodoBase):
    pass


class TodoUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=MAX_TITLE_LEN)
    description: str | None = Field(default=None, max_length=MAX_NOTE_LEN)
    due_date: datetime | None = None
    reminder_at: datetime | None = None
    is_done: bool | None = None
    is_pinned: bool | None = None
    is_favorite: bool | None = None
    parent_id: int | None = None

    @field_validator('title')
    @classmethod
    def validate_optional_todo_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

    @field_validator('description')
    @classmethod
    def trim_optional_todo_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None


class TodoOut(TodoBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class TodoBatchDeleteRequest(BaseModel):
    ids: list[int]

    @field_validator('ids')
    @classmethod
    def validate_ids(cls, value: list[int]) -> list[int]:
        if not value:
            raise ValueError('ids cannot be empty')
        if len(value) > MAX_BATCH_DELETE_IDS:
            raise ValueError(f'ids cannot exceed {MAX_BATCH_DELETE_IDS}')
        return sorted(set(value))


class TodoBatchDeleteResult(BaseModel):
    ok: bool
    deleted_ids: list[int]
    missing_ids: list[int] = []


class TodoSearchParams(BaseModel):
    query: str | None = None
    is_done: bool | None = None
    deleted: bool = False


class SyncPayload(BaseModel):
    password_entries: list[PasswordEntrySyncItem] = []
    notebooks: list[NotebookOut] = []
    folders: list[FolderOut] = []
    notes: list[NoteOut] = []
    todos: list[TodoOut] = []
    note_templates: list[NoteTemplateOut] = []

    @field_validator('password_entries', 'notes', 'todos', 'note_templates')
    @classmethod
    def validate_sync_size(cls, value: list) -> list:
        if len(value) > MAX_SYNC_ITEMS:
            raise ValueError(f'sync items cannot exceed {MAX_SYNC_ITEMS}')
        return value


class SystemConfigItem(BaseModel):
    key: str = Field(min_length=1, max_length=100)
    value: str = Field(max_length=2000)


class SystemConfigUpdateResult(BaseModel):
    ok: bool


class GeneratedPasswordOut(BaseModel):
    password: str


class FolderBase(BaseModel):
    title: str = Field(min_length=1, max_length=MAX_TITLE_LEN)
    kind: str = 'note'  # 'note', 'password', 'todo'
    parent_id: int | None = None
    notebook_id: int | None = None

    @field_validator('title')
    @classmethod
    def validate_folder_title(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError('title is required')
        return trimmed

class FolderCreate(FolderBase):
    pass

class FolderUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=MAX_TITLE_LEN)
    parent_id: int | None = None
    notebook_id: int | None = None

class FolderOut(FolderBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None
