# HOTFIX BLOCKERS REVIEW

项目：`D:/ocean/create_project/win11-productivity-passman`

本次独立复审范围：
- 批量删除路由修复
- 测试入口口径
- 配置闭环
- 可维护性

## 结论

- 批量删除路由本身已修复，且有对应回归覆盖：`/api/passwords/batch-delete`、`/api/notes/batch-delete`、`/api/todos/batch-delete`。
- 但本次热修**未形成真正的配置闭环**，并且**测试入口口径仍然分散**，会影响后续维护与复跑一致性。

## 关键发现

### 1) 配置闭环不成立（Blocker）

前端已经把系统配置读出来并映射为：
- `syncEnabled`
- `emailResetEnabled`
- `auditLog`

但后端实际运行逻辑并没有把这些配置真正接入。

证据：
- `backend/app/main.py` 中 `GET /api/admin/config` / `PUT /api/admin/config` 只是读写 `SystemConfig`
- `sync_status()` 直接返回 `{'ok': True, 'status': 'ready', 'sync_enabled': True}`，`sync_enabled` 为硬编码常量
- `/api/auth/password-reset/request` 未检查 `email_reset_enabled`
- `audit_event()` 也未读取 `audit_log` 开关，日志始终写入

影响：
- 管理员在页面上修改配置后，系统行为不变
- “配置展示 → 配置变更 → 业务生效”链路断裂
- 这属于热修目标中的核心缺口，不能算闭环完成

### 2) 测试入口口径不统一（Blocker）

当前测试入口分散在：
- `backend/.venv/Scripts/python.exe -m pytest -q`
- `qa/scripts/api-smoke.ps1 -BaseUrl ...`
- 前端 `npm run build`

但仓库根目录 `package.json` 没有 `test` 入口，后端也没有一个统一、可发现的顶层测试命令；QA 文档依赖 Windows 绝对路径和本机虚拟环境路径。

影响：
- 新成员或 CI 很难从单一入口复跑
- 环境依赖强，口径容易漂移
- 后续热修/回归会继续产生“文档可跑、实际需手工拼路径”的维护成本

### 3) 可维护性风险（Non-blocking but relevant）

- 配置 key 使用字符串常量分散在前后端，没有共享定义或枚举
- `syncEnabled/emailResetEnabled/auditLog` 在 UI 层是状态，在后端层是另一套 key，缺少统一契约
- 测试与 QA 文档中存在多处“路径型入口”，不利于迁移与自动化

## 复审意见

- **批量删除路由修复：通过**
- **测试入口口径：未达统一标准**
- **配置闭环：未完成**
- **可维护性：仍有明显债务**

## 最终判定

Reject
