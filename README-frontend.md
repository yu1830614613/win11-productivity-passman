# Win11 Productivity Passman - Frontend MVP

Windows 11 桌面端 MVP 前端，采用 **Electron + React + Vite**，速度优先，支持本地 Mock 与后端 API 切换。

## 已实现页面
- 登录 / 注册 / 忘记密码
- 密码管理：列表、搜索、分类标签、新增 / 编辑 / 删除、一键复制、强密码生成
- 笔记管理：标题 + 正文，正文可直接当 Markdown 输入
- 目标待办：新增、截止日期、提醒字段、勾选完成
- 同步状态区：上次同步时间、手动同步按钮
- 管理员最小后台：用户列表、系统配置

## 数据与后端切换
- 默认使用 **本地 Mock**，能直接演示完整关键链路
- 如果后端接口完成，可按 `src/api.js` 中的 `apiBaseUrl` 对接
- 当前请求路径预留：
  - `POST /api/auth/login`
  - `POST /api/auth/register`
  - `POST /api/auth/forgot`
  - `GET /api/auth/current`
  - `POST /api/auth/logout`
  - 以及密码 / 笔记 / 待办 / 同步 / 管理端相关接口

## 演示账号
- 管理员：`admin@demo.cn` / `Admin123!`
- 普通用户：`zhangsan@demo.cn` / `Pass123!`

## 启动命令
先安装依赖：
```bash
npm install
```

推荐开发模式启动（固定前端 5175，自动带起 Electron）：
```bash
npm run dev
```

仅启动前端：
```bash
npm run dev:web
```

仅启动 Electron（前端已在 5175 启动时）：
```bash
DEV_SERVER_URL=http://127.0.0.1:5175 npm run dev:electron
```

仅构建前端：
```bash
npm run build
```

Electron 启动（需先有构建产物）：
```bash
npm run electron
```

> API 基地址默认统一为 `http://127.0.0.1:8001/api`。
> 若本机 5173/5174 被其他 Vite 项目占用，请使用本项目固定端口 5175，不要跟随自动漂移。

## 关键演示链路
1. 打开应用
2. 用演示账号登录
3. 进入密码管理新增/编辑/复制/删除
4. 切换到笔记与待办完成 CRUD
5. 点击同步状态区的手动同步
6. 管理员账号进入后台，查看用户列表与系统配置

## 说明
- 管理员页面仅展示脱敏后的用户基础信息，不展示用户明文内容。
- 本地 Mock 已保留，后端未完成也可完整演示。
- 目标是保证 12:00 前可演示关键链路，因此 UI 以稳定可用为优先。
