// === 全局唯一后端接口地址配置 ===
const API_BASE_URL = 'http://127.0.0.1:8000/api'


const TOKEN_KEY = 'pp.token'
const SESSION_TOKEN_KEY = 'pp.token.session'
const PROFILE_NAME_KEY = 'pp.profileNames'
const SYNC_META_KEY = 'pp.syncMeta'
const REMEMBER_AUTH_KEY = 'pp.auth.remember'

// Local-First Storage Keys
const LOCAL_DATA_KEYS = {
  passwords: 'pp.local.passwords',
  notes: 'pp.local.notes',
  todos: 'pp.local.todos',
  folders: 'pp.local.folders'
}

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

const writeJson = (key, value) => localStorage.setItem(key, JSON.stringify(value))

const getLocalItems = (kind) => readJson(LOCAL_DATA_KEYS[kind], [])
const setLocalItems = (kind, items) => writeJson(LOCAL_DATA_KEYS[kind], items)

const markDirty = (kind, itemId) => {
  const items = getLocalItems(kind)
  const updated = items.map(item => item.id === itemId ? { ...item, _dirty: true, _lastModified: new Date().toISOString() } : item)
  setLocalItems(kind, updated)
}

const safeSessionStorage = () => {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || safeSessionStorage()?.getItem(SESSION_TOKEN_KEY) || ''
  } catch {
    return safeSessionStorage()?.getItem(SESSION_TOKEN_KEY) || ''
  }
}

const writeToken = (token, options = {}) => {
  const staySignedIn = options.staySignedIn !== false
  const session = safeSessionStorage()
  if (session) session.removeItem(SESSION_TOKEN_KEY)
  localStorage.removeItem(TOKEN_KEY)
  if (!token) return
  if (staySignedIn) localStorage.setItem(TOKEN_KEY, token)
  else session?.setItem(SESSION_TOKEN_KEY, token)
}

const profileNames = () => readJson(PROFILE_NAME_KEY, {})
const saveProfileName = (email, name) => {
  if (!email || !name) return
  writeJson(PROFILE_NAME_KEY, { ...profileNames(), [email.toLowerCase()]: name.trim() })
}

const setSyncMeta = (meta) => writeJson(SYNC_META_KEY, meta)
const getSyncMeta = () => readJson(SYNC_META_KEY, { lastSyncedAt: null, status: '未同步' })

const readRememberedAuth = () => readJson(REMEMBER_AUTH_KEY, { identifier: '', rememberAccount: false, staySignedIn: true })
const writeRememberedAuth = (value) => writeJson(REMEMBER_AUTH_KEY, value)

const headers = (extra = {}, hasBody = false) => ({
  Accept: 'application/json',
  ...(hasBody ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
  ...(readToken() ? { Authorization: `Bearer ${readToken()}` } : {}),
  ...extra,
})

const request = async (path, options = {}) => {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const customHeaders = headers(options.headers || {}, !isFormData && Boolean(options.body))
  if (isFormData && customHeaders['Content-Type']) delete customHeaders['Content-Type']

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: customHeaders,
  })
  const text = await res.text()
  if (!res.ok) {
    let detail = text || `HTTP ${res.status}`
    try {
      const json = text ? JSON.parse(text) : null
      detail = json?.detail || json?.message || detail
    } catch {
      // keep plain text
    }
    const err = new Error(detail)
    err.status = res.status
    throw err
  }
  return text ? JSON.parse(text) : null
}

const authUserToUi = (user) => {
  if (!user) return null
  const email = user.email
  const savedName = profileNames()[email?.toLowerCase()]
  return {
    id: user.id,
    email,
    name: savedName || email?.split('@')[0] || email,
    role: user.is_admin ? 'admin' : 'user',
    isActive: user.is_active,
    createdAt: user.created_at,
    updatedAt: user.updated_at,
    lastLoginAt: user.last_login_at,
  }
}

const passwordToUi = (item) => ({
  id: item.id,
  name: item.title,
  account: item.username || '',
  password: item.secret || '',
  website: item.url || '',
  category: item.category || item.tags?.[0] || '默认',
  note: item.notes || '',
  tags: item.tags || [],
  createdAt: item.created_at,
  updatedAt: item.updated_at,
  deletedAt: item.deleted_at,
})

const uiPasswordToApi = (item) => ({
  title: item.name || '',
  username: item.account || null,
  secret: item.password || null,
  url: item.website || null,
  category: item.category || null,
  tags: item.tags || (item.category ? [item.category] : []),
  notes: item.note || null,
})

