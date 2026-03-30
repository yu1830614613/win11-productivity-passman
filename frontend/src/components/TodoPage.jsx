import React, { useState, useMemo, useCallback, useEffect } from 'react'
import * as Lucide from 'lucide-react'
import { Panel, FormGrid } from './ui/Panel'
import ContextMenu from './ContextMenu'
import { api } from '../api'

/* ─── 递归待办文件夹节点 ─── */
function TodoFolderNode({ node, level = 0, expanded, onToggle, onSelect, selectedId, onContextMenu, todos, todoForm, onItemSelect, onItemContextMenu, favorites = {} }) {
  const isExpanded = expanded.has(node.id)
  const isSelected = selectedId === node.id

  const myTodos = useMemo(() => todos.filter(t => {
    const tags = t.tags || []
    return tags.some(tag => tag === `fd:${node.id}`) || t.category === node.id || t.category === node.name
  }), [todos, node.id, node.name])

  return (
    <div className="cat-tree-group">
      <div className={`cat-tree-folder${isSelected ? ' selected' : ''}`} style={{ paddingLeft: level * 14 + 10 }}
        onClick={() => { onToggle(node.id); onSelect(node) }}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onContextMenu(e, node) }}>
        <span className="cat-tree-chevron">
          {isExpanded ? <Lucide.ChevronDown size={12} /> : <Lucide.ChevronRight size={12} />}
        </span>
        <span className="cat-tree-icon">
          {isExpanded ? <Lucide.FolderOpen size={15} /> : <Lucide.Folder size={15} />}
        </span>
        <span className="cat-tree-label truncate">{node.name || node.title || '未命名'}</span>
        {myTodos.length > 0 && <span className="cat-tree-badge">{myTodos.length}</span>}
      </div>

      {isExpanded && (
        <div className="cat-tree-items">
          {myTodos.length === 0 && (
            <div className="cat-tree-empty" style={{ paddingLeft: (level + 1) * 14 + 22 }}>暂无任务</div>
          )}
          {myTodos.map(item => (
            <div key={item.id} className={`cat-item-row${todoForm?.id === item.id ? ' active' : ''}`}
              style={{ paddingLeft: (level + 1) * 14 + 22, opacity: item.completed ? 0.55 : 1 }}
              onClick={() => onItemSelect(item)}
              onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onItemContextMenu(e, item) }}>
              <span className="cat-item-icon" style={{ color: item.completed ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                {item.completed ? <Lucide.CheckCircle2 size={14} /> : <Lucide.Circle size={14} />}
              </span>
              <span className="cat-item-content">
                <span className="cat-item-name truncate" style={{ textDecoration: item.completed ? 'line-through' : 'none' }}>
                  {favorites[item.id] && <Lucide.Star size={12} fill="var(--color-warn)" color="var(--color-warn)" style={{marginRight: 6, display: 'inline-block', verticalAlign: '-1.5px'}}/>}
                  {item.title}
                </span>
                {item.deadline && <span className="cat-item-sub">{item.deadline}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ─── 未分类任务节点 ─── */
function UncategorizedTodoNode({ todos, expanded, onToggle, todoForm, onItemSelect, onItemContextMenu, folders, favorites = {} }) {
  const isExpanded = expanded.has('__todo_uncat__')
  const categorizedIds = new Set(folders.filter(f => f.kind === 'todo').map(f => f.id))

  const uncategorized = useMemo(() => todos.filter(t => {
    const tags = t.tags || []
    return !tags.some(tag => tag.startsWith('fd:') && categorizedIds.has(tag.slice(3))) && !categorizedIds.has(t.category)
  }), [todos, categorizedIds])

  if (uncategorized.length === 0) return null

  return (
    <div className="cat-tree-group">
      <div className="cat-tree-folder" style={{ paddingLeft: 10 }} onClick={() => onToggle('__todo_uncat__')}>
        <span className="cat-tree-chevron">
          {isExpanded ? <Lucide.ChevronDown size={12} /> : <Lucide.ChevronRight size={12} />}
        </span>
        <span className="cat-tree-icon"><Lucide.Inbox size={15} /></span>
        <span className="cat-tree-label">未分类</span>
        <span className="cat-tree-badge">{uncategorized.length}</span>
      </div>
      {isExpanded && uncategorized.map(item => (
        <div key={item.id} className={`cat-item-row${todoForm?.id === item.id ? ' active' : ''}`}
          style={{ paddingLeft: 22 + 14, opacity: item.completed ? 0.55 : 1 }}
          onClick={() => onItemSelect(item)}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onItemContextMenu(e, item) }}>
          <span className="cat-item-icon" style={{ color: item.completed ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
            {item.completed ? <Lucide.CheckCircle2 size={14} /> : <Lucide.Circle size={14} />}
          </span>
          <span className="cat-item-content">
            <span className="cat-item-name truncate" style={{ textDecoration: item.completed ? 'line-through' : 'none' }}>
              {favorites[item.id] && <Lucide.Star size={12} fill="var(--color-warn)" color="var(--color-warn)" style={{marginRight: 6, display: 'inline-block', verticalAlign: '-1.5px'}}/>}
              {item.title}
            </span>
            {item.deadline && <span className="cat-item-sub">{item.deadline}</span>}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ─── Main ─── */
export function TodoPage({
  todos, folders, setFolders, todoForm, setTodoForm,
  busy, notify, saveTodo, removeItem, toggleTodo, confirmDialog, promptDialog
}) {
  const [contextMenu, setContextMenu] = useState(null)
  const [expanded, setExpanded] = useState(new Set())
  const [search, setSearch] = useState('')
  const [favoriteMeta, setFavoriteMeta] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp.todo.favorites') || '{}') } catch { return {} }
  })
  useEffect(() => { localStorage.setItem('pp.todo.favorites', JSON.stringify(favoriteMeta)) }, [favoriteMeta])

  const folderNodes = useMemo(() => folders.filter(f => f.kind === 'todo'), [folders])

  const searchedTodos = useMemo(() => {
    if (!search.trim()) return todos
    const q = search.trim().toLowerCase()
    return todos.filter(t => [t.title, t.description, t.deadline].join(' ').toLowerCase().includes(q))
  }, [todos, search])

  const toggleExpand = useCallback((id) => {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }, [])

  /* ─ 右键：文件夹 ─ */
  const handleFolderContextMenu = (e, node) => {
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        {
          label: '新建子清单', icon: Lucide.PlusCircle, onClick: async () => {
            const name = await promptDialog({ title: '新建子清单', message: '请输入子清单名称', defaultValue: '新任务集', confirmText: '创建' })
            if (!name) return
            try {
              const res = await api.folders.upsert({ title: name, name, kind: 'todo', parentId: node.id })
              setFolders(prev => [...prev, res]); notify('已创建子清单', 'success')
            } catch (err) { notify('创建失败: ' + err.message, 'error') }
          }
        },
        {
          label: '重命名', icon: Lucide.Edit3, onClick: async () => {
            const newName = await promptDialog({ title: '重命名清单', message: '请输入新清单名称', defaultValue: node.name || node.title, confirmText: '确认' })
            if (!newName || newName === (node.name || node.title)) return
            try {
              const res = await api.folders.upsert({ id: node.id, title: newName, name: newName, kind: 'todo' })
              setFolders(prev => prev.map(f => f.id === node.id ? { ...f, ...res, name: newName } : f))
              notify('已重命名', 'success')
            } catch (err) { notify('重命名失败: ' + err.message, 'error') }
          }
        },
        { divider: true },
        {
          label: '删除清单', icon: Lucide.Trash2, danger: true, onClick: async () => {
            if (!await confirmDialog({ title: '删除清单', message: '确认删除？清单内任务将变为未分类。', danger: true })) return
            await api.folders.remove(node.id)
            setFolders(prev => prev.filter(f => f.id !== node.id))
            notify('已删除清单', 'success')
          }
        },
      ]
    })
  }

  /* ─ 右键：任务条目 ─ */
  const handleTodoContextMenu = (e, item) => {
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        { label: item.completed ? '设为未完成' : '设为已完成', icon: item.completed ? Lucide.Circle : Lucide.CheckCircle2, onClick: () => toggleTodo(item) },
        { label: '编辑详情', icon: Lucide.Edit2, onClick: () => setTodoForm(item) },
        {
          label: favoriteMeta[item.id] ? '取消收藏' : '设为收藏', icon: Lucide.Star, onClick: () => {
            setFavoriteMeta(prev => ({ ...prev, [item.id]: !prev[item.id] }))
            notify(favoriteMeta[item.id] ? '已取消收藏' : '已收藏', 'success')
          }
        },
        { divider: true },
        { label: '删除任务', icon: Lucide.Trash2, danger: true, onClick: () => removeItem('todos', item.id) },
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
          label: '新建顶层清单', icon: Lucide.FolderPlus, onClick: async () => {
            const name = await promptDialog({ title: '新建清单', message: '请输入清单名称', defaultValue: '新清单', confirmText: '创建' })
            if (!name) return
            try {
              const res = await api.folders.upsert({ title: name, name, kind: 'todo', parentId: null })
              setFolders(prev => [...prev, res]); notify('已创建清单', 'success')
            } catch (err) { notify('创建失败: ' + err.message, 'error') }
          }
        },
        {
          label: '新建任务', icon: Lucide.Plus, onClick: () =>
            setTodoForm({ id: '', title: '', deadline: '', remindAt: '', completed: false, description: '' })
        },
      ]
    })
  }

  const createTopFolder = async () => {
    const name = await promptDialog({ title: '新建清单', message: '请输入清单名称', defaultValue: '新清单', confirmText: '创建' })
    if (!name) return
    try {
      const res = await api.folders.upsert({ title: name, name, kind: 'todo', parentId: null })
      setFolders(prev => [...prev, res])
      setExpanded(prev => new Set([...prev, res.id]))
      notify('已创建清单', 'success')
    } catch (err) { notify('创建失败: ' + err.message, 'error') }
  }

  return (
    <div className="todo-page-view" style={{ display: 'flex', height: '100%', width: '100%' }}>

      {/* ── 左侧合并面板 ── */}
      <div className="cat-list-panel" onContextMenu={handlePanelContextMenu}>
        <div className="cat-list-header">
          <div className="cat-list-search-box">
            <Lucide.Search size={14} className="cat-search-icon" />
            <input className="cat-search-input" placeholder="搜索任务..." value={search} onChange={e => setSearch(e.target.value)} />
            {search && <button className="cat-search-clear" onClick={() => setSearch('')}><Lucide.X size={12} /></button>}
          </div>
        </div>

        {search.trim() ? (
          <div className="cat-search-results">
            <div className="cat-search-hint">共 {searchedTodos.length} 条结果</div>
            {searchedTodos.length === 0 && <div className="cat-empty-tip">未找到匹配项</div>}
            {searchedTodos.map(item => (
              <div key={item.id} className={`cat-item-row${todoForm?.id === item.id ? ' active' : ''}`}
                style={{ paddingLeft: 12, opacity: item.completed ? 0.55 : 1 }}
                onClick={() => setTodoForm(item)}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); handleTodoContextMenu(e, item) }}>
                <span className="cat-item-icon" style={{ color: item.completed ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                  {item.completed ? <Lucide.CheckCircle2 size={14} /> : <Lucide.Circle size={14} />}
                </span>
                <span className="cat-item-content">
                  <span className="cat-item-name truncate" style={{ textDecoration: item.completed ? 'line-through' : 'none' }}>
                    {favoriteMeta[item.id] && <Lucide.Star size={12} fill="var(--color-warn)" color="var(--color-warn)" style={{marginRight: 6, display: 'inline-block', verticalAlign: '-1.5px'}}/>}
                    {item.title}
                  </span>
                  {item.deadline && <span className="cat-item-sub">{item.deadline}</span>}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="cat-tree-scroll" onContextMenu={handlePanelContextMenu}>
            <div className={`cat-tree-folder`} style={{ paddingLeft: 10 }}
              onClick={() => setTodoForm({ id: '', title: '', deadline: '', remindAt: '', completed: false, description: '' })}>
              <span className="cat-tree-chevron" style={{ width: 16 }} />
              <span className="cat-tree-icon"><Lucide.LayoutList size={15} /></span>
              <span className="cat-tree-label">全部任务</span>
              <span className="cat-tree-badge">{todos.length}</span>
            </div>

            {folderNodes.map(node => (
              <TodoFolderNode key={node.id} node={node} level={0} expanded={expanded} onToggle={toggleExpand}
                selectedId={null}
                onSelect={() => { }}
                onContextMenu={handleFolderContextMenu}
                todos={searchedTodos} todoForm={todoForm}
                onItemSelect={setTodoForm} onItemContextMenu={handleTodoContextMenu}
                favorites={favoriteMeta}
              />
            ))}

            <UncategorizedTodoNode todos={searchedTodos} expanded={expanded} onToggle={toggleExpand}
              todoForm={todoForm} onItemSelect={setTodoForm} onItemContextMenu={handleTodoContextMenu} folders={folders} favorites={favoriteMeta} />

            {folderNodes.length === 0 && todos.length === 0 && (
              <div className="cat-empty-tip">右键面板或点击下方按钮新建清单</div>
            )}
          </div>
        )}

        <div className="cat-list-footer">
          <button className="cat-footer-btn" onClick={createTopFolder}>
            <Lucide.FolderPlus size={15} /><span>新建清单</span>
          </button>
          <button className="cat-footer-btn primary"
            onClick={() => setTodoForm({ id: '', title: '', deadline: '', remindAt: '', completed: false, description: '' })}>
            <Lucide.Plus size={15} /><span>新建任务</span>
          </button>
        </div>
      </div>

      {/* ── 右侧编辑器 ── */}
      <main className="detail-panel" style={{ flex: 1, padding: 'var(--space-2xl)', background: 'var(--color-bg)', overflowY: 'auto' }}>
        <div style={{ maxWidth: 840, margin: '0 auto', width: '100%' }}>
          <div className="premium-form-card">
            <header style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 'var(--space-2xl)' }}>
              <div style={{ width: 56, height: 56, borderRadius: 'var(--radius-xl)', background: 'var(--color-cta)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 16px rgba(217, 119, 6, 0.15)' }}>
                {todoForm.id ? <Lucide.List size={28} /> : <Lucide.CheckSquare size={28} />}
              </div>
              <div>
                <h2 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, color: 'var(--color-heading)' }}>
                  {todoForm.id ? '追溯与更新行动项' : '编排新的核心任务'}
                </h2>
                <p style={{ color: 'var(--color-text-muted)', margin: '6px 0 0 0', fontSize: '0.95rem' }}>
                  明确您的执行路径。添加倒数截止日期让效率翻倍。
                </p>
              </div>
            </header>

            <form onSubmit={e => { e.preventDefault(); saveTodo(); }}>
              <FormGrid columns={1}>
                <div className="form-field">
                  <label className="field-label"><Lucide.Hash size={16} color="var(--color-cta)" /> 主体行动描述</label>
                  <input placeholder="一句话描述：明天早上 10:00 前完成季度财报..." value={todoForm.title || ''} onChange={e => setTodoForm({ ...todoForm, title: e.target.value })}
                    style={{ fontSize: '1.15rem', fontWeight: 700, padding: '16px 20px', background: '#fff' }} required />
                </div>

                <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                  <div className="form-field" style={{ flex: 1, minWidth: 200 }}>
                    <label className="field-label"><Lucide.Calendar size={16} color="var(--color-cta)" /> 截止日期</label>
                    <input type="date" value={todoForm.deadline || ''} onChange={e => setTodoForm({ ...todoForm, deadline: e.target.value })} 
                      style={{ cursor: 'pointer', fontFamily: 'monospace', fontWeight: 600 }} />
                  </div>
                  <div className="form-field" style={{ flex: 1, minWidth: 200 }}>
                    <label className="field-label"><Lucide.Bell size={16} color="var(--color-cta)" /> 到期提醒时刻 (选填)</label>
                    <input type="time" value={todoForm.remindAt || ''} onChange={e => setTodoForm({ ...todoForm, remindAt: e.target.value })} 
                      style={{ cursor: 'pointer', fontFamily: 'monospace', fontWeight: 600 }} />
                  </div>
                </div>

                <div className="form-field">
                  <label className="field-label"><Lucide.AlignLeft size={16} color="var(--color-cta)" /> 行动拆解或背景资料</label>
                  <textarea rows={6} placeholder="将这个复杂的任务拆解为具体的行动步骤，或是备注任何相关链接与资料..." value={todoForm.description || ''} onChange={e => setTodoForm({ ...todoForm, description: e.target.value })}
                    style={{ resize: 'vertical', lineHeight: 1.6 }} />
                </div>
              </FormGrid>

              {/* 底部操作区 */}
              <div style={{ display: 'flex', gap: 16, marginTop: 'var(--space-xl)', paddingTop: 'var(--space-2xl)', borderTop: '2px dashed var(--color-border)', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 12 }}>
                  {todoForm.id && (
                    <>
                      <button type="button" className={`btn-secondary`} onClick={() => toggleTodo(todoForm)}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: todoForm.completed ? 'var(--color-success)' : 'inherit', borderColor: todoForm.completed ? 'var(--color-success)' : undefined, background: todoForm.completed ? '#ECFDF5' : undefined }}>
                        {todoForm.completed ? <Lucide.CheckCircle2 size={18} /> : <Lucide.Circle size={18} />}
                        {todoForm.completed ? '已达成目标任务' : '标记为已完成'}
                      </button>
                      <button type="button" className="btn-secondary" style={{ color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, background: 'rgba(239, 68, 68, 0.05)', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                        onClick={() => removeItem('todos', todoForm.id)}>
                        <Lucide.Trash2 size={16} /> 放进废纸篓
                      </button>
                    </>
                  )}
                </div>
                <button type="submit" className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 36px', fontSize: '1.1rem', fontWeight: 800, borderRadius: 'var(--radius-xl)' }} disabled={busy !== ''}>
                  {busy === 'todo' ? <Lucide.Loader2 className="spin" size={20} /> : <Lucide.Flag size={20} />}
                  {todoForm.id ? '记录任务进展' : '登记新行动'}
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
