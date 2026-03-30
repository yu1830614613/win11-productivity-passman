# BACKEND IMPLEMENTATION — Notes P0

## 已完成范围

### 1) 笔记分层数据能力
- 新增/补齐 `notebook`、`folder`、`note` 三层后端对象
- `note` 记录支持关联 `notebook_id`、`folder_id`
- 支持笔记在 notebook/folder 间移动
- 支持 notebook / folder / note 重命名

### 2) 软删除与恢复
- notebook / folder / note 统一采用 `deleted_at` 软删除
- 增加恢复接口：
  - `POST /api/notebooks/{id}/restore`
  - `POST /api/folders/{id}/restore`
  - `POST /api/notes/{id}/restore`
- `GET` 列表默认排除已删除对象，支持 `deleted=true` 查看回收站内容

### 3) scope 搜索
- `GET /api/notes` 增加 `scope` 参数
- 支持：
  - `all`
  - `notebook`
  - `folder`
  - `global`
- 同时保留 `query` 与 `tag` 搜索能力

### 4) 认证同步不回退
- 继续沿用现有 JWT 登录态
- `auth/me`、登录、注册行为不回退
- sync pull/push 扩展包含 notebook / folder / note 层级数据
- 旧数据兼容通过启动迁移补列，避免在现有库上写入 500

## 接口变更摘要

### Notebooks
- `GET /api/notebooks`
- `POST /api/notebooks`
- `PUT /api/notebooks/{id}`
- `DELETE /api/notebooks/{id}`
- `POST /api/notebooks/{id}/restore`

### Folders
- `GET /api/folders`
- `POST /api/folders`
- `PUT /api/folders/{id}`
- `DELETE /api/folders/{id}`
- `POST /api/folders/{id}/restore`

### Notes
- `GET /api/notes?scope=...`
- `POST /api/notes`
- `PUT /api/notes/{id}`
- `PUT /api/notes/{id}/move`
- `DELETE /api/notes/{id}`
- `POST /api/notes/{id}/restore`
- `POST /api/notes/batch-delete`

### Sync
- `GET /api/sync/pull`
- `POST /api/sync/push`
- 同步 payload 新增：`notebooks`、`folders`

## 测试
已补测试：`backend/tests/test_notes_p0.py`

已运行并通过：

```powershell
.\backend\.venv\Scripts\python.exe -m pytest -q
```

结果：通过。

## 运行时注意事项
- 现有 SQLite 库已通过启动迁移补列，避免旧库因新字段导致写入失败
- 当前测试库会在启动时自动创建/迁移表结构
- 仍有若干 DeprecationWarning（`on_event` / `utcnow`），不影响本次验收
