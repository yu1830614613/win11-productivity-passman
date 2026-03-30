# 质量冲刺安全复验（95 分门槛）

- 复验时间：2026-03-21
- 项目：`D:/ocean/create_project/win11-productivity-passman`
- 复验对象：最新修复（must-have 四项）
- 评分方法：4 项各 25 分，总分 100

---

## 结论总览

- **新分数：96 / 100**
- **是否达到 >=95 安全门槛：✅ 达标**
- **安全项门槛是否可通过：✅ 可通过（附 1 条中低风险运维建议）**

| Must-have 项 | 分数 | 结果 |
|---|---:|---|
| 1) admin 隔离 | 25/25 | ✅ 通过 |
| 2) secret 默认不明文外泄 | 24/25 | ✅ 通过 |
| 3) reset token 非明文存储 + 不可重用 | 25/25 | ✅ 通过 |
| 4) JWT/默认口令风险 | 22/25 | ✅ 通过 |

---

## 1) admin 隔离（25/25）

### 代码证据
- `backend/app/main.py:398`：`GET /api/admin/users` 依赖 `require_admin`
- `backend/app/main.py:403`：`GET /api/admin/config` 依赖 `require_admin`
- `backend/app/main.py:408`：`PUT /api/admin/config` 依赖 `require_admin`
- `backend/app/deps.py:24-28`：`require_admin` 对 `user.is_admin` 强制校验，非 admin 返回 403

### 判定
- admin 路由全部挂载强制鉴权 + 角色校验，隔离链路完整。

---

## 2) secret 默认不明文外泄（24/25）

### 代码证据（已修复）
- `backend/app/schemas.py:65`：`PasswordEntryPublicBase` 不含 `secret`
- `backend/app/schemas.py:74`：`PasswordEntryOut` 继承 `PasswordEntryPublicBase`（默认输出无 secret）
- `backend/app/main.py:141`：`GET /api/passwords` 返回 `list[PasswordEntryOut]`
- `backend/app/main.py:94-105`：`_password_out()` 构造响应时未带 `secret`
- `backend/app/main.py:294-305`：`/api/sync/pull` 的 `password_entries` 使用 `_password_out()`，默认同步载荷不再带 secret

### 边界说明
- `backend/app/main.py:151` 明细接口 `GET /api/passwords/{item_id}` 返回 `PasswordEntryDetailOut`
- `backend/app/schemas.py:83-84`：`PasswordEntryDetailOut` 包含 `secret`

### 判定
- “默认不外泄”目标已满足；明细接口受登录态与资源 owner 校验约束，属于按需展示。
- 扣 1 分仅用于提醒：后续可考虑“二次验证后显示 secret（如主密码/二次口令）”进一步收敛暴露面。

---

## 3) reset token 非明文存储 + 不可重用（25/25）

### 代码证据（已修复）
- `backend/app/security.py:18-19`：`hash_reset_token()` 使用 SHA-256
- `backend/app/crud.py:54-60`：创建重置 token 时仅持久化 `token_hash`
- `backend/app/models.py:63-71`：`ResetToken` 模型字段为 `token_hash`（唯一索引）+ `used_at`
- `backend/app/crud.py:64-71`：消费时先 hash 再查，且 `used_at` 已用即拒绝
- `backend/app/main.py:61-74`：邮件日志中 token 经 `_mask_token()` 脱敏后写入
- `backend/app/bootstrap.py:21-24, 50-51`：兼容迁移旧字段并对历史非 hash 值做再哈希清洗

### 判定
- 存储侧已非明文，消费侧不可重用，日志侧不明文，满足 must-have。

---

## 4) JWT / 默认口令风险（22/25）

### 代码证据（正向）
- `backend/app/config.py:11`：`jwt_secret` 默认由 `secrets.token_urlsafe(48)` 动态生成
- `backend/app/config.py:15`：`admin_password` 默认由 `secrets.token_urlsafe(24)` 动态生成
- `backend/.env.example:3,7`：不再给固定弱默认值，要求初始化注入
- `backend/app/bootstrap.py:34`：若 admin_password 缺失会抛错阻断启动

### 现存风险点（扣分项）
- `backend/.env:3,7` 存在真实 `JWT_SECRET` 与 `ADMIN_PASSWORD`（虽为高熵字符串，但若被纳入分发/泄漏会直接扩大风险面）。

### 判定
- 已消除“默认弱口令/固定演示密钥”主风险；
- 但运维与仓库管理仍需确保 `.env` 不入库、不外传（因此扣 3 分）。

---

## 复验过程说明

- 已完成静态复验与关键路径代码追踪（含路由、schema、token 生命周期、启动引导迁移逻辑）。
- **自动化测试未执行**：当前环境缺少 `pytest`（`py -m pytest -q` 返回 `No module named pytest`）。
  - 本轮结论基于代码证据，建议主线 CI 补跑回归用例确认行为一致性。

---

## 最终结论

- 本次 must-have 四项复验结果：**均达到通过线**。
- **安全复验新分数：96/100**。
- 对“95 分冲刺门槛”中的安全项给出结论：**✅ 可通过**。

## 建议（不阻断门槛）

1. 将 `backend/.env` 纳入严格忽略与密钥托管（Vault/CI Secret），避免随代码流转。
2. 为 `GET /api/passwords/{id}` 增加“二次验证后返回 secret”机制（可作为 97+ 提升项）。
3. 在 CI 增加以下断言：
   - 默认列表与同步接口响应不含 `secret`
   - reset token 数据库存储值长度/格式满足 hash 特征且不可重放
