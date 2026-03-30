# 架构说明

## 总览

Win11 Productivity Passman 采用 **C/S（客户端/服务端）** 分离架构：

```
┌──────────────────────────────────────────┐
│          Electron 桌面客户端              │
│  ┌────────────────────────────────────┐  │
│  │   React UI (Vite 构建)             │  │
│  │   src/App.jsx  + src/components/  │  │
│  └────────────────┬───────────────────┘  │
│                   │ HTTP (localhost:8000) │
└───────────────────┼──────────────────────┘
                    ▼
┌──────────────────────────────────────────┐
│        FastAPI 后端服务                   │
│   backend/app/                           │
│   ├── routers/  (API 路由)               │
│   ├── models/   (数据模型)               │
│   ├── services/ (业务逻辑)               │
│   └── database.py                        │
└──────────────────────────────────────────┘
```

## 前端内部结构

```
frontend/src/
├── App.jsx              # 主组件（状态管理 + 路由调度）
├── api.js               # API 客户端（封装 fetch）
├── main.jsx             # React 渲染入口
├── styles.css           # 全局样式 & 设计系统
└── components/
    ├── AuthScreen.jsx   # 登录/注册界面
    ├── Sidebar.jsx      # 侧边栏导航
    ├── PasswordPage.jsx # 密码库页面
    ├── TodoPage.jsx     # 待办事项页面
    ├── SyncPage.jsx     # 同步状态页面
    ├── AdminPage.jsx    # 管理员页面
    └── ui/              # 基础 UI 组件
        ├── Panel.jsx
        ├── Toast.jsx
        ├── Dialog.jsx
        ├── Pager.jsx
        └── BulkImportModal.jsx
```

## 数据流

1. 用户操作 React UI → 调用 `src/api.js` 封装方法
2. `api.js` 发送 HTTP 请求到 `localhost:8000`
3. FastAPI 处理并返回 JSON 数据
4. React 更新状态，UI 重新渲染
