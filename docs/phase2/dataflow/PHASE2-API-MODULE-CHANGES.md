# Phase 2 API / 模块变更清单

> 目的：把二期数据流落实到可开发的 API 与模块边界。

## 1. 后端 API 变更建议

### 1.1 密码条目
- `GET /api/passwords`
  - 支持查询参数：`q`、`tag`、`category`、`deleted`
  - 默认返回未删除条目
- `GET /api/passwords/{item_id}`
  - 返回详情（含 secret）
- `POST /api/passwords`
  - 新增时统一标准化 tags / category
  - 写审计日志
- `PUT /api/passwords/{item_id}`
  - 更新时统一走变更管道
  - 写审计日志
- `DELETE /api/passwords/{item_id}`
  - 软删除
  - 索引同步标记删除
  - 写审计日志
- `POST /api/passwords/{item_id}/restore`
  - 恢复软删除条目
  - 重新写索引
  - 写审计日志

### 1.2 笔记条目
- `GET /api/notes`
  - 支持查询参数：`q`、`tag`、`deleted`
- `GET /api/notes/{item_id}`
- `POST /api/notes`
- `PUT /api/notes/{item_id}`
- `DELETE /api/notes/{item_id}`
- `POST /api/notes/{item_id}/restore`

### 1.3 标签
- `GET /api/tags`
  - 返回用户标签聚合数据
  - 支持按 item_type 过滤
- `GET /api/tags/suggest?q=...`
  - 标签自动补全 / 推荐
- `POST /api/tags/normalize`
  - 可选纯函数式调试接口，便于验证映射规则

### 1.4 搜索
- `GET /api/search?q=...`
  - 统一搜索密码与笔记
  - 支持类型过滤：`type=password|note|all`
  - 优先走 `search_index`
- `POST /api/search/reindex`
  - 全量重建索引（管理员）
- `GET /api/search/status`
  - 查看索引健康状态

### 1.5 审计日志
- `GET /api/audit-logs`
  - 管理员查看
  - 支持筛选：`entity_type`、`action`、`user_id`、`date_range`
- `GET /api/audit-logs/{id}`
  - 查看单条审计明细（脱敏后）
- `POST /api/audit-logs/export`
  - 导出审计（管理员）

### 1.6 导入导出
- `POST /api/passwords/batch`
  - 保留，扩展支持 tags / notes / category 映射
- `POST /api/notes/batch`
  - 新增：笔记批量导入
- `GET /api/passwords/export`
  - 导出密码
- `GET /api/notes/export`
  - 导出笔记
- `POST /api/import/preview`
  - 统一预览解析结果
- `POST /api/import/commit`
  - 统一导入提交

### 1.7 同步
- `GET /api/sync/pull`
  - 追加 `tags` 规范化输出与删除标记
  - 需要保证与索引重建一致
- `POST /api/sync/push`
  - 走统一写入管道
  - 记录 source=sync

---

## 2. 数据层变更建议

### 2.1 新增 ORM 模型
建议新增：
- `TagIndex`
- `SearchIndex`
- `AuditLog`

可选新增：
- `ItemStateHistory`（若需要可追溯状态机）
- `ExportJob` / `ImportJob`（若需要任务化批处理）

### 2.2 现有模型调整
- `PasswordEntry.tags`、`Note.tags`
  - 保持兼容 JSON 字符串
  - 但由统一 helper 负责读写
- `updated_at` / `deleted_at`
  - 作为同步与索引的权威字段
- `category`
  - 可继续保留，但应明确它与 `tags` 的映射关系

### 2.3 索引字段建议
#### SearchIndex
- `user_id`
- `entity_type`
- `entity_id`
- `title`
- `body`
- `tags`
- `category`
- `full_text`
- `updated_at`
- `deleted_at`

#### TagIndex
- `user_id`
- `tag_name`
- `normalized_tag`
- `entity_type`
- `entity_id`

#### AuditLog
- `user_id`
- `entity_type`
- `entity_id`
- `action`
- `source`
- `diff_summary`
- `before_snapshot`
- `after_snapshot`
- `created_at`

---

## 3. 服务层 / 模块变更建议

### 3.1 新增模块
- `app/search.py`
  - 索引生成、更新、重建、查询
- `app/audit.py`
  - 审计事件写入、脱敏、diff 生成
- `app/tags.py`
  - 标签标准化、聚合、去重
- `app/import_export.py`
  - 导入导出映射、格式适配器
- `app/state_machine.py`
  - 条目状态流转规则（可选）

### 3.2 重构现有模块
- `app/crud.py`
  - 拆出 `parse_tags` / `tags_to_list` 之外的主写逻辑
  - 保留用户与 token 相关工具
- `app/main.py`
  - 路由只做校验与编排，不承载索引/审计细节
- `app/batch_import.py`
  - 兼容密码与笔记的通用导入解析
- `app/bootstrap.py`
  - 初始化默认配置与索引重建入口

### 3.3 前端模块变更
- `src/api.js`
  - 增加搜索、标签、导出、审计相关 API 封装
  - batch import 扩展为通用导入
- `src/App.jsx`
  - 搜索从本地过滤升级为服务端查询
  - 新增标签筛选 UI 与导出入口
  - 管理员页增加审计与索引状态入口

---

## 4. 兼容与迁移

### 4.1 兼容策略
- 继续兼容当前 `tags: []` JSON 字符串存储
- 继续兼容密码批量导入现有 CSV 结构
- 继续兼容同步全量 pull/push 协议

### 4.2 迁移任务
1. 建表：`tag_index` / `search_index` / `audit_logs`
2. 回填历史密码与笔记的标签索引
3. 生成首次全文索引
4. 为现有条目补齐审计基线事件（可选）
5. 前端切换搜索与导出入口

---

## 5. 二期开发顺序建议
1. 抽出 tags / search / audit 工具模块
2. 新增索引与审计表
3. 写入链路统一化
4. 搜索 API 上线
5. 导入 / 导出映射统一
6. 前端搜索与导出切换到服务端
7. 同步链路纳入审计与索引

---

## 6. 验收标准
- 新增 / 更新 / 删除密码与笔记会同时更新索引与审计
- 标签支持统一展示、筛选、导入导出
- 搜索结果来自统一搜索 API
- 导出字段与导入字段能相互映射
- 同步写入与手动写入行为一致
