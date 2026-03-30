# Independent Review — 笔记 P0（笔记本 / 文件夹）

## Scope
Independent review only. Focused on logic correctness, configuration closure, maintainability, and security boundaries.

## Findings

### 1) 笔记“笔记本 / 文件夹”能力未闭环
The current implementation only supports a flat `Note` entity with `title`, `content`, and `tags`.

Evidence:
- Backend model `backend/app/models.py`: `Note` has no notebook/folder foreign key or folder path field.
- Backend schemas `backend/app/schemas.py`: note create/update/output models do not include notebook/folder data.
- Backend routes `backend/app/main.py`: `/api/notes` CRUD operates only on flat notes.
- Frontend `src/App.jsx` / `src/api.js`: note UI and API mapping expose no notebook/folder selection, filtering, or hierarchy.

Impact:
- The P0 requirement for notebook/folder organization is not implemented end-to-end.
- There is no persistence, API contract, or UI path to create, move, list, or delete notebooks/folders.
- This is a configuration/feature closure gap, not just a presentation omission.

### 2) 现有设计无法支撑后续可维护扩展
Because notes are modeled as a single flat table without hierarchy metadata, adding notebook/folder support later would require invasive changes across:
- database schema / migration
- CRUD and sync payloads
- import/export formats
- frontend state and selection logic

This raises implementation cost and makes the current note system hard to evolve safely.

### 3) 安全边界本身没有明显越权问题，但也没有文件夹级隔离
The current notes APIs are user-scoped via `user_id`, which is good. However, because there is no notebook/folder boundary at all, there is also no folder-level authorization or ownership model to review. That means the requested security boundary for notebook/folder management is not present in the product.

## Conclusion
Reject