# Phase 2 数据流梳理

> 范围：密码条目、笔记条目、标签、搜索索引、状态流转、审计日志、导入导出映射
>
> 目的：统一二期的数据来源、状态变化、索引更新与审计落点，避免 UI / API / DB 各自定义。

## 1. 现状基线（基于当前代码）

### 1.1 已存在的数据对象
- `users`
- `password_entries`
- `notes`
- `todos`
- `reset_tokens`
- `system_config`

### 1.2 当前密码 / 笔记数据特征
- 密码条目：`title / username / secret / url / category / tags / notes / created_at / updated_at / deleted_at`
- 笔记条目：`title / content / tags / created_at / updated_at / deleted_at`
- `tags` 当前以 `Text` 存储 JSON 字符串（例如 `[]`），读写通过 `crud.parse_tags()` 与 `crud.tags_to_list()` 转换。
- 删除当前采用软删除：`deleted_at != null`。
- 同步当前是全量 `pull -> push`，并采用 `updated_at` 的最近修改覆盖（LWW）策略。

### 1.3 当前缺口
- 没有独立的标签实体 / 标签索引表
- 没有全文搜索索引表
- 没有审计日志表 / 审计接口
- 没有导出接口
- 导入仅支持密码条目
- 没有条目状态机，只有“存在 / 软删除”与待办的 `is_done`

---

## 2. 二期目标数据流总览

### 2.1 目标原则
1. **条目是主数据，标签和索引是派生数据**
   - 密码 / 笔记仍然是主表。
   - 标签、搜索索引、审计日志不反向成为编辑源。

2. **写主表即触发派生更新**
   - 新增 / 更新 / 删除 / 恢复 / 导入 / 导出 / 同步写入都必须进入统一变更管道。
   - 变更管道负责：
     - 标准化字段
     - 标签归一化
     - 搜索索引更新
     - 审计记录写入
     - 同步元数据更新

3. **搜索索引异步可重建**
   - 正常写入时增量更新。
   - 索引损坏时可全量重建。

4. **审计日志只记录结构化事实，不存用户明文正文为主视图**
   - 可记录字段变更摘要、操作类型、对象类型、对象 ID、操作者、时间戳、来源。
   - 明文敏感字段仅在最小必要范围内做脱敏存储或哈希指纹。

---

## 3. 核心实体与关系

### 3.1 密码条目（Password Entry）
**主表：** `password_entries`

**建议字段流转：**
- `title`：名称
- `username`：账号
- `secret`：密码明文/密文（取决于后续加密方案）
- `url`：网址
- `category`：主分类
- `tags`：标签列表（JSON）
- `notes`：备注
- `deleted_at`：软删除标记
- `updated_at`：最后变更时间，作为同步 LWW 依据

**数据流：**
1. 前端表单提交
2. API 做 schema 校验与标准化
3. 主表 upsert
4. 触发：标签归一化 → 搜索索引写入 → 审计日志落库 → 同步元信息更新
5. 返回 UI 统一 DTO

### 3.2 笔记条目（Note）
**主表：** `notes`

**建议字段流转：**
- `title`
- `content`
- `tags`
- `deleted_at`
- `updated_at`

**数据流：**
1. 新建 / 编辑 / 删除 / 恢复
2. 内容变更写主表
3. 派生更新：标签、搜索索引、审计日志

### 3.3 标签（Tag）
标签是二期的**标准化派生维度**，建议有两层：

#### A. 业务标签值
- 存在于条目 JSON `tags` 中
- 形态：字符串数组
- 用于展示、筛选、导入导出

#### B. 标签聚合索引（可选单独表）
建议新增：
- `tag_index` 或 `tags`
- 字段：`id / user_id / name / normalized_name / item_type / item_id / created_at / updated_at`

**目的：**
- 快速统计标签数量
- 快速按标签筛选条目
- 为搜索建议 / 标签云提供数据

**标准化规则：**
- 去首尾空白
- 全角半角统一（如需要）
- 大小写折叠（英文）
- 去重
- 空标签丢弃

### 3.4 搜索索引（Search Index）
建议新增独立搜索索引表：
- `search_index`
- 字段建议：
  - `id`
  - `user_id`
  - `entity_type`：`password` / `note`
  - `entity_id`
  - `title_tokens`
  - `body_tokens`
  - `tag_tokens`
  - `category_tokens`
  - `full_text`
  - `updated_at`
  - `deleted_at`

**索引来源：**
- 密码：`title + username + url + category + tags + notes`
- 笔记：`title + content + tags`

**索引使用：**
- 列表页搜索
- 标签筛选
- 组合检索
- 导出前检索范围过滤

**重建方式：**
- 全量扫描主表
- 重新生成 `search_index`
- 回填 `updated_at` 和软删标记

### 3.5 状态流转（State Flow）
#### 密码条目状态
- `draft`：表单编辑中，未提交（仅前端状态）
- `active`：已保存、可见
- `deleted`：软删除后不可见，但保留审计与同步记录

#### 笔记条目状态
- `draft`
- `active`
- `deleted`

#### 待办状态（与本任务相关但不扩展为主线）
- `open` ↔ `done`
- `deleted`

**状态迁移原则：**
- 新增：`draft -> active`
- 更新：`active -> active`
- 删除：`active -> deleted`
- 恢复：`deleted -> active`
- 导入：默认进入 `active`
- 同步拉取：以远端状态覆盖本地
- 同步推送：以 `updated_at` + `deleted_at` 作为最终状态判断

