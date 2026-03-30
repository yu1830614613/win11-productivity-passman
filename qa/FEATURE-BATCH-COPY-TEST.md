# FEATURE-BATCH-COPY 测试报告（真实执行）

- 项目：`D:/ocean/create_project/win11-productivity-passman`
- 测试时间：2026-03-21
- 测试方式：前端真实操作（浏览器 + Electron dev）+ 后端 API 实测
- 结论：**部分通过（存在关键阻塞）**

---

## 1) 批量导入

### 1.1 正常 CSV 导入
- 结果：**失败（前端链路阻塞）**
- 现象：点击“批量导入”后页面报错 `Method Not Allowed`
- 复现步骤：
  1. 登录后进入「密码管理」
  2. 点「批量录入」
  3. 输入 CSV：
     ```csv
     名称,账号,密码,网址,分类,备注
     Baidu,baidu_user,BD#001,https://www.baidu.com,work,normal-1
     Zhihu,zhihu_user,ZH#002,https://www.zhihu.com,personal,normal-2
     ```
  4. 点「批量导入」
  5. 页面出现 `Method Not Allowed`
- 初步根因：前端调用 `POST /api/passwords/bulk-import`，后端实际提供 `POST /api/passwords/batch`（接口路径不一致）

### 1.2 部分坏行容错（给失败原因）
- 结果：**通过（后端 API） / 失败（前端入口被 405 阻塞）**
- 后端实测输入（含坏行）：
  ```csv
  title,username,secret,url,category,notes
  ,missing_user,NoTitle#1,https://bad.com,misc,bad row
  Notion,notion_user,No#7788,https://notion.so,work,ok row
  ```
- 后端返回：
  - `success_count = 1`
  - `failure_count = 1`
  - 失败原因：`title is required`
- 结论：容错与失败原因输出在后端可用；前端当前无法打通此链路。

### 1.3 覆盖策略生效
- 结果：**通过（后端 API）**
- 验证点：
  - `mode=overwrite`：同 `title+username` 重复时，状态为 `updated`，字段被覆盖（secret/url/notes 实测更新成功）
  - `mode=skip`：重复时状态 `skipped`，reason=`duplicate skipped`
- 结论：覆盖策略在后端实现正确。

---

## 2) 一键复制

### 2.1 单条复制账号+密码
- 结果：**失败（密码为空）**
- 现象：点击「复制账号+密码」后，剪贴板内容为：
  ```text
  账号：qa_user
  密码：
  ```
- 预期：应包含真实密码
- 复现步骤：
  1. 准备一条带密码数据（如 GitHub/qa_user/GH@123）
  2. 在密码列表点击该条「复制账号+密码」
  3. 读取剪贴板，密码字段为空
- 初步根因：前端列表来源 `/api/passwords` 返回不含 `secret`（接口返回模型未含密码明文），导致复制时拿到空值。

### 2.2 批量复制当前筛选结果
- 结果：**部分失败（结构正确，密码为空）**
- 验证：输入筛选词 `git` 后点「批量复制（当前筛选结果）」
- 剪贴板内容示例：
  ```text
  名称：GitHub
  账号：qa_user
  密码：
  网址：https://github.com
  分类：work
  备注：seed
  ```
- 结论：
  - ✅ 仅复制当前筛选结果（筛选逻辑正确）
  - ❌ 密码字段为空（与单条复制同根因）

---

## 3) 回归：密码 CRUD 是否被破坏

- 结果：**通过（后端 API）**
- 验证项：
  - Create：创建成功
  - Read：可查询到
  - Update：更新后再读取，字段生效（`secret`、`notes`）
  - Delete：删除后列表不再出现（软删除链路正常）
- 备注：基础 CRUD 能力未被本次需求改动破坏。

---

## 总结（通过/失败）

- 批量导入：
  - 前端入口：**失败（阻塞）**
  - 后端能力：**通过**
- 一键复制：
  - 单条复制账号+密码：**失败（密码为空）**
  - 批量复制当前筛选结果：**部分失败（密码为空）**
- 密码 CRUD 回归：**通过**

## 建议修复（按优先级）
1. **P0**：前端批量导入接口改为 `/api/passwords/batch`（或后端兼容 `/bulk-import`）
2. **P0**：复制链路需要可取到密码字段（评估安全策略后决定：列表接口返回、详情补拉、或复制前临时解密接口）
3. **P1**：补自动化回归：
   - 批量导入（正常/坏行/overwrite/skip）
   - 单条复制、批量复制（校验剪贴板内容）
   - 密码 CRUD 冒烟
