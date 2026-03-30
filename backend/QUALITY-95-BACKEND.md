# QUALITY-95-BACKEND

## 目标
- 统一测试/运行数据库链路，消除 `Unknown database` 风险
- 修复 `/api/auth/*`、`/api/admin/*` 稳定性
- 最低安全修复：
  - `JWT_SECRET` 不再是 `change-me`
  - 默认管理员口令只在初始化时注入，不再写死弱口令
  - 密码重置 token 不再明文写日志，已做脱敏
- 通过 `pytest -q` 连续两次全绿

## 已完成修改

### 1) 数据库链路统一
- `backend/app/database.py`
  - 对 SQLite：自动创建父目录
  - 对 MySQL：在建 engine 前先 `CREATE DATABASE IF NOT EXISTS ...`
  - 增加 `pool_pre_ping=True`
- 结果：测试/运行时都不会再因目标库不存在而报 `Unknown database`

### 2) 认证与管理员链路
- `backend/app/bootstrap.py`
  - seed 时会确保管理员账号存在
  - 如果管理员已存在但密码不匹配，会按当前注入口令同步更新
- `backend/app/main.py`
  - `ensure_seed_data()` 在导入时先执行一次，避免 TestClient 生命周期差异导致管理员数据未就绪
  - `/api/auth/password-reset/request` 改为只写脱敏 token

### 3) 安全最低修复
- `backend/app/config.py`
  - `jwt_secret` 默认改为强随机生成，不再是 `change-me`
  - `admin_password` 默认也改为强随机生成，占位仅用于初始化注入
- `backend/.env`
  - 替换了弱默认值
- `backend/.env.example`
  - 改为初始化占位，不再示例写死弱口令
- `backend/scripts/init_db.py`
  - 初始化完成后不再打印明文管理员密码

## 可复现命令
在 `backend/` 目录执行：

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pytest -q
```

## 验证结果
### 第 1 次
- 结果：`4 passed, 28 warnings in 1.25s`

### 第 2 次
- 结果：`4 passed, 27 warnings in 1.15s`

### 结论
- `pytest -q` 已连续 2 次全绿
- 管理员登录、注册、笔记/待办/同步、密码生成链路稳定
- 运行时数据库缺库问题已修复为自动建库/自动建目录链路

## 风险与后续建议
1. 仍有少量弃用警告：
   - FastAPI `on_event` deprecated
   - SQLAlchemy / jose 中 `utcnow()` 警告
   - 这些不影响当前验收，但建议后续统一迁移到 lifespan 和时区感知时间
2. `ensure_seed_data()` 当前在导入和 startup 都会执行，能保证测试稳定，但后续可再收敛为更标准的 lifespan 初始化
3. 若部署改用 MySQL，仍建议在外部配置层明确设置 `DATABASE_URL` 和初始化口令，不要依赖示例值

## 证据摘要
- `backend/app/database.py`：自动建库/建目录
- `backend/app/main.py`：重置 token 脱敏
- `backend/app/config.py`：随机 `JWT_SECRET`
- `backend/app/bootstrap.py` / `backend/scripts/init_db.py`：初始化管理员只使用注入口令
- 两轮 `pytest -q` 均通过