const parseNoteLocation = (tags = []) => {
  const notebookTag = tags.find((tag) => String(tag || '').startsWith('nb:')) || ''
  const folderTag = tags.find((tag) => String(tag || '').startsWith('fd:')) || ''
  return {
    notebookId: notebookTag ? notebookTag.slice(3) : '',
    folderId: folderTag ? folderTag.slice(3) : '',
  }
}

const noteToUi = (item) => {
  const tags = item.tags || []
  const { notebookId, folderId } = parseNoteLocation(tags)
  return {
    id: item.id,
    title: item.title,
    content: item.content || '',
    tags,
    notebookId,
    folderId,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    deletedAt: item.deleted_at,
  }
}

const uiNoteToApi = (item) => ({
  title: item.title || '',
  content: item.content || '',
  tags: item.tags || [],
})

const noteAttachmentToUi = (item) => ({
  id: item.id,
  userId: item.user_id,
  noteId: item.note_id,
  kind: item.kind,
  originalName: item.original_name,
  mimeType: item.mime_type,
  sizeBytes: item.size_bytes,
  storagePath: item.storage_path,
  url: item.url,
  createdAt: item.created_at,
})

const toAbsoluteApiUrl = (path) => {
  const value = String(path || '').trim()
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  const baseOrigin = API_BASE_URL.replace(/\/api$/, '')
  return `${baseOrigin}${value.startsWith('/') ? value : `/${value}`}`
}

