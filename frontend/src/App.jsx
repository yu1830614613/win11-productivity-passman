import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { api } from './api'
import { AuthScreen } from './components/AuthScreen'
import { Sidebar } from './components/Sidebar'
import { PasswordPage } from './components/PasswordPage'
import { TodoPage } from './components/TodoPage'
import { SyncPage } from './components/SyncPage'
import { AdminPage } from './components/AdminPage'
import { ToastStack } from './components/ui/Toast'
import { DialogModal } from './components/ui/Dialog'
import { SettingsPage } from './components/SettingsPage'
import NotesWorkspace from './NotesWorkspace'

/* ─── 常量 ──────────────────────────────────────── */
const emptyPassword = { name: '', account: '', password: '', website: '', category: '默认', note: '' }
const emptyNote     = { title: '', content: '', notebookId: '', folderId: '', tags: [] }
const emptyTodo     = { title: '', deadline: '', remindAt: '', completed: false, description: '' }
const emptyBulkImport = { csv: '', rows: [], result: null, error: '', mode: 'overwrite' }
const DEFAULT_PAGE_SIZE = 6
const PAGE_SIZE_OPTIONS = [5, 6, 10, 20]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const paginate = (items, page, pageSize) => {
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = clamp(page, 1, totalPages)
  const start = (currentPage - 1) * pageSize
  return { total, totalPages, page: currentPage, pageItems: items.slice(start, start + pageSize), start }
}

/* ─── CSV 工具 ──────────────────────────────────── */
const csvHeaders = ['名称', '账号', '密码', '网址', '分类', '备注']
const parseCsvLine = (line) => {
  const out = []; let cur = ''; let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) { if (ch === '"') { if (line[i+1] === '"') { cur += '"'; i++ } else { quoted = false } } else { cur += ch } }
    else if (ch === ',') { out.push(cur); cur = '' }
    else if (ch === '"') { quoted = true }
    else { cur += ch }
  }
  out.push(cur)
  return out.map(v => v.trim())
}
const parseBulkCsv = (text) => {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean)
  if (!lines.length) return []
  const first = parseCsvLine(lines[0]).map(s => s.replace(/^\uFEFF/, '').trim())
  const hasHeader = first.some(cell => csvHeaders.includes(cell))
  return lines.slice(hasHeader ? 1 : 0).map((line, i) => {
    const cols = parseCsvLine(line)
    return { row_no: i + 1 + (hasHeader ? 1 : 0), title: cols[0]||'', username: cols[1]||'', secret: cols[2]||'', url: cols[3]||'', category: cols[4]||'', notes: cols[5]||'' }
  })
}
const formatClipboardItem = (item) => ['名称：' + (item.name||''), '账号：' + (item.account||''), '密码：' + (item.password||''), item.website ? '网址：' + item.website : null, item.category ? '分类：' + item.category : null, item.note ? '备注：' + item.note : null].filter(Boolean).join('\n')
const formatBatchClipboard = (items) => items.map(formatClipboardItem).join('\n\n')

