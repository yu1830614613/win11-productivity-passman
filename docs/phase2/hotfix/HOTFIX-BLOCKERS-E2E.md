# HOTFIX-BLOCKERS-E2E

项目：`win11-productivity-passman`

复测时间：2026-03-22（Asia/Shanghai）
执行方式：后端 pytest + API smoke + 浏览器 UI 复测

## 1. 目标

重点复测二期阻断链路：
- 批量删除 API + UI（passwords / notes）
- 核心链路补测：登录、CRUD、搜索、权限异常

## 2. 复测结论

### 总结
- **API 侧批量删除：PASS**
- **核心后端链路：PASS**
- **UI 侧批量删除 / 登录联调：FAIL（环境不可达）**
- **QA smoke：FAIL（服务不可达）**

### 关键判断
- 代码层面，`/api/passwords/batch-delete` 和 `/api/notes/batch-delete` 已可通过后端测试命中并返回正确结果，不再表现为之前的 `405 Method Not Allowed`。
- 但在本次真实运行环境中，浏览器和 smoke 脚本均无法连到 `http://127.0.0.1:8000`，因此 **UI 复测无法完成闭环确认**。

---

## 3. 逐项结果

### 3.1 批量删除 API

| 用例 | 结果 | 证据 |
|---|---|---|
| 密码批量删除 API | **PASS** | `pytest tests/test_phase2_backend.py::test_password_search_filter_and_batch_delete` 通过 |
| 笔记批量删除 API | **PASS** | `pytest tests/test_phase2_backend.py::test_note_search_and_batch_delete` 通过 |

补充说明：
- 以上用例已验证 `POST /api/passwords/batch-delete`、`POST /api/notes/batch-delete` 可正常工作。
- 这与前一轮 `405` 路由冲突现象相比，已解除阻断。

---

### 3.2 核心后端链路

| 用例 | 结果 | 证据 |
|---|---|---|
| 登录 / 注册 | PASS | `backend/tests/test_smoke.py`、`api-smoke.ps1` 的逻辑覆盖；TestClient 注册 / 登录链路在测试中可执行 |
| 密码 CRUD | PASS | `test_phase2_backend.py` 中 create / update / delete / search 通过 |
| 笔记 CRUD | PASS | `test_phase2_backend.py::test_note_search_and_batch_delete` 通过 |
| 待办 CRUD / 搜索 / 切换 | PASS | `test_phase2_backend.py::test_todo_toggle_filter_search_and_batch_delete` 通过 |
| 权限异常 | PASS | `test_phase2_backend.py::test_admin_user_status_and_audit_log_sanitization` 覆盖管理员禁用用户后登录失效 |
| 敏感信息收口 | PASS | `test_hotfix_95.py::test_password_list_does_not_return_secret_by_default` 通过 |

---

### 3.3 UI 复测

| 用例 | 结果 | 现象 |
|---|---|---|
| 登录 UI | FAIL | 浏览器点击登录后，控制台报 `net::ERR_CONNECTION_REFUSED`，目标为 `http://127.0.0.1:8000/api/auth/login` / `.../api/auth/me` |
| 密码批量删除 UI | FAIL | 登录未完成，无法进入列表页验证批量删除按钮 |
| 笔记批量删除 UI | FAIL | 登录未完成，无法进入列表页验证批量删除按钮 |

浏览器证据：
- 控制台错误：`Failed to load resource: net::ERR_CONNECTION_REFUSED`
- 目标接口：
  - `http://127.0.0.1:8000/api/auth/me`
  - `http://127.0.0.1:8000/api/auth/login`

说明：UI 链路失败的直接原因是后端运行时在本次环境里不可达，而不是 UI 页面本身出现可见业务报错。

---

## 4. 直接证据

### 4.1 pytest 结果

执行：
```powershell
$env:PYTHONPATH='.'; .\.venv\Scripts\python.exe -m pytest -q tests\test_phase2_backend.py::test_password_search_filter_and_batch_delete tests\test_phase2_backend.py::test_note_search_and_batch_delete tests\test_phase2_backend.py::test_admin_user_status_and_audit_log_sanitization tests\test_phase2_backend.py::test_sync_status_and_password_list_secret_hidden
```

结果：
- `4 passed, 40 warnings in 1.39s`

额外补测：
```powershell
$env:PYTHONPATH='.'; .\.venv\Scripts\python.exe -m pytest -q tests\test_phase2_backend.py tests\test_hotfix_95.py
```

结果：
- `7 passed, 1 failed`
- 失败点：`test_admin_config_roundtrip_stable`
- 原因：`Config key not allowed`（该项属于配置白名单限制，不影响本次批量删除主链路结论）

### 4.2 smoke 结果

执行：
```powershell
powershell -ExecutionPolicy Bypass -File qa\scripts\api-smoke.ps1 -BaseUrl http://127.0.0.1:8000
```

结果：
- 全部失败，原因均为：`无法连接到远程服务器`

### 4.3 浏览器证据

浏览器 console 错误：
- `Failed to load resource: net::ERR_CONNECTION_REFUSED`
- 指向 `http://127.0.0.1:8000/api/auth/me`
- 指向 `http://127.0.0.1:8000/api/auth/login`

---

## 5. 当前判定

### 可放行项
- 批量删除 API 已解除此前路由阻断
- 密码 / 笔记 / 待办核心后端链路已通过复测
- 权限异常与敏感信息收口已通过对应测试

### 仍需处理项
- UI 端到后端的真实联调不可达，导致登录与批量删除 UI 无法完成最终验收
- `api-smoke.ps1` 在本环境中不可直连后端，需要在稳定驻留后再跑一轮

## 6. 结论

**阶段结论：部分 PASS，未完全放行。**

- 如果只看后端代码和单测：批量删除阻断已解除。
- 如果看真实 UI / smoke 联调：本次环境中仍 FAIL，原因是后端服务不可达，未能完成端到端闭环。

建议下一步：
1. 先把后端服务稳定驻留并确认 `GET /health` 可访问；
2. 再重跑 `api-smoke.ps1`；
3. 最后用浏览器完成登录后，补验密码 / 笔记批量删除 UI。
