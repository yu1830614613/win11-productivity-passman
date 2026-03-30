import secrets

from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=Path(__file__).resolve().parents[1] / '.env', extra='ignore')
    app_name: str = 'win11-productivity-passman'
    database_url: str = 'sqlite:///./app.db'
    jwt_secret: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    jwt_algorithm: str = 'HS256'
    access_token_expire_minutes: int = 60 * 24 * 7
    admin_email: str = 'admin@example.com'
    admin_password: str = Field(default_factory=lambda: secrets.token_urlsafe(24))
    mail_log_path: str = './mail.log'
    audit_log_path: str = './audit.log'
    max_import_body_bytes: int = 1024 * 1024
    max_import_rows: int = 1000
    max_export_rows: int = 5000
    note_attachments_root: str = './storage/uploads'
    note_attachments_dir: str = './storage/uploads/notes'
    note_attachment_max_size_bytes: int = 50 * 1024 * 1024


settings = Settings()
