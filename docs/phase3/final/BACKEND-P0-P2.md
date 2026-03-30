# BACKEND P0+P1+P2 后端交付记录

## 交付范围
- P0：笔记本/文件夹层级、移动/重命名、软删除恢复、scope 搜索
- P1：标签 + 文件夹双组织、置顶/收藏/最近编辑、双链基础解析接口
- P2：模板草案接口、导出增强、OCR/语音接口占位
- 保持现有认证与同步能力不回退

## 变更清单
### 数据模型
- Notebook 增加层级字段 `parent_id`
- Notebook/Folder/Note/Todo 增加 `is_pinned`、`is_favorite`
- Note 增加 `last_edited_at`
- Folder 增加 `parent_id`
- 新增 `note_templates` 模型，支持模板草案数据

### 接口能力
- 笔记本
  - 创建/更新支持父级层级与置顶/收藏
  - 列表支持查询与软删除过滤
  - 恢复接口补齐
- 文件夹
  - 创建/更新支持父级层级
  - 列表支持查询与软删除过滤
  - 恢复接口补齐
- 笔记
  - 创建/更新支持 notebook/folder 双组织
  - 增加移动接口
  - 增加双链解析接口（从正文中解析 `[[...]]`）
  - 增加 scope 搜索接口
  - 支持软删除恢复
- 模板
  - 新增模板创建、列表、草案生成接口
- 导出
  - 新增 notes 导出增强，支持 JSON/CSV，且可带双链解析结果
- 占位接口
  - 新增 OCR 占位接口
  - 新增语音占位接口

### 同步
- `sync/pull` 增加 `note_templates`
- 保持原有认证、密码、任务等同步能力不变

### 测试
- 新增/补强 P0 笔记本、文件夹、笔记、同步相关测试
- 保留并通过原有 smoke / phase2 / batch / admin 测试

## 测试结果
已在仓库根目录执行：

```powershell
.\backend\.venv\Scripts\python.exe -m pytest -q
```

结果：**全部通过**

## 剩余风险
- 当前软删除恢复以单对象恢复为主，未做完整层级级联恢复策略
- 双链解析目前仅支持基础 `[[...]]` 形式，未接入更复杂的引用语法/反向索引
- OCR/语音接口为占位实现，未接外部依赖
- 导出增强目前覆盖 JSON/CSV，若后续需要 Markdown/PDF 需另行扩展
- 现有实现仍使用部分旧式 datetime 处理，pytest 通过但有 deprecation warning，后续可统一整理
