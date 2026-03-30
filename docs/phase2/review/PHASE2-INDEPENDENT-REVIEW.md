# Phase 2 Independent Review

## 结论
Reject

## 审查范围
- 后端：`backend/app/*`
- 前端：`src/*`
- 测试：`backend/tests/*`
- 二期交付文档：`docs/phase2/*`

## 发现的问题

### 1) 后端测试在当前仓库根目录下无法收集执行
证据：
- 执行 `python -m pytest -q backend\tests` 时，多个测试文件在导入 `app` 包时失败：`ModuleNotFoundError: No module named 'app'`。

影响：
- 二期交付无法通过基础自动化验证。
- 说明项目运行/测试入口不完整，维护成本高，且存在环境耦合问题。

### 2) 前端展示的系统开关未被后端真正执行
证据：
- 前端 `src/api.js` 支持 `syncEnabled`、`emailResetEnabled`、`auditLog` 的读取和更新。
- 但后端 `backend/app/main.py` 中：
  - `/api/sync/status` 固定返回 `{'ok': True, 'status': 'ready', 'sync_enabled': True}`，未读取配置。
  - `/api/auth/password-reset/request` 未检查 `email_reset_enabled`。
  - `auditLog` 也未见统一开关控制。

影响：
- UI 与后端行为不一致，属于逻辑正确性问题。
- 管理员在界面上切换的配置不生效，功能实现不闭环。

### 3) CORS 配置存在安全/兼容性风险
证据：
- `backend/app/main.py` 中使用 `allow_origins=['*']` 同时 `allow_credentials=True`。

影响：
- 这类组合通常不适合作为正式安全配置。
- 若后续接入更敏感的凭据/浏览器环境，可能带来跨域策略和安全边界问题。

### 4) 二期“系统配置”与实际业务状态未形成一致的数据闭环
证据：
- `backend/app/bootstrap.py` 仅初始化 `sync_enabled` 与 `app_version`。
- 前端渲染了 `emailResetEnabled`、`auditLog`，但后端没有对应业务控制逻辑。

影响：
- 可维护性差，后续容易出现“配置存在但不生效”的假功能。

## 说明
- 本次为独立审查线，不参与实现。
- 重点关注代码规范、逻辑正确性、安全、可维护性。
- 由于存在阻断级问题，给出 Reject。
