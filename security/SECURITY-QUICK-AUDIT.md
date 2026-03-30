# SECURITY QUICK AUDIT（快速安全边界审计）

审计范围：`backend/app`、`backend/scripts/init_db.py`、`.env/.env.example`  
重点项：管理员接口隔离、敏感明文返回、登录鉴权/token、忘记密码流程

---

## 一、发现的问题（按严重级别）

## 🔴 Critical

### 1) JWT 密钥使用默认弱值 `change-me`，存在伪造 token 风险
- 位置：`backend/app/config.py:7`、`backend/.env:3`、`backend/.env.example:3`
- 现状：`jwt_secret` 默认值为 `change-me`，当前环境文件也为该值。
- 风险：一旦攻击者获知该默认值，可离线伪造任意用户/管理员 token，直接绕过鉴权边界（含 `/api/admin/*`）。

### 2) 默认管理员口令在配置中明文且为弱默认值
- 位置：`backend/app/config.py:10-11`、`backend/.env:6-7`、`backend/scripts/init_db.py:22-23`
- 现状：`ADMIN_EMAIL/ADMIN_PASSWORD` 为固定默认值，并在初始化脚本输出到控制台。
- 风险：部署未改密时可被直接撞库/猜解接管管理员账号；控制台日志也会泄露凭据。

---

## 🟠 High

### 3) 忘记密码 token 与重置邮件内容写入本地日志明文
- 位置：`backend/app/main.py:65-67`
- 现状：`/api/auth/password-reset/request` 将 `token`、邮箱、过期时间写入 `mail.log` 明文。
- 风险：读取日志即可直接接管账号完成重置。

### 4) 忘记密码 token 仅“读后再标记已用”，存在并发重用窗口
- 位置：`backend/app/main.py:75-79`、`backend/app/crud.py:63-70`
- 现状：`consume_reset_token` 只查询校验；`used_at` 在后续步骤才写入，非原子操作。
- 风险：高并发下同一 token 可能被重复提交成功（典型 TOCTOU）。

---

## 🟡 Medium

### 5) 密码库 `secret` 以明文返回（列表、同步）
- 位置：`backend/app/main.py:89-104,129-136,274-289`；`backend/app/schemas.py:44,65`
- 现状：`PasswordEntryOut` 包含 `secret`，`/api/passwords` 与 `/api/sync/pull` 会直接返回。
- 风险：一旦 token 泄露或接口被中间人/日志采集，用户敏感凭据会批量暴露。
- 说明：作为密码管理器业务上可能“需要展示”，但发布前至少应明确传输与存储防护（见最低门槛）。

### 6) 忘记密码 token 存库为明文（非哈希）
- 位置：`backend/app/models.py:82`、`backend/app/crud.py:57-60`
- 现状：`reset_tokens.token` 直接保存原文。
- 风险：数据库只读泄露即可直接利用 token 重置密码。

---

## 二、重点检查结论（对应任务 1~4）

### 1) 管理员接口权限隔离（普通用户不可访问 /api/admin/*）
- 结论：**基本具备隔离**（`/api/admin/users`、`/api/admin/config`、`PUT /api/admin/config` 使用 `require_admin`）。
- 证据：`backend/app/main.py:367-378` + `backend/app/deps.py:25-28`。
- 风险补充：若 JWT 密钥保持默认值（Critical #1），隔离可被伪造 token 绕过。

### 2) 是否返回敏感明文（密码字段、secret 字段）
- 结论：**存在敏感明文返回**（`secret` 明文随业务接口返回）。
- 证据：`backend/app/main.py:93`、`129-136`、`274-289`；`backend/app/schemas.py:44,65`。

### 3) 登录鉴权与 token 使用基本正确性
- 正向点：
  - 口令使用 bcrypt 哈希校验（`security.py`）。
  - token 含 `exp` 并校验签名（`create_access_token/decode_token`）。
  - 管理员权限最终以数据库 `user.is_admin` 判定（而非仅信任 token claim）。
- 主要问题：
  - 默认 JWT 密钥弱值（Critical）。
  - token 生命周期默认 7 天（`access_token_expire_minutes=10080`），偏长。

### 4) 忘记密码流程（token重用、过期校验）
- 过期校验：**有**（`expires_at >= now`）。
- 一次性校验：**有但不原子**（存在并发重用窗口）。
- 其他明显问题：token 明文落日志 + 明文存库。

---

## 三、可立即修复项（建议按顺序）

1. **强制替换 JWT_SECRET**（生产环境启动前校验，若为 `change-me` 则拒绝启动）。
2. **移除默认管理员弱口令**：
   - 不在 `.env.example` 提供可用默认密码；
   - 首次启动强制设置管理员密码；
   - 删除 `init_db.py` 中打印管理员密码。
3. **停止记录重置 token 明文到日志**（记录 request_id/trace_id 即可）。
4. **重置 token 改为哈希存储**（如 SHA-256(token)），校验时比对哈希。
5. **将 token 消费改为原子更新**（单 SQL：`WHERE token_hash=? AND used_at IS NULL AND expires_at>=now` 更新 `used_at=now`，按影响行数判定成功）。
6. **缩短 access token 过期时间**（建议 15~60 分钟）并增加 refresh token 机制。
7. 对 `secret` 返回增加最小暴露策略：
   - 列表接口默认脱敏；
   - 明文查看走单独接口并审计；
   - 全程 HTTPS + 禁止敏感日志。

---

## 四、发布前最低安全门槛（必须项）

以下未满足，不建议发布：

- [ ] 生产 `JWT_SECRET` 为高强度随机值，且非默认值。  
- [ ] 无默认管理员弱口令；初始化流程不输出明文密码。  
- [ ] 忘记密码 token 不落盘明文、不存库明文。  
- [ ] 忘记密码 token 使用必须是**原子一次性**（不可并发重用）。  
- [ ] 所有 `/api/admin/*`（除登录）必须经服务端 `require_admin` 校验（当前已满足，需回归测试保持）。  
- [ ] 对 `secret` 的接口返回策略和日志策略明确并落地（避免批量明文泄露）。

---

## 结论

当前项目在“管理员接口代码层面隔离”上是成立的，但被 **默认密钥/默认管理员口令** 这类配置级高危问题显著削弱；同时忘记密码流程存在明文泄露与并发重用窗口。建议先完成“最低安全门槛”后再进入发布阶段。