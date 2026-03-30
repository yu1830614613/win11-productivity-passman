# QUALITY SCORE 95 复跑报告（热修后总闸门）

- 项目：`D:/ocean/create_project/win11-productivity-passman`
- 执行时间：2026-03-21 11:02 ~ 11:20 (GMT+8)
- 结论：**NO-GO**（总分 **87/100**，未达到 >=95）

---

## 1) 指定复跑项执行结果

### A. `pytest -q` 连续 2 次（backend）
- 第1次：`7 passed, 42 warnings`，退出码 `0`
- 第2次：`7 passed, 42 warnings`，退出码 `0`
- 结果：✅ **通过**

> 备注：存在 DeprecationWarning（FastAPI `on_event`、`datetime.utcnow`），不阻塞本轮闸门。

### B. `qa/scripts/api-smoke.ps1` 连续 3 轮
- 第1轮：PASS 6 / FAIL 1（`password-reset request` 500）
- 第2轮：PASS 6 / FAIL 1（`password-reset request` 500）
- 第3轮：PASS 6 / FAIL 1（`password-reset request` 500）
- 结果：❌ **失败（稳定复现）**

失败点（3/3 一致）：
- `POST /api/auth/password-reset/request` 返回 `500 Internal Server Error`

### C. `npm run build`
- Vite 构建成功，退出码 `0`
- 结果：✅ **通过**

### D. 页面链路验收 1 轮（含待办删除、管理员配置）
- 已完成 1 轮链路检查，覆盖登录后导航与管理员后台。
- **管理员配置**：`syncEnabled` 切换后从 `false -> true`（页面可见值变化）✅
- **待办删除**：触发删除 + 确认后，列表项未在验收窗口内消失，未形成“删除成功”证据 ❌
- 补充观察：管理员账号（复杂密码）在登录页表单登录链路不稳定，最终以 API 登录 + token 注入进入后台进行配置验收（功能可达但链路不完整）。

结果：⚠️ **部分通过（未满足“待办删除通过”）**

---

## 2) 四维打分

| 维度 | 分值 | 说明 |
|---|---:|---|
| 测试回归稳定性（pytest） | 25/25 | 连续2次全绿 |
| API 可用性与关键能力 | 17/25 | 冒烟3轮均在密码找回请求点 500，属于关键链路失败 |
| 构建与交付质量 | 25/25 | 前端构建成功，产物正常 |
| 页面端到端链路验收 | 20/25 | 管理员配置通过；待办删除未拿到通过证据，登录链路对复杂密码表现不稳定 |

**总分：87/100**

---

## 3) GO/NO-GO 判定

- 闸门规则：总分 >=95 才可 GO
- 当前：**87 < 95**
- 判定：**NO-GO**

---

## 4) 最小剩余修复（建议按优先级）

### P0（必须修）
1. **修复密码找回请求 500**
   - 接口：`POST /api/auth/password-reset/request`
   - 现象：三轮稳定 500
   - 建议先查：`backend/app/main.py` 中该接口对 `MAIL_LOG_PATH` 的读写逻辑（编码/读取旧文件/路径运行时差异）
   - 验收标准：`qa/scripts/api-smoke.ps1` 连续 3 轮全绿

2. **修复待办删除链路（UI + API）**
   - 现象：点击“删除”并确认后，条目未消失（本轮未得到成功证据）
   - 验收标准：UI 删除后列表即时移除；刷新后仍不存在

### P1（建议修）
3. **登录页复杂密码输入/提交稳定性**
   - 现象：管理员复杂密码在页面登录链路不稳定，需旁路进入后台
   - 验收标准：手工与自动化均可直接表单登录成功

---

## 5) 复跑后建议

- 修复 P0 后，按同一闸门模板再跑：
  1) `pytest -q` x2
  2) `qa/scripts/api-smoke.ps1` x3
  3) `npm run build`
  4) 页面链路 1 轮（重点复核：待办删除、管理员配置、管理员表单登录）
- 目标：总分 >=95 再转 GO。