/* ─── App ───────────────────────────────────────── */
function App() {
  const rememberedAuth = useMemo(() => api.auth.remembered(), [])
  const [ready, setReady]         = useState(false)
  const [user, setUser]           = useState(null)
  const [page, setPage]           = useState('notes')
  const [toasts, setToasts]       = useState([])
  const [passwords, setPasswords] = useState([])
  const [notes, setNotes]         = useState([])
  const [todos, setTodos]         = useState([])
  const [folders, setFolders]     = useState([])
  const [syncStatus, setSyncStatus] = useState({ lastSyncedAt: null, status: '未同步' })
  const [system, setSystem]       = useState({ syncEnabled: true, emailResetEnabled: true, auditLog: true })
  const [preferences, setPreferences] = useState(() => {
    try { return JSON.parse(localStorage.getItem('passman_prefs') || '{"theme":"warm","fontSize":"medium"}') }
    catch { return { theme: 'warm', fontSize: 'medium' } }
  })
  const [users, setUsers]         = useState([])
  const [authMode, setAuthMode]   = useState('login')
  const [authForm, setAuthForm]   = useState({ name: '', email: rememberedAuth.identifier||'', password: '', identifier: rememberedAuth.identifier||'' })
  const [authPrefs, setAuthPrefs] = useState({ rememberAccount: rememberedAuth.rememberAccount, staySignedIn: rememberedAuth.staySignedIn })
  const [passwordForm, setPasswordForm] = useState(emptyPassword)
  const [noteForm, setNoteForm]   = useState(emptyNote)
  const [todoForm, setTodoForm]   = useState(emptyTodo)
  const [bulkImportOpen, setBulkImportOpen] = useState(false)
  const [bulkImport, setBulkImport] = useState(emptyBulkImport)
  const [adminError, setAdminError] = useState('')
  const [busy, setBusy]           = useState('')
  const [formError, setFormError] = useState('')
  const [passwordPager, setPasswordPager] = useState({ query: '', category: '', page: 1, pageSize: DEFAULT_PAGE_SIZE, selectedIds: [] })
  const [notePager, setNotePager]   = useState({ query: '', page: 1, pageSize: DEFAULT_PAGE_SIZE, selectedIds: [] })
  const [todoPager, setTodoPager]   = useState({ query: '', page: 1, pageSize: DEFAULT_PAGE_SIZE, selectedIds: [] })
  const [userPager, setUserPager]   = useState({ query: '', page: 1, pageSize: DEFAULT_PAGE_SIZE })
  const [dialog, setDialog]         = useState({ open: false, type: 'confirm', title: '', message: '', defaultValue: '', confirmText: '确认', cancelText: '取消', danger: false, resolve: null })
  const [dialogValue, setDialogValue] = useState('')
  const [conflict, setConflict]       = useState(null)
  const autoSyncTimerRef = useRef(null)
  const autoSyncBusyRef  = useRef(false)

  const isAdmin = user?.role === 'admin'

  /* ── Dialog helpers ── */
  const openDialog = (opts) => new Promise(resolve => {
    setDialogValue(opts.defaultValue || '')
    setDialog({ open: true, type: 'confirm', title: '', message: '', defaultValue: '', confirmText: '确认', cancelText: '取消', danger: false, resolve, ...opts })
  })
  const closeDialog = (result) => { if (typeof dialog.resolve === 'function') dialog.resolve(result); setDialog(p => ({ ...p, open: false, resolve: null })); setDialogValue('') }
  const confirmDialog = (opts) => openDialog({ ...opts, type: 'confirm' })
  const promptDialog  = (opts) => openDialog({ ...opts, type: 'prompt'  })

  /* ── Notify ── */
  const notify = (msg, level = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2,7)}`
    setToasts(prev => [...prev, { id, message: String(msg||''), level }].slice(-4))
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 2800)
  }
  const handleError = (err, fallback = '操作失败，请重试') => { const m = err?.message||fallback; setFormError(m); notify(m, 'error'); return m }
  const withBusy = async (label, fn) => { setBusy(label); setFormError(''); try { return await fn() } catch (err) { handleError(err); throw err } finally { setBusy('') } }

  /* ── Load ── */
  const loadCore = async () => {
    try {
      const current = await api.auth.current()
      if (!current.user) { setUser(null); setReady(true); return }
      setUser(current.user)
      
      // Local-First Load
      const [pwd, note, todo, fld] = await Promise.all([
        api.passwords.list(), 
        api.notes.list(), 
        api.todos.list(), 
        api.folders.list()
      ])
      
      setPasswords(pwd); setNotes(note); setTodos(todo); setFolders(fld)
      setSyncStatus(getSyncMeta())
      setPage('notes'); setReady(true)
      
      if (current.user?.role === 'admin') { loadAdmin() }
    } catch (err) { 
      setAdminError(err?.message||'初始化失败'); setReady(true) 
    }
  }
  const loadAdmin = async () => {
    if (!isAdmin) return
    try { setAdminError(''); const [u, sys] = await Promise.all([api.admin.users(), api.admin.system()]); setUsers(u); setSystem(sys) } catch (err) { setAdminError(err?.message||'管理员数据加载失败') }
  }

  useEffect(() => { api.init(); loadCore() }, [])
  useEffect(() => { if (page === 'admin' && isAdmin) loadAdmin() }, [page, isAdmin])
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme)
    document.documentElement.setAttribute('data-font-size', preferences.fontSize)
    localStorage.setItem('passman_prefs', JSON.stringify(preferences))
  }, [preferences])
  useEffect(() => {
    if (autoSyncTimerRef.current) clearInterval(autoSyncTimerRef.current)
    if (!user || !system.syncEnabled) return
    autoSyncTimerRef.current = setInterval(() => runAutoSync(), 30000)
    return () => { if (autoSyncTimerRef.current) clearInterval(autoSyncTimerRef.current) }
  }, [user?.id, system.syncEnabled])

  /* ── Filtered / Paged ── */
  const filteredPasswords = useMemo(() => {
    const q = passwordPager.query.trim().toLowerCase(); const cat = passwordPager.category.trim()
    return passwords.filter(item => { const mq = !q || [item.name, item.account, item.website, item.category, item.note].join(' ').toLowerCase().includes(q); const mc = !cat || (item.category||'未分类').trim() === cat; return mq && mc })
  }, [passwords, passwordPager.query, passwordPager.category])
  const passwordCategoryStats = useMemo(() => { const m = new Map(); passwords.forEach(item => { const k = (item.category||'未分类').trim()||'未分类'; m.set(k,(m.get(k)||0)+1) }); return Array.from(m.entries()).sort((a,b)=>b[1]-a[1]) }, [passwords])
  const passwordPageData    = useMemo(() => paginate(filteredPasswords, passwordPager.page, passwordPager.pageSize), [filteredPasswords, passwordPager.page, passwordPager.pageSize])
  const selectedPasswordIds = passwordPager.selectedIds.filter(id => filteredPasswords.some(item => item.id === id))
  const selectedPasswords   = filteredPasswords.filter(item => selectedPasswordIds.includes(item.id))
  const selectedPassword    = useMemo(() => passwords.find(item => item.id === passwordForm.id)||null, [passwords, passwordForm.id])

  const filteredNotes    = useMemo(() => { const q = notePager.query.trim().toLowerCase(); return notes.filter(item => !q || [item.title, item.content].join(' ').toLowerCase().includes(q)) }, [notes, notePager.query])
  const notePageData     = useMemo(() => paginate(filteredNotes, notePager.page, notePager.pageSize), [filteredNotes, notePager.page, notePager.pageSize])
  const filteredTodos    = useMemo(() => { const q = todoPager.query.trim().toLowerCase(); return todos.filter(item => !q || [item.title, item.description, item.deadline, item.remindAt].join(' ').toLowerCase().includes(q)) }, [todos, todoPager.query])
  const todoPageData     = useMemo(() => paginate(filteredTodos, todoPager.page, todoPager.pageSize), [filteredTodos, todoPager.page, todoPager.pageSize])
  const selectedTodoIds  = todoPager.selectedIds.filter(id => filteredTodos.some(item => item.id === id))
  const filteredUsers    = useMemo(() => { const q = userPager.query.trim().toLowerCase(); return users.filter(item => !q || [item.name, item.email, item.role].join(' ').toLowerCase().includes(q)) }, [users, userPager.query])
  const userPageData     = useMemo(() => paginate(filteredUsers, userPager.page, userPager.pageSize), [filteredUsers, userPager.page, userPager.pageSize])

  useEffect(() => { setPasswordPager(p => p.page > passwordPageData.totalPages ? {...p, page: passwordPageData.totalPages} : p) }, [passwordPageData.totalPages])
  useEffect(() => { setNotePager(p => p.page > notePageData.totalPages ? {...p, page: notePageData.totalPages} : p) }, [notePageData.totalPages])
  useEffect(() => { setTodoPager(p => p.page > todoPageData.totalPages ? {...p, page: todoPageData.totalPages} : p) }, [todoPageData.totalPages])
  useEffect(() => { setUserPager(p => p.page > userPageData.totalPages ? {...p, page: userPageData.totalPages} : p) }, [userPageData.totalPages])

  /* ── Actions ── */
  const copyText = async (text, label = '已复制到剪贴板') => {
    await withBusy('copy', async () => {
      if (!text?.trim()) throw new Error('复制内容为空')
      if (window.nativeAPI?.copyText) await window.nativeAPI.copyText(text)
      else await navigator.clipboard.writeText(text)
      notify(label, 'success')
      await sleep(60)
    })
  }
  const ensurePasswordDetail = async (item) => {
    if (item.password) return item
    const detail = await api.passwords.get(item.id)
    const merged = { ...item, ...detail }
    setPasswords(prev => prev.map(p => p.id === item.id ? merged : p))
    return merged
  }
  const copyAccountAndPassword = async (item) => {
    await withBusy(`copy-${item.id}`, async () => {
      const target = await ensurePasswordDetail(item)
      if (!String(target.password||'').trim()) throw new Error('该条目密码为空，无法复制')
      await copyText(`账号：${target.account||''}\n密码：${target.password}`, '账号+密码已复制')
    })
  }
  const copySelectedPasswords = async (items, label = '批量复制成功') => {
    await withBusy('copy-batch', async () => {
      const detailList = await Promise.all(items.map(ensurePasswordDetail))
      const missing = detailList.filter(item => !String(item.password||'').trim())
      if (missing.length) throw new Error(`以下条目密码为空：${missing.map(i => i.name||i.id).join('、')}`)
      await copyText(formatBatchClipboard(detailList), label)
    })
  }
  const savePassword = async () => {
    if (!passwordForm.name?.trim() || !passwordForm.account?.trim() || !passwordForm.password?.trim()) { notify('名称/账号/密码为必填项', 'warn'); return }
    await withBusy('password', async () => { const saved = await api.passwords.upsert(passwordForm); setPasswords(await api.passwords.list()); setPasswordForm(saved); notify('密码条目已保存', 'success') })
  }
  const saveTodo = async () => {
    if (!todoForm.title?.trim()) { notify('待办标题为必填项', 'warn'); return }
    await withBusy('todo', async () => { const saved = await api.todos.upsert(todoForm); setTodos(await api.todos.list()); setTodoForm(saved); notify('待办已保存', 'success') })
  }
  const toggleTodo = async (item) => {
    await withBusy(`todo-${item.id}`, async () => { await api.todos.upsert({...item, completed: !item.completed}); setTodos(await api.todos.list()); notify(item.completed ? '已标记为未完成' : '已标记为完成', 'success') })
  }
  const doSync = async () => {
    await withBusy('sync', async () => { 
      const res = await api.sync.run({ 
        onConflict: (c) => new Promise(resolve => setConflict({ 
          ...c, 
          onResolve: (choice) => { setConflict(null); resolve(choice) } 
        })) 
      })
      setSyncStatus(res)
      notify('同步成功', 'success') 
    })
  }
  const runAutoSync = async () => {
    if (!user || !system.syncEnabled || autoSyncBusyRef.current) return
    autoSyncBusyRef.current = true
    try { 
      const res = await api.sync.run({ 
        onConflict: (c) => new Promise(resolve => setConflict({ 
          ...c, 
          onResolve: (choice) => { setConflict(null); resolve(choice) } 
        })) 
      })
      setSyncStatus({...res, status: '自动同步成功'}) 
    } catch { 
      setSyncStatus(p => ({...p, status: '自动同步失败'})) 
    } finally { 
      autoSyncBusyRef.current = false 
    }
  }
  const doLogin = async () => {
    const payload = authMode === 'login' ? { identifier: authForm.identifier, password: authForm.password } : { name: authForm.name, email: authForm.email, password: authForm.password }
    if (authMode === 'login' && (!payload.identifier?.trim() || !payload.password?.trim())) { notify('邮箱和密码不能为空', 'warn'); return }
    if (authMode === 'register' && (!payload.name?.trim() || !payload.email?.trim() || !payload.password?.trim())) { notify('姓名、邮箱和密码为必填项', 'warn'); return }
    await withBusy(authMode, async () => {
      const remId = authMode === 'login' ? payload.identifier : payload.email
      const res = authMode === 'login' ? await api.auth.login(payload, { staySignedIn: authPrefs.staySignedIn }) : await api.auth.register(payload, { staySignedIn: authPrefs.staySignedIn })
      api.auth.saveRemembered({ identifier: remId, rememberAccount: authPrefs.rememberAccount, staySignedIn: authPrefs.staySignedIn })
      setUser(res.user); setPasswords(await api.passwords.list()); setNotes(await api.notes.list()); setTodos(await api.todos.list()); setSyncStatus(await api.sync.status()); setPage('notes')
      setAuthForm(p => ({ ...p, identifier: authPrefs.rememberAccount ? remId : '', email: authPrefs.rememberAccount ? remId : '', password: '' }))
      notify(authMode === 'login' ? '登录成功' : '注册成功！欢迎使用', 'success')
      if (res.user.role === 'admin') { const [u, sys] = await Promise.all([api.admin.users(), api.admin.system()]); setUsers(u); setSystem(sys) }
    })
  }
  const doForgot = async () => {
    if (!authForm.email?.trim()) { notify('请输入邮箱', 'warn'); return }
    await withBusy('forgot', async () => { notify((await api.auth.forgot({ email: authForm.email })).message, 'success') })
  }
  const logout = async () => {
    await withBusy('logout', async () => {
      await api.auth.logout(); setUser(null); setPage('notes'); setPasswords([]); setNotes([]); setTodos([]); setUsers([])
      setSystem({ syncEnabled: true, emailResetEnabled: true, auditLog: true }); setAdminError(''); setPasswordForm(emptyPassword); setNoteForm(emptyNote); setTodoForm(emptyTodo)
      setPasswordPager({ query:'', category:'', page:1, pageSize:DEFAULT_PAGE_SIZE, selectedIds:[] }); setNotePager({ query:'', page:1, pageSize:DEFAULT_PAGE_SIZE, selectedIds:[] })
      setTodoPager({ query:'', page:1, pageSize:DEFAULT_PAGE_SIZE, selectedIds:[] }); setUserPager({ query:'', page:1, pageSize:DEFAULT_PAGE_SIZE })
      const rem = api.auth.remembered(); setAuthForm(p => ({ ...p, identifier: rem.identifier||'', email: rem.identifier||'', password: '' }))
      notify('已退出登录')
    })
  }
  const removeItem = async (type, id) => {
    const ok = await confirmDialog({ title: '删除确认', message: '此操作不可撤销，确认删除？', confirmText: '确认删除', danger: true })
    if (!ok) return
    await withBusy(`${type}-${id}`, async () => {
      await api[type].remove(id)
      if (type === 'passwords') { setPasswords(await api.passwords.list()); setPasswordPager(p => ({...p, selectedIds: p.selectedIds.filter(i => i !== id)})); if (passwordForm.id === id) setPasswordForm(emptyPassword) }
      if (type === 'todos') { setTodos(await api.todos.list()); setTodoPager(p => ({...p, selectedIds: p.selectedIds.filter(i => i !== id)})); if (todoForm.id === id) setTodoForm(emptyTodo) }
      notify('已删除', 'success')
    })
  }
  const batchDelete = async (type, ids, reload) => {
    if (!ids.length) { notify('请先选择至少一条记录', 'warn'); return }
    const ok = await confirmDialog({ title: '批量删除', message: `确认删除选中的 ${ids.length} 条记录？`, confirmText: `删除 ${ids.length} 条`, danger: true })
    if (!ok) return
    await withBusy(`${type}-batch-delete`, async () => {
      for (const id of ids) { await api[type].remove(id) }
      if (type === 'passwords') setPasswords(await api.passwords.list())
      if (type === 'todos') setTodos(await api.todos.list())
      if (reload) await reload()
      notify(`已删除 ${ids.length} 条`, 'success')
    })
  }
  const batchToggleTodos = async (ids, done) => {
    if (!ids.length) { notify('请先选择至少一条记录', 'warn'); return }
    await withBusy('todo-batch-toggle', async () => {
      for (const id of ids) { const item = todos.find(t => t.id === id); if (item) await api.todos.upsert({...item, completed: done}) }
      setTodos(await api.todos.list()); setTodoPager(p => ({...p, selectedIds: []}))
      notify(done ? `已批量标记 ${ids.length} 条为完成` : `已批量标记 ${ids.length} 条为未完成`, 'success')
    })
  }

  /* ── Pager helpers ── */
  const setPagerQuery     = (setPager, query)    => setPager(p => ({...p, query, page: 1}))
  const setPagerPageSize  = (setPager, pageSize) => setPager(p => ({...p, pageSize: Number(pageSize), page: 1}))
  const toggleSelected    = (setPager, id)       => setPager(p => ({ ...p, selectedIds: p.selectedIds.includes(id) ? p.selectedIds.filter(i => i !== id) : [...p.selectedIds, id] }))
  const clearSelection    = (setPager)           => setPager(p => ({...p, selectedIds: []}))
  const selectAllCurrentPage = (setPager, items) => setPager(p => ({...p, selectedIds: Array.from(new Set([...p.selectedIds, ...items.map(i => i.id)]))}))
  const setCurrentPage    = (setPager, n)        => setPager(p => ({...p, page: n}))

  const previewBulkImport = (csv)  => { const rows = parseBulkCsv(csv); setBulkImport(p => ({...p, csv, rows, error: ''})) }
  const submitBulkImport = async () => {
    const rows = bulkImport.rows.length ? bulkImport.rows : parseBulkCsv(bulkImport.csv)
    if (!rows.length) { setBulkImport(p => ({...p, error: '请先粘贴 CSV 内容'})); notify('请先粘贴 CSV 内容', 'warn'); return }
    await withBusy('bulk-import', async () => {
      const result = await api.passwords.batchImport(rows, bulkImport.mode)
      setBulkImport(p => ({...p, result, rows, error: ''})); setPasswords(await api.passwords.list())
      notify(`批量导入完成：成功 ${result.created} 条，失败 ${result.failed} 条`, result.failed ? 'warn' : 'success')
      if (!result.failed) setBulkImportOpen(false)
    })
  }
  const refreshAdminNow = async () => { if (!isAdmin) return; await withBusy('admin-refresh', async () => { await loadAdmin(); notify('管理员数据已刷新', 'success') }) }
  const updateUserPager = (patch) => setUserPager(p => ({...p, ...patch, page: patch.query !== undefined ? 1 : p.page}))

  const homeStats = [
    { label: '笔记', value: notes.length,     pageKey: 'notes' },
    { label: '密码', value: passwords.length,  pageKey: 'passwords' },
    { label: '待办', value: todos.length,       pageKey: 'todos' },
  ]

  const pageTitle = { passwords: '密码库', notes: '我的笔记', todos: '待办事项', sync: '数据同步', admin: '系统管理', settings: '偏好设置' }

  /* ── Render ── */
  if (!ready) return <div className="shell loading"><div className="btn-spinner" style={{width:28,height:28,borderWidth:3}} />正在加载…</div>
  if (!user) return (
    <AuthScreen authMode={authMode} setAuthMode={setAuthMode} authForm={authForm} setAuthForm={setAuthForm}
      authPrefs={authPrefs} setAuthPrefs={setAuthPrefs} doLogin={doLogin} doForgot={doForgot} busy={busy} formError={formError} />
  )

  return (
    <div className="app-layout">
      <Sidebar page={page} setPage={setPage} user={user} busy={busy} logout={logout} syncStatus={syncStatus} homeStats={homeStats} />

      <main className={page === 'notes' || page === 'passwords' || page === 'todos' || page === 'settings' ? 'main main-no-padding' : 'main'}>
        {(page === 'admin') && (
          <header className="topbar">
            <div>
              <h1>{pageTitle[page]}</h1>
            </div>
            <div className="topbar-actions">
               {formError && <div className="error banner" style={{maxWidth:360,margin:0}}>{formError}</div>}
            </div>
          </header>
        )}

        <ToastStack toasts={toasts} onDismiss={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
        {dialog.open && (
          <DialogModal dialog={dialog} value={dialogValue} setValue={setDialogValue}
            onCancel={() => closeDialog(dialog.type === 'prompt' ? null : false)}
            onConfirm={() => closeDialog(dialog.type === 'prompt' ? String(dialogValue||'').trim() : true)}
          />
        )}

        {conflict && (
          <div className="modalbackdrop">
            <div className="modal" style={{ width: 600 }}>
              <div className="modalhead">
                <div className="modal-title-row">
                   <AlertTriangle color="var(--color-warn)" />
                   <span>发现数据冲突</span>
                </div>
              </div>
              <div className="modalbody">
                <p>检测到该项在本地和服务端都有修改，请选择保留哪个版本：</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
                  <div className="card" style={{ padding: 16, cursor: 'pointer', border: '2px solid transparent' }} onClick={() => conflict.onResolve('local')}>
                    <h4 style={{ color: 'var(--color-cta)' }}>本地版本 (最新)</h4>
                    <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>时间: {new Date(conflict.item._lastModified).toLocaleString()}</p>
                    <div style={{ marginTop: 8, fontSize: '0.85rem' }} className="truncate">内容: {conflict.item.title || conflict.item.name}</div>
                    <button className="btn-primary" style={{ width: '100%', marginTop: 12 }}>保留本地</button>
                  </div>
                  <div className="card" style={{ padding: 16, cursor: 'pointer', border: '2px solid transparent' }} onClick={() => conflict.onResolve('remote')}>
                    <h4 style={{ color: 'var(--color-success)' }}>服务器版本</h4>
                    <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>来自云端同步</p>
                    <div style={{ marginTop: 8, fontSize: '0.85rem' }} className="truncate">内容: {conflict.remote.title || conflict.remote.name}</div>
                    <button className="btn-secondary" style={{ width: '100%', marginTop: 12 }}>覆盖本地</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {page === 'passwords' && (
          <PasswordPage
            passwords={passwords} folders={folders} setFolders={setFolders}
            filteredPasswords={filteredPasswords} passwordPageData={passwordPageData}
            passwordCategoryStats={passwordCategoryStats} passwordPager={passwordPager} setPasswordPager={setPasswordPager}
            passwordForm={passwordForm} setPasswordForm={setPasswordForm} selectedPasswordIds={selectedPasswordIds}
            selectedPasswords={selectedPasswords} selectedPassword={selectedPassword}
            busy={busy} notify={notify} savePassword={savePassword} removeItem={removeItem}
            copyAccountAndPassword={copyAccountAndPassword} copyText={copyText} copySelectedPasswords={copySelectedPasswords}
            batchDelete={(type, ids) => batchDelete(type, ids, null)}
            selectAllCurrentPage={selectAllCurrentPage} clearSelection={clearSelection} toggleSelected={toggleSelected}
            setPagerQuery={setPagerQuery} setPagerPageSize={setPagerPageSize} setCurrentPage={setCurrentPage}
            bulkImportOpen={bulkImportOpen} setBulkImportOpen={setBulkImportOpen}
            bulkImport={bulkImport} setBulkImport={setBulkImport} previewBulkImport={previewBulkImport} submitBulkImport={submitBulkImport}
            confirmDialog={confirmDialog} promptDialog={promptDialog}
          />
        )}

        {page === 'notes' && (
          <NotesWorkspace 
            notes={notes} setNotes={setNotes} 
            folders={folders} setFolders={setFolders}
            noteForm={noteForm} setNoteForm={setNoteForm}
            busy={busy} notify={notify} handleError={handleError} withBusy={withBusy}
            confirmDialog={confirmDialog} promptDialog={promptDialog} userKey={user?.email||user?.id||'guest'}
          />
        )}

        {page === 'todos' && (
          <TodoPage
            todos={todos} folders={folders} setFolders={setFolders}
            filteredTodos={filteredTodos} todoPageData={todoPageData}
            todoPager={todoPager} setTodoPager={setTodoPager} todoForm={todoForm} setTodoForm={setTodoForm}
            selectedTodoIds={selectedTodoIds} busy={busy} notify={notify}
            saveTodo={saveTodo} removeItem={removeItem} toggleTodo={toggleTodo}
            batchToggleTodos={batchToggleTodos} batchDelete={batchDelete}
            selectAllCurrentPage={selectAllCurrentPage} clearSelection={clearSelection} toggleSelected={toggleSelected}
            setPagerQuery={setPagerQuery} setPagerPageSize={setPagerPageSize} setCurrentPage={setCurrentPage}
            confirmDialog={confirmDialog} promptDialog={promptDialog}
          />
        )}

        {page === 'sync' && <SyncPage syncStatus={syncStatus} busy={busy} doSync={doSync} />}
        
        {page === 'settings' && <SettingsPage preferences={preferences} setPreferences={setPreferences} />}

        {page === 'admin' && isAdmin && (
          <AdminPage
            users={users} filteredUsers={filteredUsers} userPageData={userPageData}
            userPager={userPager} setUserPager={setUserPager} system={system} busy={busy} adminError={adminError}
            updateUserPager={updateUserPager} refreshAdminNow={refreshAdminNow} withBusy={withBusy} setSystem={setSystem} notify={notify} api={api}
          />
        )}
      </main>
    </div>
  )
}

export default App
