from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from jose import jwt

from .config import settings

_HASH_PREFIX = 'pbkdf2_sha256'
_HASH_ITERATIONS = 260000
_SALT_BYTES = 16


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode('ascii').rstrip('=')


def _b64decode(text: str) -> bytes:
    padding = '=' * (-len(text) % 4)
    return base64.b64decode(text + padding)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(_SALT_BYTES)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, _HASH_ITERATIONS)
    return f'{_HASH_PREFIX}${_HASH_ITERATIONS}${_b64(salt)}${_b64(digest)}'


def verify_password(password: str, hashed_password: str) -> bool:
    if hashed_password.startswith(f'{_HASH_PREFIX}$'):
        try:
            _, iterations, salt_b64, digest_b64 = hashed_password.split('$', 3)
            digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), _b64decode(salt_b64), int(iterations))
            return hmac.compare_digest(_b64(digest), digest_b64)
        except Exception:
            return False
    return False


def create_access_token(subject: str, is_admin: bool = False) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode({'sub': subject, 'adm': is_admin, 'exp': expire}, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])


def generate_password(length: int = 20) -> str:
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()-_=+'
    return ''.join(secrets.choice(alphabet) for _ in range(length))


def hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode('utf-8')).hexdigest()
