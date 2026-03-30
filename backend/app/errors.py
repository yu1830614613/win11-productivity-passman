from __future__ import annotations

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError


SENSITIVE_INPUT_KEYS = {'password', 'new_password', 'secret', 'token', 'authorization'}


def api_error(status_code: int, code: str, detail: str, *, extra: dict | None = None):
    body = {'detail': detail, 'code': code}
    if extra:
        body['extra'] = extra
    return JSONResponse(status_code=status_code, content=body)


def _sanitize_validation_errors(errors: list[dict]) -> list[dict]:
    cleaned: list[dict] = []
    for err in errors:
        e = dict(err)
        loc = e.get('loc') or []
        if any(str(part).lower() in SENSITIVE_INPUT_KEYS for part in loc):
            e.pop('input', None)
            e['msg'] = 'Invalid sensitive field'
        cleaned.append(e)
    return cleaned


def validation_exception_handler(_: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            'detail': 'Validation failed',
            'code': 'validation_error',
            'errors': _sanitize_validation_errors(exc.errors()),
        },
    )


def sqlalchemy_exception_handler(_: Request, exc: SQLAlchemyError):
    return JSONResponse(status_code=500, content={'detail': 'Database operation failed', 'code': 'database_error'})


def unexpected_exception_handler(_: Request, exc: Exception):
    return JSONResponse(status_code=500, content={'detail': 'Internal server error', 'code': 'internal_error'})
