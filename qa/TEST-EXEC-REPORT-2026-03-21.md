# TEST-EXEC-REPORT-2026-03-21

> 项目：`win11-productivity-passman`
> 执行时间：2026-03-21 09:09~09:17 (GMT+8)
> 结论目标：评估“12:00前可交付”质量闸门

## 一、执行范围与结果总览

- [x] 按 README 完成后端安装/启动（有实际修正）
- [x] 执行后端测试 `pytest -q`
- [x] 执行 `qa/scripts/api-smoke.ps1`
- [x] 验证前端构建 `npm install && npm run build`
- [x] 最小链路验证（通过接口手工验证）
- [x] 产出本报告

---

## 二、逐项实测结果

## 1) 后端安装与启动（按 README）

### 实测命令
```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
$env:DATABASE_URL='sqlite:///./app.db'
$env:PYTHONPATH='.'
.\.venv\Scripts\python scripts\init_db.py
.\.venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 发现
- README/脚本默认 `python` 命令在本机不可用（需 `py -3.13`）
- `scripts/init_db.py` 直接执行会报 `ModuleNotFoundError: app`，需 `PYTHONPATH='.'`
- `.env.example` 默认 `DATABASE_URL=mysql+pymysql://...`，但 `requirements.txt` 未包含 `pymysql`，按 README 直接跑会失败

### 结论
- **可启动**，但 README 默认路径不可“一把过”，需现场修正环境变量/启动方式。

---

## 2) 后端测试：`pytest -q`

### 首次失败（定位）
- 报错：`starlette.testclient requires httpx`
- 根因：`requirements.txt` 缺 `httpx`

### 二次修正后通过
补装：
```powershell
.\.venv\Scripts\pip install "httpx<1" "bcrypt==4.0.1"
```
再执行：
```powershell
$env:DATABASE_URL='sqlite:///./app.db'
$env:PYTHONPATH='.'
.\.venv\Scripts\pytest -q
```
结果：`2 passed`

### 额外发现
- `passlib==1.7.4 + bcrypt==5.0.0` 组合触发兼容问题（hash 初始化异常），需降到 `bcrypt==4.0.1`

---

## 3) API 冒烟：`qa/scripts/api-smoke.ps1`

### 执行
```powershell
$env:BASE_URL='http://127.0.0.1:8000'
powershell -ExecutionPolicy Bypass -File qa/scripts/api-smoke.ps1
```

### 结果
- PASS: 1
- FAIL: 6

### 失败定位（脚本与后端契约不一致）
- `GET /api/health` -> 实际是 `GET /health`
- login body 用了 `account` 字段 -> 实际应是 `email`
- 期望 token 字段 `token` -> 实际返回 `access_token`
- `POST /api/auth/forgot-password` -> 实际是 `/api/auth/password-reset/request`
- 密码字段名不一致：脚本 `account/password/note`，后端是 `username/secret/notes`

### 结论
- **冒烟脚本当前不可用（阻塞自动验收）**。

---

## 4) 前端构建

执行：
```powershell
npm install
npm run build
```

结果：**通过**（Vite build 成功，产物输出到 `dist-renderer/`）

---

## 5) 最小手工链路验证（接口方式）

已按链路验证：
1. 注册 ✅
2. 登录 ✅
3. 新增密码 ✅
4. 新增笔记 ✅
5. 新增待办 ✅
6. 手动同步（`GET /api/sync/pull`）✅
7. 管理员登录看用户列表 ⚠️（默认数据下触发问题）

### 管理端问题定位
- 默认管理员是 `admin@local`（README/默认 env）
- 但后端 `EmailStr` 要求合法邮箱域名（需带 `.`），`admin@local` 非法
- 结果：`GET /api/admin/users` 在响应模型校验阶段触发 `500 Internal Server Error`
- 服务日志可复现：`ResponseValidationError ... email not a valid email address`

---

## 三、通过项 / 失败项 / 阻塞项

## 通过项
- 后端服务可在修正后启动
- `pytest -q` 在补齐依赖后通过（2/2）
- 前端可成功构建
- 用户核心链路（注册/登录/密码/笔记/待办/同步）可走通

## 失败项
- 官方 `api-smoke.ps1` 大面积失败（接口契约过期）
- README 默认启动路径在当前机器不直接可用（python / mysql 驱动 / PYTHONPATH）

## 阻塞项（影响演示闭环）
1. **P0**：默认管理员账号 `admin@local` 非法，导致管理员用户列表接口在真实数据下可 500
2. **P0**：`qa/scripts/api-smoke.ps1` 与后端接口不一致，无法作为发布前自动验收门禁

---

## 四、风险分级（P0/P1/P2）

- **P0**
  - 管理端用户列表接口在默认配置下存在 500 风险（可在演示中直接暴露）
  - 冒烟脚本失效，无法保障发布前快速回归
- **P1**
  - `requirements.txt` 缺关键测试依赖（httpx）
  - passlib/bcrypt 版本组合不稳
- **P2**
  - README 与实际启动细节存在偏差（python 启动命令、数据库默认配置）

---

## 五、12:00 质量闸门结论

## **NO-GO**

理由：存在 P0 阻塞（管理端 500 + 冒烟门禁失效），不满足“稳定可演示闭环 + 基本质量门禁”要求。

---

## 六、最小修复建议（命令级，可立即执行）

> 目标：以最小改动在 12:00 前恢复可演示与可验收。

1) 修复默认管理员邮箱（P0）
```powershell
# backend/.env
# ADMIN_EMAIL 改为合法邮箱
ADMIN_EMAIL=admin@example.com

# 清理旧库并重建（测试环境）
cd backend
Remove-Item app.db -Force -ErrorAction SilentlyContinue
$env:DATABASE_URL='sqlite:///./app.db'
$env:PYTHONPATH='.'
.\.venv\Scripts\python scripts\init_db.py
```

2) 修复依赖（P1）
```powershell
cd backend
.\.venv\Scripts\pip install "httpx<1" "bcrypt==4.0.1"
```
并落盘到 `requirements.txt`：
```txt
httpx==0.28.1
bcrypt==4.0.1
```

3) 修复 API 冒烟脚本（P0）
- 把 `qa/scripts/api-smoke.ps1` 中接口/字段改为后端真实契约：
  - `/api/health` -> `/health`
  - login body `account` -> `email`
  - token `token` -> `access_token`
  - forgot `/api/auth/forgot-password` -> `/api/auth/password-reset/request`
  - password payload `account/password/note` -> `username/secret/notes`

4) 修复后复测门禁
```powershell
cd backend
$env:DATABASE_URL='sqlite:///./app.db'
$env:PYTHONPATH='.'
.\.venv\Scripts\pytest -q

cd ..
powershell -ExecutionPolicy Bypass -File qa/scripts/api-smoke.ps1 -BaseUrl http://127.0.0.1:8000
npm run build
```

---

## 七、建议的发布前最低通过标准

- `pytest -q` 全绿
- `api-smoke.ps1` 全绿
- 演示链路 7 步全绿（含管理员用户列表）
- 管理端接口不出现 500

---

（本报告基于实机命令执行与服务日志，不是文档推演。）
