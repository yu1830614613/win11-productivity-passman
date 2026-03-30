from __future__ import annotations

import csv
import io
from dataclasses import dataclass
from typing import Any

ALIASES = {
    'title': 'title',
    'name': 'title',
    'username': 'username',
    'account': 'username',
    'secret': 'secret',
    'password': 'secret',
    'url': 'url',
    'website': 'url',
    'category': 'category',
    'notes': 'notes',
}


@dataclass
class ImportItem:
    row_number: int
    data: dict[str, Any]


class ImportParseError(ValueError):
    pass


def _normalize_key(key: str) -> str:
    return ''.join(ch for ch in key.strip().lower() if ch not in {' ', '-', '_'})


def normalize_record(record: dict[str, Any]) -> dict[str, Any]:
    normalized: dict[str, Any] = {}
    for raw_key, value in record.items():
        if raw_key is None:
            continue
        mapped = ALIASES.get(_normalize_key(str(raw_key)))
        if mapped and value is not None:
            normalized[mapped] = value
    return normalized


def parse_import_payload(payload: Any) -> tuple[list[ImportItem], str]:
    """Return normalized items and mode hint (csv/json).

    Supported payloads:
    - list[object] for JSON array
    - raw CSV text as a string
    - dict with csv_text or csv for CSV input
    - dict with items for JSON-array wrapper
    """
    if isinstance(payload, list):
        return [_json_item(i + 1, x) for i, x in enumerate(payload)], 'json'

    if isinstance(payload, str):
        return parse_csv_text(payload), 'csv'

    if not isinstance(payload, dict):
        raise ImportParseError('Payload must be a JSON array, CSV string, or an object containing csv_text/items')

    if 'csv_text' in payload or 'csv' in payload:
        csv_text = payload.get('csv_text') or payload.get('csv') or ''
        return parse_csv_text(csv_text), 'csv'

    items = payload.get('items')
    if isinstance(items, list):
        return [_json_item(i + 1, x) for i, x in enumerate(items)], 'json'

    raise ImportParseError('Payload must include csv_text, csv, or items')


def parse_csv_text(csv_text: str) -> list[ImportItem]:
    if not isinstance(csv_text, str) or not csv_text.strip():
        raise ImportParseError('csv_text must be a non-empty string')

    reader = csv.DictReader(io.StringIO(csv_text))
    if not reader.fieldnames:
        raise ImportParseError('CSV header row is required')

    items: list[ImportItem] = []
    for idx, row in enumerate(reader, start=2):
        items.append(_json_item(idx, row))
    return items


def _json_item(row_number: int, raw: Any) -> ImportItem:
    if not isinstance(raw, dict):
        raise ImportParseError(f'Row {row_number}: each item must be an object')
    return ImportItem(row_number=row_number, data=normalize_record(raw))
