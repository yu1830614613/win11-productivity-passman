# PHASE2-DEVOPS-REPORT

- 项目：`win11-productivity-passman`
- 阶段：二期运行保障（DevOps）
- 完成时间：2026-03-22
- 负责人：DevOps 子代理

---

## 1. 本次交付目标

围绕二期“可运行、可观测、可排障”目标，补齐以下运行保障能力：

1. 启动脚本（start）
2. 停止脚本（stop）
3. 状态脚本（status）
4. 环境校验脚本（check-env）
5. 健康检查脚本（health-check）
6. 日志排障手册（runbook）

---

## 2. 交付清单

### 2.1 新增脚本

目录：`scripts/devops/`

- `start.ps1`
- `stop.ps1`
- `status.ps1`
- `check-env.ps1`
- `health-check.ps1`

### 2.2 新增运行元数据与日志约定

`start.ps1` 启动后会在项目根目录自动维护：

- `.runtime/backend.process.json`（进程元数据）
- `.runtime/backend.out.log`（stdout）
- `.runtime/backend.err.log`（stderr）

---

## 3. 脚本能力说明

### 3.1 `start.ps1`

功能：
- 检查并复用/阻止重复启动（基于 `.runtime/backend.process.json`）
- 自动检查并补齐 `backend/.env`（不存在时从 `.env.example` 复制）
- 默认执行数据库初始化：`python -m scripts.init_db`
- 启动 Uvicorn 后端并记录日志

用法：
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\devops\start.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\devops\start.ps1 -Port 8010
powershell -ExecutionPolicy Bypass -File .\scripts\devops\start.ps1 -SkipInitDb
powershell -ExecutionPolicy Bypass -File .\scripts\devops\start.ps1 -Force
```

---

### 3.2 `stop.ps1`

功能：
- 按元数据中的 PID 停止后端进程
- 进程不存在时自动清理元数据

用法：
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\devops\stop.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\devops\stop.ps1 -Force
```

---

### 3.3 `status.ps1`

功能：
- 显示运行状态（pid/port/started/log 路径）
- 触发 `/health` 探活
- 回显 stderr 最近 10 行，方便快速定位

用法：
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\devops\status.ps1
```

---

### 3.4 `check-env.ps1`

功能：
- 检查 PowerShell 版本
- 检查 Node/NPM 可用性
- 检查 backend venv Python
- 检查 `backend/.env` 是否存在（可选自动创建）
- 检查 `.env` 中关键占位符是否已替换
- 检查关键 Python 依赖可导入
- 检查 8000 端口占用是否被非 Python 进程占用

用法：
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\devops\check-env.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\devops\check-env.ps1 -AutoCreateEnv
```

---

### 3.5 `health-check.ps1`

功能（端到端最小链路）：
- `GET /health`
- 注册（`/api/auth/register`）
- 登录（`/api/auth/login`）
- 当前用户（`/api/auth/me`）
- 密码条目创建+删除（`/api/passwords`）

用法：
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\devops\health-check.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\devops\health-check.ps1 -BaseUrl http://127.0.0.1:8010
```

---

## 4. 验证结果（实测）

### 4.1 环境校验

命令：
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\devops\check-env.ps1
```

结果：
- PowerShell / Node / NPM / venv / 依赖导入检查通过
- 检测到 `8000` 端口被非 Python 进程占用（预期拦截，防止误抢端口）

结论：
- 脚本行为符合设计：环境合格但端口冲突需处理

### 4.2 启动-状态-健康-停止闭环

实测使用端口 `8010`：

1. `start.ps1 -Port 8010` 启动成功
2. `status.ps1` 输出运行状态且 `/health`=OK
3. `health-check.ps1 -BaseUrl http://127.0.0.1:8010` 全部 PASS（5/5）
4. `stop.ps1` 停止成功

结论：
- 运行保障闭环已打通，可作为二期日常运维基础流程

---

## 5. 日志排障手册（Runbook）

### 5.1 推荐排障顺序

1. 看状态：
```powershell
powershell -File .\scripts\devops\status.ps1
```
2. 看 stderr：
```powershell
Get-Content .\.runtime\backend.err.log -Tail 100
```
3. 看 stdout：
```powershell
Get-Content .\.runtime\backend.out.log -Tail 100
```
4. 直接探活：
```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```
5. 跑端到端健康检查：
```powershell
powershell -File .\scripts\devops\health-check.ps1
```

---

### 5.2 常见故障与处理

#### 故障 A：`ModuleNotFoundError: No module named 'app'`

症状：初始化 DB 时报 `scripts\init_db.py` 直接运行找不到模块。

原因：从错误工作目录执行脚本，Python 模块路径不正确。

处理：
- 已在 `start.ps1` 内修复为：`python -m scripts.init_db` 且先进入 `backend` 工作目录。
- 手工执行时也使用模块方式：
```powershell
cd backend
.\.venv\Scripts\python.exe -m scripts.init_db
```

---

#### 故障 B：`check-env` 报端口 8000 被占用

症状：
- `[FAIL] port 8000 is free or already owned by python`

处理：
1. 查占用进程：
```powershell
netstat -ano | findstr :8000
```
2. 改端口启动：
```powershell
powershell -File .\scripts\devops\start.ps1 -Port 8010
```
3. 健康检查指定 BaseUrl：
```powershell
powershell -File .\scripts\devops\health-check.ps1 -BaseUrl http://127.0.0.1:8010
```

---

#### 故障 C：启动后很快退出

症状：`start.ps1` 报 backend exited unexpectedly。

处理：
1. 查看 stderr 最近 50 行（脚本已自动输出）
2. 补充检查 `.env` 是否存在且占位符已替换
3. 执行环境校验：
```powershell
powershell -File .\scripts\devops\check-env.ps1
```
4. 必要时跳过 init_db 进行隔离验证：
```powershell
powershell -File .\scripts\devops\start.ps1 -SkipInitDb
```

---

#### 故障 D：健康检查失败（认证/CRUD）

处理：
1. 先确认 `/health` 正常
2. 查看 `.runtime/backend.err.log` 是否有 4xx/5xx 栈
3. 确认后端 API 基地址与脚本 `BaseUrl` 一致
4. 若切换端口，统一修改所有调用命令中的端口

---

## 6. 与现有 QA 资产的关系

- `qa/scripts/api-smoke.ps1` 已存在，但文档 `qa/scripts/README.md` 中默认接口说明与当前后端实际路由有历史偏差。
- 本次 `scripts/devops/health-check.ps1` 已按当前后端真实接口实现，可作为二期运维健康探针。

建议后续：
1. 统一 QA README 的接口约定到当前契约
2. 在 CI 中增加 `check-env + health-check` 的预发布门禁

---

## 7. 后续建议（可选增强）

1. 增加 `restart.ps1`（stop + start 封装）
2. `status.ps1` 增加 JSON 输出（便于 CI 解析）
3. 健康检查增加 `/api/sync/pull` 与 `/api/admin/config` 探针（含管理员 token 流程）
4. 增加日志轮转策略（按大小或日期）

---

## 8. 结论

二期运行保障核心能力已落地并实测通过：

- 启动/停止/状态：✅
- 环境校验：✅（可识别端口冲突）
- 健康检查：✅（最小主链路 5/5 PASS）
- 日志排障手册：✅（已形成标准化 runbook）

可支持项目进入“可稳定运行 + 可快速定位问题”的二期运维基线。