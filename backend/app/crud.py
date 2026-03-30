import json
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models, security


def now_utc() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def parse_tags(raw):
    if raw is None:
        return '[]'
    if isinstance(raw, str):
        return json.dumps([x for x in [t.strip() for t in raw.split(',')] if x])
    return json.dumps(raw)


def tags_to_list(raw):
    if not raw:
        return []
    try:
        return list(json.loads(raw))
    except Exception:
        return []


def get_user_by_email(db: Session, email: str):
    return db.scalar(select(models.User).where(models.User.email == email.lower()))


def create_user(db: Session, email: str, password: str, is_admin: bool = False):
    user = models.User(email=email.lower(), hashed_password=security.hash_password(password), is_admin=is_admin)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str):
    user = get_user_by_email(db, email)
    if not user or not user.is_active or not security.verify_password(password, user.hashed_password):
        return None
    user.last_login_at = now_utc()
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def create_reset_token(db: Session, user: models.User, ttl_minutes: int = 30):
    token = security.generate_password(32)
    token_hash = security.hash_reset_token(token)
    rt = models.ResetToken(user_id=user.id, token_hash=token_hash, expires_at=now_utc() + timedelta(minutes=ttl_minutes))
    db.add(rt)
    db.commit()
    db.refresh(rt)
    return rt, token


def consume_reset_token(db: Session, token: str):
    token_hash = security.hash_reset_token(token)
    rt = db.scalar(select(models.ResetToken).where(models.ResetToken.token_hash == token_hash))
    if not rt or rt.used_at or rt.expires_at < now_utc():
        return None
    rt.used_at = now_utc()
    db.add(rt)
    db.commit()
    db.refresh(rt)
    return rt


def set_new_password(db: Session, user: models.User, password: str):
    user.hashed_password = security.hash_password(password)
    db.add(user)
    db.commit()


def get_notebook(db: Session, user_id: int, notebook_id: int):
    row = db.get(models.Notebook, notebook_id)
    if not row or row.user_id != user_id:
        return None
    return row


def get_folder(db: Session, user_id: int, folder_id: int):
    row = db.get(models.Folder, folder_id)
    if not row or row.user_id != user_id:
        return None
    return row


def get_note(db: Session, user_id: int, note_id: int):
    row = db.get(models.Note, note_id)
    if not row or row.user_id != user_id:
        return None
    return row
