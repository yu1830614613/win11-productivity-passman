# HOTFIX-FASTFIX-RESULT

## 修复项
1. 修复 `/api/admin/config`：GET 不再过滤掉 seed 的 `app_version`，确保 admin 配置回读完整。
2. 修复 `/api/admin/config`：PUT 允许对任意合法 `SystemConfigItem.key` 做 roundtrip 更新/新建，解除对临时热修复 key 的白名单限制。
3. 修复根目录执行测试时的配置加载：`backend/app/config.py` 改为始终读取 `backend/.env`，避免从仓库根目录运行 pytest 时 admin 配置随机失配。

## 验证命令
- `.ackend\.venv\Scripts\python.exe -m pytest -q backend\tests\test_admin.py::test_admin_login_and_config_and_users backend\tests\test_hotfix_95.py::test_admin_config_roundtrip_stable backend\tests\test_phase2_backend.py::test_admin_user_status_and_audit_log_sanitization backend\tests\test_phase2_backend.py::test_batch_delete_routes_are_reachable_and_not_shadowed_by_item_routes`
- `.ackend\.venv\Scripts\python.exe -m pytest -q`

## 测试结果
- 定向回归：通过（4/4）
- 全量测试：通过（15/15）

## GO/NO-GO建议
- GO：当前剩余 2 个失败用例已清零，且批量删除路由回归验证通过，建议放行。
