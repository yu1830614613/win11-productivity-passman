from __future__ import annotations

import json
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Any

from .config import settings

LOGGER_NAME = 'passman.audit'

SENSITIVE_KEYS = {
    'password',
    'new_password',
    'secret',
    'token',
    'token_hash',
    'authorization',
    'access_token',
    'refresh_token',
    'cookie',
}


def _sanitize(value: Any) -> Any:
    if isinstance(value, dict):
        cleaned: dict[str, Any] = {}
        for k, v in value.items():
            key = str(k).lower()
            if any(sk in key for sk in SENSITIVE_KEYS):
                cleaned[str(k)] = '<redacted>'
            else:
                cleaned[str(k)] = _sanitize(v)
        return cleaned
    if isinstance(value, list):
        return [_sanitize(v) for v in value]
    if isinstance(value, str):
        if len(value) > 120:
            return value[:24] + '…<truncated>'
        return value
    return value


def get_audit_logger() -> logging.Logger:
    logger = logging.getLogger(LOGGER_NAME)
    if logger.handlers:
        return logger

    logger.setLevel(logging.INFO)
    logger.propagate = False

    log_path = Path(settings.audit_log_path)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    handler = RotatingFileHandler(log_path, maxBytes=1024 * 1024, backupCount=3, encoding='utf-8')
    handler.setFormatter(logging.Formatter('%(message)s'))
    logger.addHandler(handler)
    return logger


def audit_event(event: str, *, actor: str | None = None, resource: str | None = None, resource_id: Any = None, status: str = 'ok', details: dict[str, Any] | None = None) -> None:
    payload = {
        'event': event,
        'actor': actor,
        'resource': resource,
        'resource_id': resource_id,
        'status': status,
        'details': _sanitize(details or {}),
    }
    get_audit_logger().info(json.dumps(payload, ensure_ascii=False, default=str))
