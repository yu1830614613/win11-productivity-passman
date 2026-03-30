# PHASE2 QA GATE（功能 / 稳定性 / 异常处理 / 回归）

- 项目：`D:/ocean/create_project/win11-productivity-passman`
- 阶段：二期质量闸门
- 执行时间：2026-03-22（GMT+8）
- 执行人：QA Subagent
- 结论口径：以本次**真实执行结果**为主，结合已有二期文档证据

---

## 1. 执行范围

本次质量闸门覆盖 4 个维度：
1. **功能**：核心业务链路是否可用（认证、CRUD、同步、管理员能力）
2. **稳定性**：重复执行是否稳定（连续多轮）
3. **异常处理**：错误场景是否可控（状态码、失败兜底、关键异常）
4. **回归**：关键自动化门禁是否全部通过

---

## 2. 实测记录（真实执行）

### 2.1 后端回归（pytest 连续 2 次）
执行：
- `backend/.venv/Scripts/python.exe -m pytest -q` ×2

结果：
- Round 1：`10 passed, 61 warnings`
- Round 2：`10 passed, 61 warnings`
- 结论：✅ 通过（2/2 稳定）

---

### 2.2 API 冒烟（连续 3 轮）
执行：
- `powershell -ExecutionPolicy Bypass -File qa/scripts/api-smoke.ps1 -BaseUrl http://127.0.0.1:8000` ×3

结果：
- Round 1：PASS 7 / FAIL 0
- Round 2：PASS 7 / FAIL 0
- Round 3：PASS 7 / FAIL 0
- 结论：✅ 通过（3/3 稳定）

覆盖点：
- `/health`
- `/api/auth/register`
- `/api/auth/login`
- `/api/auth/password-reset/request`
- 密码条目 create / update / delete

---

### 2.3 前端构建门禁
执行：
- `npm run build`

结果：
- Vite 构建成功（`✓ built in 434ms`）
- 结论：✅ 通过

---

### 2.4 定向闸门验证（功能 + 异常）
在干净端口环境下（清理 8000 占用后）完成一轮定向检查：

- 普通用户注册 → 登录 token 获取 ✅
- Todo 新增/删除后立即查询，不再出现残留 ✅
- Note 新增/删除后一致性 ✅
- Password 新增/删除后一致性 ✅
- 错误密码登录返回 401（异常路径正确）✅
- 管理员登录 ✅
- 管理员读取配置 `/api/admin/config` ✅
- 管理员读取用户列表 `/api/admin/users` ✅
- 管理员禁用用户后，用户登录立即失效（401）✅
- 密码找回请求稳定返回 `{ok: true}` ✅

结论：✅ 通过

> 说明：执行中曾出现本机 8000 端口冲突导致的假失败（非业务缺陷）；清理冲突后复测通过。

---

## 3. 量化评分（100分制）

| 维度 | 权重 | 得分 | 评分依据 |
|---|---:|---:|---|
| 功能 | 35 | 34 | 认证、密码/笔记/待办 CRUD、同步、管理员核心能力可用；关键链路已打通 |
| 稳定性 | 30 | 28 | pytest 2/2 通过、smoke 3/3 通过；仍有较多 warnings（技术债） |
| 异常处理 | 20 | 18 | 错误登录、禁用用户登录、密码找回请求等异常路径行为正确；UI 异常文案一致性仍建议补强 |
| 回归 | 15 | 15 | 自动化门禁（pytest/smoke/build）全部通过 |

**总分：95 / 100**

---

## 4. Go / No-Go 结论

## **GO**

判定依据：
- 核心门禁项全绿：`pytest x2`、`api-smoke x3`、`build`
- 功能、稳定性、异常处理、回归四维评分达到放行线（95）
- 本轮未发现阻断发布的 P0 缺陷

---

## 5. 发布后风险与建议（非阻断）

### R1（P1）：Deprecation warnings 积压
- 现象：FastAPI `on_event`、`datetime.utcnow` 等 warning 持续存在
- 建议：纳入 Phase2.x 技术债清理，避免后续升级风险

### R2（P1）：文档与脚本说明存在漂移
- 现象：`qa/scripts/README.md` 中部分默认接口约定与现脚本/后端实现不完全一致
- 建议：同步更新 QA 文档，确保新同学可“一把过”复跑

### R3（P2）：端口占用导致的环境噪音
- 现象：本轮出现本机 8000 端口冲突造成误报
- 建议：在回归脚本前置端口探测与清理提示

---

## 6. 归档建议

建议将本文件作为二期质量闸门基线，并在后续每轮回归按同模板追加：
- 版本/提交号
- 四维评分变化
- Go/No-Go 历史轨迹
