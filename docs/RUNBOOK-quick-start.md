# Win11 Productivity Passman 快速启动与验证清单

> 目标：尽量避免 5173/5174 冲突，统一按 **前端 5175 / 后端 8001** 启动，提升演示成功率。

## 0. 默认地址约定
- 前端（Vite）：`http://127.0.0.1:5175`
- Electron 开发态：读取 `DEV_SERVER_URL`，默认指向 `http://127.0.0.1:5175`
- 后端（FastAPI）：`http://127.0.0.1:8001`
- API 基地址：`http://127.0.0.1:8001/api`

当前代码已做一致性处理：
- `index.html` -> `window.__APP_CONFIG__.apiBaseUrl = http://127.0.0.1:8001/api`
- `src/api.js` 默认值 -> `http://127.0.0.1:8001/api`

---

## 1. 启动后端
在项目根目录执行：

```powershell
cd D:\ocean\create_project\win11-productivity-passman\backend
if (!(Test-Path .venv)) { python -m venv .venv }
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

验证：

```powershell
Invoke-WebRequest http://127.0.0.1:8001/api/health | Select-Object StatusCode
```

期望：`200`

---

## 2. 启动前端（固定 5175，避免撞 5173/5174）
在新终端执行：

```powershell
cd D:\ocean\create_project\win11-productivity-passman
npm install
$env:VITE_API_BASE_URL='http://127.0.0.1:8001/api'
npm run dev:web
```

验证：
- 打开 `http://127.0.0.1:5175`
- 页面可正常加载

> 说明：项目已把 Vite 默认端口固定为 `5175`，并开启 `strictPort`，避免误连到别的 Vite 项目。

---

## 3. 启动 Electron
### 方式 A：推荐，一键同时起前端 + Electron

```powershell
cd D:\ocean\create_project\win11-productivity-passman
npm run dev
```

### 方式 B：前端已启动时，单独起 Electron

```powershell
cd D:\ocean\create_project\win11-productivity-passman
$env:DEV_SERVER_URL='http://127.0.0.1:5175'
npm run dev:electron
```

> 说明：`electron/main.js` 已支持读取 `DEV_SERVER_URL`。如果之后前端端口调整，只需要改这个环境变量。

---

## 4. 登录账号
优先使用后端默认管理员（来自 `backend/.env.example`）：
- 邮箱：`admin@example.com`
- 密码：`Admin123456!`

如果页面里已有历史提示账号，以后端 `.env` 中管理员账号为准。

---

## 5. 附件功能验证步骤（演示重点）
登录后按下面步骤验证：

1. 进入笔记/Note 页面
2. 新建一条笔记，例如：`附件验证-演示`
3. 在笔记详情中上传一个小图片（png/jpg）
4. 期望结果：
   - 上传成功
   - 附件列表中出现该文件
   - 页面能正常预览或展示附件入口
5. 删除该附件
6. 期望结果：
   - 附件从列表消失
   - 后端接口返回成功

可选接口级验证：

```powershell
Invoke-WebRequest http://127.0.0.1:8001/api/health | Select-Object StatusCode
```

如需更细验证，可在浏览器/Electron DevTools 的 Network 面板确认：
- `POST /api/notes/{id}/attachments` -> 200
- `GET /api/notes/{id}/attachments` -> 200
- `DELETE /api/notes/{id}/attachments/{attachmentId}` -> 200

---

## 6. 常见冲突与处理
### 5173 / 5174 被占用
这台机器上常有其他 Vite 项目占用 `5173/5174`。本项目不要跟随自动漂移，统一固定：
- 前端：`5175`
- Electron：`DEV_SERVER_URL=http://127.0.0.1:5175`

### 登录报 `Route not found` / `Failed to fetch`
优先检查：
1. 页面实际 `window.__APP_CONFIG__.apiBaseUrl` 是否为 `http://127.0.0.1:8001/api`
2. 前端是不是打开了本项目的 `5175`，而不是别的项目
3. 后端 `http://127.0.0.1:8001/api/health` 是否返回 200

### 端口被占用
如果 8001 已占用，可先查占用再释放，避免临时改端口造成联调错配。

---

## 7. 推荐的一键启动命令
### 推荐方案（两个终端，最稳）
终端 1：
```powershell
cd D:\ocean\create_project\win11-productivity-passman\backend; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

终端 2：
```powershell
cd D:\ocean\create_project\win11-productivity-passman; npm run dev
```

### 前端单开 + Electron 单开
```powershell
cd D:\ocean\create_project\win11-productivity-passman; $env:VITE_API_BASE_URL='http://127.0.0.1:8001/api'; npm run dev:web
```

```powershell
cd D:\ocean\create_project\win11-productivity-passman; $env:DEV_SERVER_URL='http://127.0.0.1:5175'; npm run dev:electron
```
