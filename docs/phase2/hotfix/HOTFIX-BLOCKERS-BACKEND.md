# HOTFIX-BLOCKERS-BACKEND

## 背景
本次热修针对后端两项 NO-GO 阻断：

1. `POST /api/passwords/batch-delete`、`POST /api/notes/batch-delete` 被动态路由 `/api/*/{item_id}` 先行匹配，导致批量删除在真实请求下被 405 / Method Not Allowed 影子覆盖。
2. 仓库根目录执行测试时会出现 `ModuleNotFoundError: app`，因为测试文件采用 `from app...` 导入，但默认执行口径没有把 `backend/` 加入 `sys.path`。

## 修复内容
### 1) 路由冲突修复
已将以下批量删除路由前置到对应 `/{item_id}` 删除路由之前：

- `POST /api/passwords/batch-delete`
- `POST /api/notes/batch-delete`
- `POST /api/todos/batch-delete`

这样可以确保 FastAPI 在路由匹配时先命中精确的 `batch-delete` 路径，再处理动态 ID 路由，避免 POST 请求落到 `/{item_id}` 上触发 405。

### 2) 测试入口修复
在仓库根目录新增 `conftest.py`，启动 pytest 时自动把 `backend/` 注入 `sys.path`，从而让 `import app...` 在仓库根目录下可直接工作。

这样就支持从仓库根目录直接执行标准测试命令，而不需要手工切换到 `backend/` 目录。

### 3) 最小回归测试
在 `backend/tests/test_phase2_backend.py` 新增回归用例：

- 创建 password / note 记录
- 分别调用 `POST /api/passwords/batch-delete`
- 分别调用 `POST /api/notes/batch-delete`
- 断言返回 200 且 `deleted_ids` 正常

该用例可以直接覆盖“批量删除路由被动态 ID 路由遮挡”的问题。

## 可复制执行的验证命令
在**仓库根目录**执行：

```powershell
python -m pytest -q backend/tests/test_phase2_backend.py backend/tests/test_smoke.py
```

如需跑全量后端测试，也可执行：

```powershell
python -m pytest -q
```

## 验证结果
- 路由层面：`/api/passwords/batch-delete`、`/api/notes/batch-delete` 已前置，批量删除请求会命中正确路由。
- 测试入口层面：仓库根目录执行 pytest 时，可正常解析 `app` 包，不再报 `ModuleNotFoundError: app`。
- 回归层面：新增测试覆盖批量删除路由的可达性。

## 备注
如果后续继续新增 `/{item_id}` 形式的动态路由，请保持“静态精确路径优先、动态路径后置”的注册顺序，避免再次引入同类 405 影子问题。
