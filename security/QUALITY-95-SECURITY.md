# 质量冲刺安全门槛复验（目标 95+）

- 复验时间：2026-03-21
- 复验范围：`backend/app/*`、`backend/.env*`、`backend/mail.log`、关键 API 行为抽测
- 评分方法：4 个 must-have 各 25 分，总分 100

---

## 结论总览

- **总分：62 / 100**
- **是否达标（95+）：❌ 未达标**
- **门槛判定：❌ 不通过**（存在 must-have 关键项不满足）

| Must-have 项 | 分数 | 结果 |
|---|---:|---|
| 1) admin 权限隔离不可绕过 | 24/25 | ✅ 基本通过 |
| 2) 敏感字段不明文外泄（默认不返回 secret） | 2/25 | ❌ 不通过 |
| 3) reset token 不明文存储/日志，且不可重用 | 12/25 | ❌ 部分通过（不可重用通过；明文存储不通过） |
| 4) JWT/默认口令风险关闭 | 24/25 | ✅ 通过 |

---

## 1) admin 权限隔离不可绕过（24/25）

### 代码证据
- `backend/app/deps.py:25-27`：`require_admin()` 强制 `user.is_admin`，否则 403。
- `backend/app/main.py:374-385`：`/api/admin/users`、`/api/admin/config`、`PUT /api/admin/config` 均依赖 `Depends(require_admin)`。

### 行为复验
- 使用普通用户 token 调用：
  - `GET /api/admin/users` → **403**
  - `GET /api/admin/config` → **403**

### 说明
- 访问控制链路完整，普通用户无法直通 admin 接口。
- 扣 1 分：仍依赖 JWT secret 的保密强度作为最终边界条件。

---

## 2) 敏感字段不明文外泄（默认不返回 secret）（2/25）

### 代码证据（失败点）
- `backend/app/main.py:95-104`：`_password_out()` 将 `secret=item.secret` 直接写入响应。
- `backend/app/main.py:137`：`GET /api/passwords` 使用 `PasswordEntryOut` 返回列表，默认携带 `secret`。
- `backend/app/schemas.py`：`PasswordEntryOut` 继承 `PasswordEntryBase`，包含 `secret` 字段。

### 判定
- 与“**至少默认不返回 secret**”要求冲突。
- 当前是默认明文返回，属于高优先级不合规。

---

## 3) reset token 不明文存储/日志，且不可重用（12/25）

### 已通过部分
- **日志脱敏**：
  - `backend/app/main.py:61-64` 定义 `_mask_token()`。
  - `backend/app/main.py:74` 写日志时使用 `token={_mask_token(rt.token)}`，不再全量明文。
- **不可重用**：
  - `backend/app/crud.py:65` 校验 `not rt.used_at`。
  - `backend/app/crud.py:69` 使用后 `used_at = now_utc()`。
  - 抽测结果：同一 token 第一次 confirm 200，第二次 confirm 400（不可重放）。

### 未通过部分（关键失败）
- **明文存储**：
  - `backend/app/models.py:67`：`ResetToken.token` 为明文字段。
  - `backend/app/crud.py:56`：创建时直接存原 token。
  - `backend/app/crud.py:64`：消费时按明文 token 精确查询。

### 判定
- “日志不明文”已改进；但“存储不明文”未满足，故该 must-have 不通过。

---

## 4) JWT/默认口令风险关闭（24/25）

### 代码/配置证据
- `backend/app/config.py:11`：`jwt_secret` 使用 `secrets.token_urlsafe(48)` 动态默认值（非固定 `change-me`）。
- `backend/app/config.py:15`：`admin_password` 使用 `secrets.token_urlsafe(24)` 动态默认值（非固定弱口令）。
- `backend/.env.example`：
  - `JWT_SECRET=__GENERATE_A_STRONG_SECRET__`
  - `ADMIN_PASSWORD=__INJECT_ON_INITIALIZATION__`
  明确要求注入强值。
- 实际 `backend/.env` 中已非默认演示值（为高熵随机串）。

### 判定
- 相比默认口令/固定密钥风险，已明显收敛。
- 扣 1 分：仍需确保 `.env` 不被纳入分发或泄漏链路（运维侧控制项）。

---

## 达标建议（针对 95+）

1. **立即修复敏感字段默认外泄**（阻断项）
   - 默认查询接口（如 `GET /api/passwords`、`/api/sync/pull`）返回结构中去除 `secret`。
   - 如确需查看 secret，改为单独受控接口（最小化暴露、审计可追踪）。

2. **reset token 改为“仅哈希存储”**（阻断项）
   - 生成 token 明文仅一次性返回给邮件通道；数据库只存 hash（如 SHA-256/HMAC）。
   - `consume_reset_token` 改为对输入 token 先 hash 再匹配。
   - 保留 `used_at` 单次消费机制。

3. **回归用例补齐（强烈建议）**
   - 增加自动化断言：默认接口响应不含 `secret`。
   - 增加自动化断言：`reset_tokens` 表中不出现明文 token。

---

## 最终判定

- 当前版本虽在 admin 隔离、JWT/默认口令方面改进明显，但 **must-have #2 与 #3 仍未满足**。
- 因此本轮“质量冲刺-安全门槛（95+）”结论为：**❌ 未达标**。
