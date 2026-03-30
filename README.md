# Win11 Productivity Passman

一款基于 **Electron + React + FastAPI** 的桌面密码管理工具（C/S 架构）。

## 目录结构

```
win11-productivity-passman/
├── frontend/          # 前端工程（Electron + Vite + React）
│   ├── src/           # React 源码 & 组件
│   ├── electron/      # Electron 主进程 & preload
│   ├── index.html     # HTML 入口
│   ├── vite.config.js # Vite 构建配置
│   └── package.json   # 前端依赖
├── backend/           # 后端工程（Python FastAPI）
│   ├── app/           # 应用模块（路由、模型、服务）
│   ├── requirements.txt
│   └── .env           # 环境配置
├── docs/              # 项目文档
└── README.md          # 本文件
```

## 快速启动

### 后端

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 前端（Electron 桌面）

```bash
cd frontend
npm install
npm run dev        # 启动 Vite + Electron 开发模式
```

### 仅 Web 预览

```bash
cd frontend
npm run dev:web    # 仅启动 Vite 开发服务器
```

## 技术栈

| 层 | 技术 |
|---|---|
| 桌面宿主 | Electron 33 |
| 前端框架 | React 18 + Vite 5 |
| 富文本 | Tiptap 3 |
| 后端 | Python FastAPI |
| 数据库 | SQLite（通过 SQLAlchemy） |
