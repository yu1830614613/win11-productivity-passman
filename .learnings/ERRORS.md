## [ERR-20260321-001] python-executable-missing

**Logged**: 2026-03-21T11:21:00+08:00
**Priority**: medium
**Status**: pending
**Area**: backend

### Summary
`python -m pytest -q` failed because `python.exe` was not on PATH in the backend shell environment.

### Error
```
程序“python.exe”无法运行: 系统找不到指定的路径。
```

### Context
- Command attempted: `python -m pytest -q`
- Workdir: `D:/ocean/create_project/win11-productivity-passman/backend`
- Environment: Windows PowerShell inside OpenClaw

### Suggested Fix
Use the repository virtual environment Python executable or `py -m pytest` if available.

### Metadata
- Reproducible: yes
- Related Files: backend/tests/test_batch_import.py

---

## [ERR-20260322-001] missing-rg-on-windows

**Logged**: 2026-03-22T22:42:05
**Priority**: low
**Status**: pending
**Area**: tests

### Summary
Tried to use rg for code search, but ripgrep is not installed in this Windows shell.

### Error
`	ext
rg : CommandNotFoundException
` 

### Context
- Command: rg -n ...
- Environment: PowerShell on Windows_NT

### Suggested Fix
Use PowerShell Select-String/Get-ChildItem fallback for text search, or install ripgrep.

### Metadata
- Reproducible: yes
- Related Files: n/a

---
