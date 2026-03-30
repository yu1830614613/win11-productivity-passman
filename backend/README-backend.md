# Backend MVP

FastAPI + SQLite + SQLAlchemy + JWT 的 Win11 本地可跑后端 MVP。

## 已实现
- 注册 / 登录
- 忘记密码：请求重置 token + token 重置，邮件写入日志
- 密码条目 CRUD（分类 / 标签 / 强密码生成）
- 密码条目搜索 / 筛选 / 批量删除 / 批量导入
- 笔记 CRUD + 搜索 / 筛选 / 批量删除
- 目标待办 CRUD（截止日期 / 提醒字段 / 完成状态切换 / 搜索 / 筛选 / 批量删除）
- 同步接口：账号级全量拉取 + LWW 写入 + 同步状态入口
- 管理员最小后台：管理员登录 / 用户列表 / 用户启用禁用 / 系统配置读写
- 统一异常响应、审计日志脱敏、初始化脚本 + smoke 测试

## 本地运行
在 `backend/` 目录执行：

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python scripts\init_db.py
uvicorn app.main:app --reload
```

## 默认管理员
- `admin@local`
- `Admin123456!`

## 验证
```powershell
pytest -q
```

## API 文档
`http://127.0.0.1:8000/docs`
