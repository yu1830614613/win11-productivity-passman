# QA Smoke Scripts

## 1) API Smoke（PowerShell）
脚本：`qa/scripts/api-smoke.ps1`

### 作用
快速验证最小 API 主链路：
- health
- register
- login
- forgot-password trigger
- password CRUD（create/update/delete）

### 执行前提
- 后端服务已启动并可访问
- API 路径与脚本默认路径一致；若不一致请按项目实际修改

### 默认接口约定
- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`（响应包含 `token`）
- `POST /api/auth/forgot-password`
- `POST /api/passwords`
- `PUT /api/passwords/{id}`
- `DELETE /api/passwords/{id}`

### 执行方式（PowerShell）
```powershell
cd D:/ocean/create_project/win11-productivity-passman
$env:BASE_URL = "http://127.0.0.1:8080"
$env:SMOKE_EMAIL = "smoke_user@example.com"
$env:SMOKE_PASSWORD = "Passman123!"
powershell -ExecutionPolicy Bypass -File .\qa\scripts\api-smoke.ps1
```

### 判定标准
- 退出码 `0`：通过
- 退出码 `1`：失败（查看 `[FAIL]` 行定位）

---

## 2) UI Smoke（手工）
请使用：`qa/SMOKE-CHECKLIST.md`，30 分钟内完成，适用于当前 MVP 首版。