### 3.6 审计日志（Audit Log）
建议新增：
- `audit_logs`

**字段建议：**
- `id`
- `user_id`
- `entity_type`
- `entity_id`
- `action`
- `source`：`ui` / `api` / `sync` / `import` / `export` / `system`
- `before_snapshot`（可选，脱敏）
- `after_snapshot`（可选，脱敏）
- `diff_summary`
- `request_id`
- `created_at`

**记录原则：**
- 记录“发生了什么”，不记录“谁看见了什么”
- 敏感字段按脱敏策略记录：
  - 密码字段建议只存指纹或长度，不存明文
  - 内容正文可只存摘要、hash 或变更片段
- 审计日志只追加，不更新

---

## 4. 二期写入链路

### 4.1 新增 / 编辑密码条目
1. 前端提交 `PasswordEntryCreate/Update`
2. API 做字段校验、空值清理、标签标准化
3. 写 `password_entries`
4. 触发标签写入 / 更新
5. 生成或更新 `search_index` 记录
6. 写 `audit_logs`（create / update）
7. 返回统一输出 DTO

### 4.2 删除密码条目
1. API 校验所有权与可见性
2. 主表写 `deleted_at = now`
3. 搜索索引同步标记删除
4. 审计日志写 `delete`
5. 同步数据中保留删除标记，供其他设备收敛

### 4.3 新增 / 编辑笔记
流程同密码条目，但索引字段改为 `title + content + tags`。

### 4.4 导入
1. 解析 CSV / JSON
2. 统一字段名映射
3. 逐行标准化
4. 批处理 upsert
5. 每条成功记录分别写审计日志
6. 每条记录刷新搜索索引和标签聚合
7. 返回行级结果

### 4.5 导出
1. 选择导出范围（全部 / 当前筛选 / 单条 / 按标签）
2. 从主表读取
3. 反向映射到导出格式
4. 输出 CSV / JSON / 兼容第三方密码管理器格式
5. 写审计日志 `export`

### 4.6 同步
1. `sync/pull` 返回主表 + 删除标记 + 必要元数据
2. `sync/push` 收到变更后，走同一写入管道
3. 同步写入也必须触发索引与审计
4. 冲突策略仍建议：最近修改覆盖（LWW），并保留冲突审计

---

## 5. 标签、搜索、导入导出的映射规则

### 5.1 标签映射
**输入来源：**
- 用户手填标签
- 分类字段 `category`
- 导入 CSV/JSON 的 tag 相关字段
- 第三方格式的 folder / group / label

**映射规则：**
- `category` 仍可作为主分类显示
- 同时可派生为标签首项或默认标签
- `tags` 统一为字符串数组
- 导出时可选择：
  - 仅导出 `category`
  - 或导出 `category + tags`

### 5.2 搜索映射
**密码条目搜索建议字段：**
- `title`
- `username`
- `url`
- `category`
- `tags`
- `notes`

**笔记条目搜索建议字段：**
- `title`
- `content`
- `tags`

**搜索结果排序：**
1. 最近修改优先
2. 精确匹配优先
3. 标签命中优先

### 5.3 导入映射
#### 密码导入字段
| 导入字段 | 目标字段 | 说明 |
|---|---|---|
| 名称 / title / name | title | 必填 |
| 账号 / username / account | username | 可空 |
| 密码 / secret / password | secret | 可空但建议必填 |
| 网址 / url / website | url | 可空 |
| 分类 / category | category | 可空 |
| 备注 / notes | notes | 可空 |
| 标签 / tags | tags | 允许数组或分隔字符串 |

#### 笔记导入字段
| 导入字段 | 目标字段 | 说明 |
|---|---|---|
| 标题 / title / name | title | 必填 |
| 正文 / content / body | content | 可空但建议保留 |
| 标签 / tags | tags | 可空 |

### 5.4 导出映射
#### 密码导出字段
| 目标导出字段 | 来源字段 |
|---|---|
| name / title | title |
| username / account | username |
| password / secret | secret |
| website / url | url |
| category | category |
| tags | tags |
| notes | notes |

#### 笔记导出字段
| 目标导出字段 | 来源字段 |
|---|---|
| title | title |
| content | content |
| tags | tags |

---

## 6. 风险点与约束

1. **tags 继续存 JSON 字符串会限制查询能力**
   - 建议二期新增标准化标签表或索引表

2. **搜索索引与主表可能不一致**
   - 需要统一写入口，避免 UI 直接写表

3. **审计日志可能暴露敏感信息**
   - 必须脱敏或只记录 hash / 摘要

4. **导入导出格式兼容问题**
   - 需要把字段映射写成可测试的纯函数

5. **同步与审计重复写入**
   - 需要明确 source 字段，避免重复统计

---

## 7. 二期验收检查点
- 密码 / 笔记 CRUD 仍可用
- 标签标准化后可筛选、可统计
- 搜索结果由索引驱动，而非纯前端过滤
- 删除 / 恢复会更新索引与审计
- 导入 / 导出字段映射一致
- 同步写入和本地写入走同一数据流
- 审计日志可追踪到条目级别变更

---

## 8. 现阶段结论
当前项目已经具备密码 / 笔记 / 待办的主数据闭环，以及软删除与全量同步基础；二期的关键是把 **标签、搜索、审计、导入导出** 从“前端临时逻辑”升级为“后端统一数据流”与“可重建的派生层”。