const toIsoDate = (value) => {
  if (!value) return null
  if (typeof value === 'string' && value.includes('T')) return value
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T00:00:00`
  return value
}

const toIsoTimeToday = (value) => {
  if (!value) return null
  if (typeof value === 'string' && value.includes('T')) return value
  const today = new Date()
  const [h = '00', m = '00'] = String(value).split(':')
  today.setHours(Number(h), Number(m), 0, 0)
  return today.toISOString()
}

const todoToUi = (item) => ({
  id: item.id,
  title: item.title,
  deadline: item.due_date ? String(item.due_date).slice(0, 10) : '',
  remindAt: item.reminder_at ? String(item.reminder_at).slice(11, 16) : '',
  completed: Boolean(item.is_done),
  description: item.description || '',
  createdAt: item.created_at,
  updatedAt: item.updated_at,
  deletedAt: item.deleted_at,
})

const uiTodoToApi = (item) => ({
  title: item.title || '',
  description: item.description || null,
  due_date: toIsoDate(item.deadline),
  reminder_at: toIsoTimeToday(item.remindAt),
  is_done: Boolean(item.completed),
})

const adminConfigToUi = (items) => {
  const dict = Object.fromEntries((items || []).map((item) => [item.key, item.value]))
  return {
    syncEnabled: dict.sync_enabled !== 'false',
    emailResetEnabled: dict.email_reset_enabled !== 'false',
    auditLog: dict.audit_log !== 'false',
    appVersion: dict.app_version || 'unknown',
  }
}

const adminConfigPatchToApi = (patch = {}) => {
  const entries = []
  if (Object.prototype.hasOwnProperty.call(patch, 'syncEnabled')) entries.push({ key: 'sync_enabled', value: String(Boolean(patch.syncEnabled)) })
  if (Object.prototype.hasOwnProperty.call(patch, 'emailResetEnabled')) entries.push({ key: 'email_reset_enabled', value: String(Boolean(patch.emailResetEnabled)) })
  if (Object.prototype.hasOwnProperty.call(patch, 'auditLog')) entries.push({ key: 'audit_log', value: String(Boolean(patch.auditLog)) })
  return entries
}

export const api = {
  init: () => undefined,
  config: {
    baseUrl: API_BASE_URL,
    toAbsoluteUrl: (path) => {
      const raw = String(path || '').trim()
      if (!raw) return ''
      if (/^https?:\/\//i.test(raw)) return raw
      const origin = API_BASE_URL.replace(/\/api$/, '')
      return raw.startsWith('/') ? `${origin}${raw}` : `${API_BASE_URL}/${raw.replace(/^\/+/, '')}`
    },
  },
  search: async (q) => request(`/search?q=${encodeURIComponent(q)}`),
  auth: {
    remembered: () => readRememberedAuth(),
    saveRemembered: ({ identifier = '', rememberAccount = false, staySignedIn = true } = {}) => {
      writeRememberedAuth({
        identifier: rememberAccount ? String(identifier || '').trim() : '',
        rememberAccount: Boolean(rememberAccount),
        staySignedIn: Boolean(staySignedIn),
      })
    },
    login: async (payload, options = {}) => {
      const email = String(payload?.identifier || payload?.email || '').trim()
      const res = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password: payload?.password }) })
      writeToken(res.access_token, { staySignedIn: options.staySignedIn !== false })
      const me = await request('/auth/me')
      return { access_token: res.access_token, token_type: res.token_type, user: authUserToUi(me) }
    },
    register: async (payload, options = {}) => {
      const email = String(payload?.email || '').trim()
      const name = String(payload?.name || '').trim()
      const res = await request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password: payload?.password }) })
      writeToken(res.access_token, { staySignedIn: options.staySignedIn !== false })
      saveProfileName(email, name)
      const me = await request('/auth/me')
      return { access_token: res.access_token, token_type: res.token_type, user: authUserToUi(me) }
    },
    forgot: async (payload) => request('/auth/password-reset/request', { method: 'POST', body: JSON.stringify({ email: payload?.email }) }),
    current: async () => {
      const token = readToken()
      if (!token) return { user: null }
      try {
        const me = await request('/auth/me')
        return { user: authUserToUi(me) }
      } catch (err) {
        if (err?.status === 401) writeToken('')
        throw err
      }
    },
    logout: async () => {
      writeToken('')
      // Clear local cache keys on logout
      Object.values(LOCAL_DATA_KEYS).forEach(key => localStorage.removeItem(key))
      localStorage.removeItem('pp.local.deleted')
      return { ok: true }
    },
  },
  passwords: {
    list: async () => {
      const local = getLocalItems('passwords')
      if (local.length > 0) return local
      const remote = (await request('/passwords')).map(passwordToUi)
      setLocalItems('passwords', remote)
      return remote
    },
    upsert: async (item) => {
      const local = getLocalItems('passwords')
      const now = new Date().toISOString()
      let updatedItem
      
      if (item.id) {
        updatedItem = { ...item, _lastModified: now, _dirty: true }
        const next = local.map(i => i.id === item.id ? updatedItem : i)
        setLocalItems('passwords', next)
      } else {
        updatedItem = { ...item, id: `local_${Date.now()}`, _lastModified: now, _dirty: true }
        setLocalItems('passwords', [...local, updatedItem])
      }
      return updatedItem
    },
    remove: async (id) => {
      const local = getLocalItems('passwords')
      const next = local.filter(i => i.id !== id)
      setLocalItems('passwords', next)
      if (!String(id).startsWith('local_')) {
        // Mark for deletion on server during next sync
        const deleted = readJson('pp.local.deleted', [])
        writeJson('pp.local.deleted', [...deleted, { id, kind: 'passwords' }])
      }
    },
  },
  notes: {
    list: async () => {
      const local = getLocalItems('notes')
      if (local.length > 0) return local
      const remote = (await request('/notes')).map(noteToUi)
      setLocalItems('notes', remote)
      return remote
    },
    upsert: async (item) => {
      const local = getLocalItems('notes')
      const now = new Date().toISOString()
      let updatedItem
      if (item.id) {
        updatedItem = { ...item, _lastModified: now, _dirty: true }
        setLocalItems('notes', local.map(i => i.id === item.id ? updatedItem : i))
      } else {
        updatedItem = { ...item, id: `local_${Date.now()}`, _lastModified: now, _dirty: true }
        setLocalItems('notes', [...local, updatedItem])
      }
      return updatedItem
    },
    remove: async (id) => {
      setLocalItems('notes', getLocalItems('notes').filter(i => i.id !== id))
      if (!String(id).startsWith('local_')) {
        const deleted = readJson('pp.local.deleted', [])
        writeJson('pp.local.deleted', [...deleted, { id, kind: 'notes' }])
      }
    },
    delete: async (id) => api.notes.remove(id),
    attachments: {
      list: async (noteId) => (await request(`/notes/${noteId}/attachments`)).map((item) => ({
        ...noteAttachmentToUi(item),
        previewUrl: toAbsoluteApiUrl(item.url),
      })),
      upload: async (noteId, file) => {
        let finalNoteId = noteId
        // If it's a local offline note, we MUST create it on the backend FIRST before uploading attachments
        // Otherwise the backend will reject with Validation Failed (422) since it expects an integer/UUID
        if (String(noteId).startsWith('local_')) {
          const item = getLocalItems('notes').find(i => i.id === noteId)
          if (!item) throw new Error('附着的本地笔记记录被意外丢失，拒绝上传！')
          
          const apiData = uiNoteToApi(item)
          const res = await request('/notes', { method: 'POST', body: JSON.stringify(apiData) })
          const uiRes = noteToUi(res)
          finalNoteId = uiRes.id
          
          const updatedLocal = getLocalItems('notes').map(i => i.id === noteId ? { ...uiRes, _dirty: false } : i)
          setLocalItems('notes', updatedLocal)
        }
        
        const formData = new FormData()
        formData.append('file', file)
        const res = await request(`/notes/${finalNoteId}/attachments`, { method: 'POST', body: formData })
        
        return {
          ...noteAttachmentToUi(res),
          previewUrl: toAbsoluteApiUrl(res.url),
          newNoteId: finalNoteId !== noteId ? finalNoteId : undefined
        }
      },
      remove: async (noteId, attachmentId) => request(`/notes/${noteId}/attachments/${attachmentId}`, { method: 'DELETE' }),
    },
  },
  todos: {
    list: async () => {
      const local = getLocalItems('todos')
      if (local.length > 0) return local
      const remote = (await request('/todos')).map(todoToUi)
      setLocalItems('todos', remote)
      return remote
    },
    upsert: async (item) => {
      const local = getLocalItems('todos')
      const now = new Date().toISOString()
      let updatedItem
      if (item.id) {
        updatedItem = { ...item, _lastModified: now, _dirty: true }
        setLocalItems('todos', local.map(i => i.id === item.id ? updatedItem : i))
      } else {
        updatedItem = { ...item, id: `local_${Date.now()}`, _lastModified: now, _dirty: true }
        setLocalItems('todos', [...local, updatedItem])
      }
      return updatedItem
    },
    remove: async (id) => {
      setLocalItems('todos', getLocalItems('todos').filter(i => i.id !== id))
      if (!String(id).startsWith('local_')) {
        const deleted = readJson('pp.local.deleted', [])
        writeJson('pp.local.deleted', [...deleted, { id, kind: 'todos' }])
      }
    },
  },
  folders: {
    list: async (kind) => {
      const local = getLocalItems('folders')
      const filtered = local.filter(f => !kind || f.kind === kind)
      if (filtered.length > 0) return filtered
      const url = kind ? `/folders?kind=${kind}` : '/folders'
      const remote = (await request(url)).map(f => ({ id: f.id, name: f.title, parentId: f.parent_id, type: 'folder', kind: f.kind, notebookId: f.notebook_id }))
      setLocalItems('folders', [...local, ...remote])
      return remote
    },
    upsert: async (item) => {
      const local = getLocalItems('folders')
      const now = new Date().toISOString()
      let updatedItem
      const base = { name: item.name || item.title, kind: item.kind, parentId: item.parentId || item.parent_id, notebookId: item.notebookId || item.notebook_id, type: 'folder' }
      
      if (item.id) {
        updatedItem = { ...item, ...base, _lastModified: now, _dirty: true }
        setLocalItems('folders', local.map(i => i.id === item.id ? updatedItem : i))
      } else {
        updatedItem = { ...base, id: `local_${Date.now()}`, _lastModified: now, _dirty: true }
        setLocalItems('folders', [...local, updatedItem])
      }
      return updatedItem
    },
    remove: async (id) => {
      setLocalItems('folders', getLocalItems('folders').filter(i => i.id !== id))
      if (!String(id).startsWith('local_')) {
        const deleted = readJson('pp.local.deleted', [])
        writeJson('pp.local.deleted', [...deleted, { id, kind: 'folders' }])
      }
    },
  },
  moveItem: async (module, itemId, folderId) => request(`/items/${module}/${itemId}/move`, { method: 'PATCH', body: JSON.stringify({ folder_id: folderId }) }),
  sync: {
    status: async () => {
      const remote = await request('/sync/pull')
      const localMeta = getSyncMeta()
      return { ...localMeta, remoteAvailable: true, remoteCounts: { 
        passwords: remote.password_entries.length,
        notes: remote.notes.length,
        todos: remote.todos.length
      }}
    },
    run: async ({ onConflict } = {}) => {
      const kinds = ['passwords', 'notes', 'todos', 'folders']
      const deleted = readJson('pp.local.deleted', [])
      const lastSync = getSyncMeta().lastSyncedAt
      
      // 0. Fetch remote state to compare
      const remoteAtStart = await request('/sync/pull')
      const remoteFolders = await request('/folders')
      const remoteMap = {
        passwords: new Map(remoteAtStart.password_entries.map(i => [i.id, i])),
        notes: new Map(remoteAtStart.notes.map(i => [i.id, i])),
        todos: new Map(remoteAtStart.todos.map(i => [i.id, i])),
        folders: new Map(remoteFolders.map(i => [i.id, i]))
      }
      
      // 1. Handle Deletions
      for (const item of deleted) {
        try { await request(`/${item.kind}/${item.id}`, { method: 'DELETE' }) } catch (e) { console.error('Delete failed', e) }
      }
      writeJson('pp.local.deleted', [])

      // 2. Push Dirty Items
      for (const kind of kinds) {
        const local = getLocalItems(kind)
        const dirty = local.filter(i => i._dirty)
        for (const item of dirty) {
          const isNew = String(item.id).startsWith('local_')
          
          // Conflict Detection (only for existing items)
          if (!isNew && lastSync) {
            const remoteItem = remoteMap[kind].get(item.id)
            if (remoteItem && remoteItem.updated_at > lastSync) {
              if (onConflict) {
                const choice = await onConflict({
                  kind,
                  item,
                  remote: kind === 'passwords' ? passwordToUi(remoteItem) : 
                          kind === 'notes' ? noteToUi(remoteItem) :
                          kind === 'todos' ? todoToUi(remoteItem) :
                          { id: remoteItem.id, name: remoteItem.title, parentId: remoteItem.parent_id, type: 'folder', kind: remoteItem.kind }
                })
                if (choice === 'remote') {
                  // Skip pushing, will be updated by final pull
                  continue
                }
                // choice === 'local' -> continue to push and overwrite remote
              }
            }
          }

          const apiData = kind === 'passwords' ? uiPasswordToApi(item) : 
                          kind === 'notes' ? uiNoteToApi(item) :
                          kind === 'todos' ? uiTodoToApi(item) :
                          { title: item.name, kind: item.kind, parent_id: item.parentId }
          
          let res
          try {
            if (isNew) {
              res = await request(`/${kind}`, { method: 'POST', body: JSON.stringify(apiData) })
            } else {
              res = await request(`/${kind}/${item.id}`, { method: 'PUT', body: JSON.stringify(apiData) })
            }
            const uiRes = kind === 'passwords' ? passwordToUi(res) : 
                          kind === 'notes' ? noteToUi(res) :
                          kind === 'todos' ? todoToUi(res) :
                          { id: res.id, name: res.title, parentId: res.parent_id, type: 'folder', kind: res.kind }
            
            const updatedLocal = getLocalItems(kind).map(i => i.id === item.id ? { ...uiRes, _dirty: false } : i)
            setLocalItems(kind, updatedLocal)
          } catch (err) {
            console.error(`Failed to push ${kind} item ${item.id}`, err)
          }
        }
      }

      // 3. Final Pull to refresh local cache
      const finalRemote = await request('/sync/pull')
      const finalFolders = await request('/folders')
      setLocalItems('passwords', finalRemote.password_entries.map(passwordToUi))
      setLocalItems('notes', finalRemote.notes.map(noteToUi))
      setLocalItems('todos', finalRemote.todos.map(todoToUi))
      setLocalItems('folders', finalFolders.map(f => ({ id: f.id, name: f.title, parentId: f.parent_id, type: 'folder', kind: f.kind })))

      const meta = { lastSyncedAt: new Date().toISOString(), status: '同步成功' }
      setSyncMeta(meta)
      return meta
    },
  },
  admin: {
    users: async () => (await request('/admin/users')).map(authUserToUi),
    toggleUser: async () => {
      throw new Error('当前后端未提供用户禁用/启用接口')
    },
    system: async () => adminConfigToUi(await request('/admin/config')),
    updateSystem: async (patch) => {
      const entries = adminConfigPatchToApi(patch)
      if (!entries.length) return adminConfigToUi(await request('/admin/config'))
      await Promise.all(entries.map((item) => request('/admin/config', { method: 'PUT', body: JSON.stringify(item) })))
      return adminConfigToUi(await request('/admin/config'))
    },
  },
}
