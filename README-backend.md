# win11-productivity-passman 后端 MVP

本目录下的 `backend/` 提供一个可直接在 Windows 本地运行的后端 MVP。

## 快速启动
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python scripts\init_db.py
uvicorn app.main:app --reload
```

## 验证
```powershell
cd backend
pytest -q
```

## 核心能力
- 邮箱+密码注册/登录
- 忘记密码：请求 token + token 重置（邮件写入日志）
- 密码条目 / 笔记 / 待办 CRUD
- 自动生成强密码
- 全量同步 + LWW 写入
- 管理员登录、用户列表、系统配置读写

## 默认管理员
`.env` 默认值：
- `admin@local`
- `Admin123456!`

## API 文档
推荐按演示口径启动到 `8001`：
- 健康检查：`http://127.0.0.1:8001/api/health`
- Swagger：`http://127.0.0.1:8001/docs`
