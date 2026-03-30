import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import * as Lucide from 'lucide-react'
import { Panel, FormGrid } from './ui/Panel'
import ContextMenu from './ContextMenu'
import { api } from '../api'

function genPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*?'
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

/* ─── 构建分组节点列表 ─── */
function buildFolderNodes(folders) {
  return folders.filter(f => f.kind === 'password').map(f => ({
    ...f, label: f.name || '未命名分组',
  }))
}

/* ─── 递归树节点 ─── */
function CategoryTreeNode({ node, level = 0, expanded, onToggle, selectedId, onSelect, onContextMenu, passwords, passwordForm, onItemContextMenu, onItemSelect, favorites = {} }) {
  const isExpanded = expanded.has(node.id)
  const isSelected = selectedId === node.id

  const myPasswords = useMemo(() => passwords.filter(p => {
    const cat = (p.category || '').trim()
    return cat === node.label || cat === node.name || cat === node.id
  }), [passwords, node.id, node.label, node.name])

  return (
    <div className="cat-tree-group">
      <div
        className={`cat-tree-folder${isSelected ? ' selected' : ''}`}
        style={{ paddingLeft: level * 14 + 10 }}
        onClick={() => { onToggle(node.id); onSelect(node) }}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onContextMenu(e, node) }}
      >
        <span className="cat-tree-chevron">
          {isExpanded ? <Lucide.ChevronDown size={12} /> : <Lucide.ChevronRight size={12} />}
        </span>
        <span className="cat-tree-icon">
          {isExpanded ? <Lucide.FolderOpen size={15} /> : <Lucide.Folder size={15} />}
        </span>
        <span className="cat-tree-label truncate">{node.label || node.name}</span>
        {myPasswords.length > 0 && <span className="cat-tree-badge">{myPasswords.length}</span>}
      </div>

      {isExpanded && (
        <div className="cat-tree-items">
          {myPasswords.length === 0 && (
            <div className="cat-tree-empty" style={{ paddingLeft: (level + 1) * 14 + 22 }}>暂无条目</div>
          )}
          {myPasswords.map(item => (
            <div
              key={item.id}
              className={`cat-item-row${passwordForm?.id === item.id ? ' active' : ''}`}
              style={{ paddingLeft: (level + 1) * 14 + 22 }}
              onClick={() => onItemSelect(item)}
              onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onItemContextMenu(e, item) }}
            >
              <span className="cat-item-icon"><Lucide.KeyRound size={14} /></span>
              <span className="cat-item-content">
                <span className="cat-item-name truncate">
                  {favorites[item.id] && <Lucide.Star size={12} fill="var(--color-warn)" color="var(--color-warn)" style={{marginRight: 6, display: 'inline-block', verticalAlign: '-1.5px'}}/>}
                  {item.name}
                </span>
                <span className="cat-item-sub truncate">{item.account}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ─── 未分类节点 ─── */
function UncategorizedNode({ passwords, expanded, onToggle, passwordForm, onItemSelect, onItemContextMenu, folders, favorites = {} }) {
  const isExpanded = expanded.has('__uncat__')
  const folderLabels = new Set(folders.filter(f => f.kind === 'password').flatMap(f => [f.name, f.id].filter(Boolean)))

  const uncategorized = useMemo(() => passwords.filter(p => {
    const cat = (p.category || '').trim()
    return !cat || cat === '默认' || (!folderLabels.has(cat) && (cat === '未分类' || cat === '默认' || !cat))
  }), [passwords, folderLabels])

  if (uncategorized.length === 0) return null

  return (
    <div className="cat-tree-group">
      <div className="cat-tree-folder" style={{ paddingLeft: 10 }} onClick={() => onToggle('__uncat__')}>
        <span className="cat-tree-chevron">
          {isExpanded ? <Lucide.ChevronDown size={12} /> : <Lucide.ChevronRight size={12} />}
        </span>
        <span className="cat-tree-icon"><Lucide.Inbox size={15} /></span>
        <span className="cat-tree-label">未分类</span>
        <span className="cat-tree-badge">{uncategorized.length}</span>
      </div>
      {isExpanded && uncategorized.map(item => (
        <div
          key={item.id}
          className={`cat-item-row${passwordForm?.id === item.id ? ' active' : ''}`}
          style={{ paddingLeft: 22 + 14 }}
          onClick={() => onItemSelect(item)}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onItemContextMenu(e, item) }}
        >
          <span className="cat-item-icon"><Lucide.KeyRound size={14} /></span>
          <span className="cat-item-content">
            <span className="cat-item-name truncate">
              {favorites[item.id] && <Lucide.Star size={12} fill="var(--color-warn)" color="var(--color-warn)" style={{marginRight: 6, display: 'inline-block', verticalAlign: '-1.5px'}}/>}
              {item.name}
            </span>
            <span className="cat-item-sub truncate">{item.account}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

/* ─── Main ─── */
export function PasswordPage({
  passwords, folders, setFolders, passwordPager, setPasswordPager, passwordForm, setPasswordForm,
  busy, notify, savePassword, removeItem, copyAccountAndPassword, confirmDialog, promptDialog
}) {
  const [showPassword, setShowPassword] = useState(false)
  const [contextMenu, setContextMenu] = useState(null)
  const [expanded, setExpanded] = useState(new Set())
  const [search, setSearch] = useState('')
  const [favoriteMeta, setFavoriteMeta] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp.password.favorites') || '{}') } catch { return {} }
  })
  useEffect(() => { localStorage.setItem('pp.password.favorites', JSON.stringify(favoriteMeta)) }, [favoriteMeta])

  const folderNodes = useMemo(() => buildFolderNodes(folders), [folders])

  const searchedPasswords = useMemo(() => {
    if (!search.trim()) return passwords
    const q = search.trim().toLowerCase()
    return passwords.filter(p => [p.name, p.account, p.website, p.note, p.category].join(' ').toLowerCase().includes(q))
  }, [passwords, search])

  const toggleExpand = useCallback((id) => {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }, [])

  /* ─ 右键：分类节点 ─ */
  const handleFolderContextMenu = (e, node) => {
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        {
          label: '新建子分组', icon: Lucide.FolderPlus, onClick: async () => {
            const name = await promptDialog({ title: '新建子分组', message: '请输入子分组名称', defaultValue: '新分组', confirmText: '创建' })
            if (!name) return
            try {
              const res = await api.folders.upsert({ title: name, name, kind: 'password', parentId: node.id })
              setFolders(prev => [...prev, res]); notify('已创建子分组', 'success')
            } catch (err) { notify('创建失败: ' + err.message, 'error') }
          }
        },
        {
          label: '重命名', icon: Lucide.Edit3, onClick: async () => {
            const newName = await promptDialog({ title: '重命名分组', message: '请输入新名称', defaultValue: node.label || node.name, confirmText: '确认' })
            if (!newName || newName === (node.label || node.name)) return
            try {
              const res = await api.folders.upsert({ id: node.id, title: newName, name: newName, kind: 'password' })
              setFolders(prev => prev.map(f => f.id === node.id ? { ...f, ...res, name: newName } : f))
              notify('已重命名', 'success')
            } catch (err) { notify('重命名失败: ' + err.message, 'error') }
          }
        },
        { divider: true },
        {
          label: '删除分组', icon: Lucide.Trash2, danger: true, onClick: async () => {
            if (!await confirmDialog({ title: '确定删除分组？', message: '组内账号将变为未分类，此操作不可撤销。', danger: true })) return
            await api.folders.remove(node.id)
            setFolders(prev => prev.filter(f => f.id !== node.id))
            notify('已删除分组', 'success')
          }
        },
      ]
    })
  }

  /* ─ 右键：密码条目 ─ */
  const handleItemContextMenu = (e, item) => {
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        { label: '复制账号+密码', icon: Lucide.Copy, onClick: () => copyAccountAndPassword(item) },
        { label: '查看 / 编辑', icon: Lucide.Eye, onClick: () => setPasswordForm(item) },
        {
          label: favoriteMeta[item.id] ? '取消收藏' : '设为收藏', icon: Lucide.Star, onClick: () => {
            setFavoriteMeta(prev => ({ ...prev, [item.id]: !prev[item.id] }))
            notify(favoriteMeta[item.id] ? '已取消收藏' : '已收藏', 'success')
          }
        },
        { divider: true },
        { label: '删除账号', icon: Lucide.Trash2, danger: true, onClick: () => removeItem('passwords', item.id) },
      ]
    })
  }

  /* ─ 右键：空白区域 ─ */
  const handlePanelContextMenu = (e) => {
    if (e.target !== e.currentTarget) return
    e.preventDefault()
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        {
          label: '新建顶层分组', icon: Lucide.FolderPlus, onClick: async () => {
            const name = await promptDialog({ title: '新建分组', message: '请输入分组名称', defaultValue: '新分组', confirmText: '创建' })
            if (!name) return
            try {
              const res = await api.folders.upsert({ title: name, name, kind: 'password', parentId: null })
              setFolders(prev => [...prev, res]); notify('已创建分组', 'success')
            } catch (err) { notify('创建失败: ' + err.message, 'error') }
          }
        },
        {
          label: '新增密码条目', icon: Lucide.Plus, onClick: () =>
            setPasswordForm({ id: '', name: '', account: '', password: '', website: '', category: '默认', note: '' })
        },
      ]
    })
  }

  /* ─ 创建顶层分组 ─ */
  const createTopFolder = async () => {
    const name = await promptDialog({ title: '新建分组', message: '请输入分组名称', defaultValue: '新分组', confirmText: '创建' })
    if (!name) return
    try {
      const res = await api.folders.upsert({ title: name, name, kind: 'password', parentId: null })
      setFolders(prev => [...prev, res])
      setExpanded(prev => new Set([...prev, res.id]))
      notify('已创建分组', 'success')
    } catch (err) { notify('创建失败: ' + err.message, 'error') }
  }

  return (
    <div className="password-page-view" style={{ display: 'flex', height: '100%', width: '100%' }}>

      {/* ── 左侧合并面板 ── */}
      <div className="cat-list-panel" onContextMenu={handlePanelContextMenu}>
        <div className="cat-list-header">
          <div className="cat-list-search-box">
            <Lucide.Search size={14} className="cat-search-icon" />
            <input className="cat-search-input" placeholder="搜索账号..." value={search} onChange={e => setSearch(e.target.value)} />
            {search && <button className="cat-search-clear" onClick={() => setSearch('')}><Lucide.X size={12} /></button>}
          </div>
        </div>

        {search.trim() ? (
          <div className="cat-search-results">
            <div className="cat-search-hint">共 {searchedPasswords.length} 条结果</div>
            {searchedPasswords.length === 0 && <div className="cat-empty-tip">未找到匹配项</div>}
            {searchedPasswords.map(item => (
              <div key={item.id} className={`cat-item-row${passwordForm?.id === item.id ? ' active' : ''}`}
                style={{ paddingLeft: 12 }}
                onClick={() => setPasswordForm(item)}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); handleItemContextMenu(e, item) }}>
                <span className="cat-item-icon"><Lucide.KeyRound size={14} /></span>
                <span className="cat-item-content">
                  <span className="cat-item-name truncate">
                    {favoriteMeta[item.id] && <Lucide.Star size={12} fill="var(--color-warn)" color="var(--color-warn)" style={{marginRight: 6, display: 'inline-block', verticalAlign: '-1.5px'}}/>}
                    {item.name}
                  </span>
                  <span className="cat-item-sub truncate">{item.account}</span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="cat-tree-scroll" onContextMenu={handlePanelContextMenu}>
            {/* 全部条目快捷 */}
            <div className={`cat-tree-folder${!passwordPager.category ? ' selected' : ''}`} style={{ paddingLeft: 10 }}
              onClick={() => setPasswordPager(p => ({ ...p, category: '', page: 1 }))}>
              <span className="cat-tree-chevron" style={{ width: 16 }} />
              <span className="cat-tree-icon"><Lucide.LayoutList size={15} /></span>
              <span className="cat-tree-label">全部条目</span>
              <span className="cat-tree-badge">{passwords.length}</span>
            </div>

            {folderNodes.map(node => (
              <CategoryTreeNode key={node.id} node={node} level={0} expanded={expanded} onToggle={toggleExpand}
                selectedId={passwordPager.category}
                onSelect={n => setPasswordPager(p => ({ ...p, category: n.id, page: 1 }))}
                onContextMenu={handleFolderContextMenu}
                passwords={searchedPasswords} passwordForm={passwordForm}
                onItemSelect={setPasswordForm} onItemContextMenu={handleItemContextMenu}
                favorites={favoriteMeta}
              />
            ))}

            <UncategorizedNode passwords={searchedPasswords} expanded={expanded} onToggle={toggleExpand}
              passwordForm={passwordForm} onItemSelect={setPasswordForm}
              onItemContextMenu={handleItemContextMenu} folders={folders} favorites={favoriteMeta}
            />

            {folderNodes.length === 0 && passwords.length === 0 && (
              <div className="cat-empty-tip">右键面板或点击下方按钮新建分组</div>
            )}
          </div>
        )}

        <div className="cat-list-footer">
          <button className="cat-footer-btn" onClick={createTopFolder}>
            <Lucide.FolderPlus size={15} /><span>新建分组</span>
          </button>
          <button className="cat-footer-btn primary"
            onClick={() => setPasswordForm({ id: '', name: '', account: '', password: '', website: '', category: '默认', note: '' })}>
            <Lucide.Plus size={15} /><span>新建条目</span>
          </button>
        </div>
      </div>

      {/* ── 右侧编辑器 ── */}
      <main className="detail-panel" style={{ flex: 1, padding: 'var(--space-2xl)', background: 'var(--color-bg)', overflowY: 'auto' }}>
        <div style={{ maxWidth: 840, margin: '0 auto', width: '100%' }}>
          <div className="premium-form-card">
            <header style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 'var(--space-2xl)' }}>
              <div style={{ width: 56, height: 56, borderRadius: 'var(--radius-xl)', background: 'var(--color-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 16px rgba(45,55,72,0.15)' }}>
                {passwordForm.id ? <Lucide.Fingerprint size={28} /> : <Lucide.Key size={28} />}
              </div>
              <div>
                <h2 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, color: 'var(--color-heading)' }}>
                  {passwordForm.id ? '管理保密凭证' : '创建全新凭证'}
                </h2>
                <p style={{ color: 'var(--color-text-muted)', margin: '6px 0 0 0', fontSize: '0.95rem' }}>
                  您的所有密码数据均已在本地进行了军工级加密处理。
                </p>
              </div>
            </header>

            <form onSubmit={e => { e.preventDefault(); savePassword(); }}>
              <FormGrid columns={2}>
                <div className="form-field" style={{ gridColumn: 'span 2' }}>
                  <label className="field-label"><Lucide.Hash size={16} color="var(--color-primary)" /> 凭证档案名称</label>
                  <input placeholder="例如：GitHub 开发者账号, 招商银行..." value={passwordForm.name || ''}
                    onChange={e => setPasswordForm({ ...passwordForm, name: e.target.value })}
                    style={{ fontSize: '1.1rem', fontWeight: 700 }} required />
                </div>

                <div className="form-field">
                  <label className="field-label"><Lucide.User size={16} color="var(--color-primary)" /> 登录主账户名 或 邮箱</label>
                  <input placeholder="例如：user@example.com" value={passwordForm.account || ''} onChange={e => setPasswordForm({ ...passwordForm, account: e.target.value })} required />
                </div>

                <div className="form-field">
                  <label className="field-label"><Lucide.Lock size={16} color="var(--color-primary)" /> 高强度密码</label>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <input type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={passwordForm.password || ''}
                      onChange={e => setPasswordForm({ ...passwordForm, password: e.target.value })}
                      style={{ flex: 1, fontFamily: 'monospace', fontSize: '1.05rem', letterSpacing: showPassword ? 'normal' : '2px' }} required />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      style={{ width: 48, borderRadius: 'var(--radius-lg)', border: '2px solid var(--color-border)', background: 'var(--color-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s', flexShrink: 0 }}>
                      {showPassword ? <Lucide.EyeOff size={18} color="var(--color-text-muted)" /> : <Lucide.Eye size={18} color="var(--color-text-muted)" />}
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => setPasswordForm({ ...passwordForm, password: genPassword() })}
                      style={{ whiteSpace: 'nowrap', padding: '0 16px', borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Lucide.Zap size={16} color="var(--color-cta)" /> 生成
                    </button>
                  </div>
                </div>

                <div className="form-field">
                  <label className="field-label"><Lucide.Globe size={16} color="var(--color-primary)" /> 地址 URI 或 所属系统</label>
                  <input placeholder="https://..." value={passwordForm.website || ''}
                    onChange={e => setPasswordForm({ ...passwordForm, website: e.target.value })} />
                </div>

                <div className="form-field">
                  <label className="field-label"><Lucide.Folder size={16} color="var(--color-primary)" /> 资料夹或分组</label>
                  <input placeholder="输入标签名进行归类..." value={passwordForm.category || ''}
                    onChange={e => setPasswordForm({ ...passwordForm, category: e.target.value })} />
                </div>

                <div className="form-field" style={{ gridColumn: 'span 2' }}>
                  <label className="field-label"><Lucide.AlignLeft size={16} color="var(--color-primary)" /> 私密备忘录（选填）</label>
                  <textarea rows={4} placeholder="此账号的安全恢复码、动态口令秘钥或补充信息可以记录在这里..." value={passwordForm.note || ''}
                    onChange={e => setPasswordForm({ ...passwordForm, note: e.target.value })}
                    style={{ resize: 'vertical', lineHeight: 1.6 }} />
                </div>
              </FormGrid>

              {/* 底部操作区 */}
              <div style={{ display: 'flex', gap: 16, marginTop: 'var(--space-xl)', paddingTop: 'var(--space-2xl)', borderTop: '2px dashed var(--color-border)', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 12 }}>
                  {passwordForm.id && (
                    <>
                      <button type="button" className="btn-secondary" onClick={() => copyAccountAndPassword(passwordForm)}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                        <Lucide.Copy size={16} /> 一键复制账号密码
                      </button>
                      <button type="button" className="btn-secondary" style={{ color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, background: 'rgba(239, 68, 68, 0.05)', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                        onClick={() => removeItem('passwords', passwordForm.id)}>
                        <Lucide.Trash2 size={16} /> 永久粉碎
                      </button>
                    </>
                  )}
                </div>
                <button type="submit" className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 36px', fontSize: '1.1rem', fontWeight: 800, borderRadius: 'var(--radius-xl)' }} disabled={busy !== ''}>
                  {busy === 'password' ? <Lucide.Loader2 className="spin" size={20} /> : <Lucide.Save size={20} />}
                  {passwordForm.id ? '保存档案库' : '创建安全凭证'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>


      {contextMenu && (
        <ContextMenu x={contextMenu.x} y={contextMenu.y} options={contextMenu.options} onClose={() => setContextMenu(null)} />
      )}
    </div>
  )
}
