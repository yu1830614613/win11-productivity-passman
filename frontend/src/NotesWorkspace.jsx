import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import * as Lucide from 'lucide-react'
import { api } from './api'
import MarkdownNoteEditor from './MarkdownNoteEditor'
import ContextMenu from './components/ContextMenu'

const DEFAULT_NOTEBOOK_ID = 'nb_default'
const NOTE_STORAGE_PREFIX = 'pp.notes.workspace:'

const emptyWorkspace = () => ({
  notebooks: [{ id: DEFAULT_NOTEBOOK_ID, name: '默认笔记本', folders: [] }],
  trash: [],
  noteMeta: {},
})

const readWorkspace = (storageKey) => {
  try { const raw = localStorage.getItem(storageKey); if (!raw) return emptyWorkspace(); return JSON.parse(raw) }
  catch { return emptyWorkspace() }
}

/* ─── 笔记树节点 ─── */
function NoteTreeNode({ node, level = 0, expanded, onToggle, selectedId, onSelect, onContextMenu, notes, noteForm, onNoteSelect, onNoteContextMenu, onDragNote, dragOverId, setDragOverId }) {
  const isExpanded = expanded.has(node.id)
  const isSelected = selectedId === node.id
  const isNotebook = node.type === 'notebook'
  const isDragOver = dragOverId === node.id

  const myNotes = useMemo(() => notes.filter(n =>
    isNotebook ? (n.notebookId === node.id && !n.folderId) : (n.folderId === node.id)
  ), [notes, node.id, isNotebook])

  const Icon = isNotebook ? (isExpanded ? Lucide.BookOpen : Lucide.Book) : (isExpanded ? Lucide.FolderOpen : Lucide.Folder)

  return (
    <div className="cat-tree-group">
      <div
        className={`cat-tree-folder${isSelected ? ' selected' : ''}${isDragOver ? ' drag-over' : ''}`}
        style={{ paddingLeft: level * 14 + 10 }}
        onClick={() => { onToggle(node.id); onSelect(node) }}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onContextMenu(e, node) }}
        onDragOver={(e) => { e.preventDefault(); setDragOverId(node.id) }}
        onDragLeave={() => setDragOverId(null)}
        onDrop={(e) => { e.preventDefault(); setDragOverId(null); onDragNote(node) }}
      >
        <span className="cat-tree-chevron">
          {isExpanded ? <Lucide.ChevronDown size={12} /> : <Lucide.ChevronRight size={12} />}
        </span>
        <span className="cat-tree-icon" style={{ color: isNotebook ? 'var(--color-cta)' : undefined }}>
          <Icon size={15} />
        </span>
        <span className="cat-tree-label truncate">{node.name || node.title || '未命名'}</span>
        {myNotes.length > 0 && <span className="cat-tree-badge">{myNotes.length}</span>}
      </div>

      {isExpanded && (
        <div className="cat-tree-items">
          {myNotes.length === 0 && (
            <div className="cat-tree-empty" style={{ paddingLeft: (level + 1) * 14 + 22 }}>暂无笔记，右键新建</div>
          )}
          {myNotes.map(note => (
            <div key={note.id}
              className={`cat-item-row${noteForm?.id === note.id ? ' active' : ''}`}
              style={{ paddingLeft: (level + 1) * 14 + 22, cursor: 'grab' }}
              draggable
              onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(note.id)); e.currentTarget.closest('.cat-tree-scroll').__dragNoteId = String(note.id) }}
              onClick={() => onNoteSelect(note)}
              onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onNoteContextMenu(e, note) }}
            >
              <span className="cat-item-icon" style={{ display:'flex', alignItems:'center', gap:2 }}><Lucide.GripVertical size={11} style={{ opacity: 0.3 }}/><Lucide.FileText size={14} /></span>
              <span className="cat-item-content">
                <span className="cat-item-name truncate">{note.title || '无标题'}</span>
                <span className="cat-item-sub truncate">{note.content?.replace(/[#*`>_\[\]!]/g, '').slice(0, 30) || '无内容'}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


export default function NotesWorkspace({ notes, setNotes, folders, setFolders, noteForm, setNoteForm, busy, notify, handleError, withBusy, confirmDialog, promptDialog, userKey }) {
  const storageKey = useMemo(() => `${NOTE_STORAGE_PREFIX}${String(userKey || 'guest')}`, [userKey])
  const [workspace, setWorkspace] = useState(emptyWorkspace())
  const [selectedFolderId, setSelectedFolderId] = useState(DEFAULT_NOTEBOOK_ID)
  const [search, setSearch] = useState('')
  const [contextMenu, setContextMenu] = useState(null)
  const [expanded, setExpanded] = useState(new Set([DEFAULT_NOTEBOOK_ID]))
  const editorRef = useRef(null)
  const autoSaveTimerRef = useRef(null)
  const [saveStatus, setSaveStatus] = useState('')
  const [imageBusy, setImageBusy] = useState(false)
  const [dragOverId, setDragOverId] = useState(null)
  const draggingNoteIdRef = useRef(null)

  useEffect(() => { setWorkspace(readWorkspace(storageKey)) }, [storageKey])
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(workspace)) }, [workspace, storageKey])

  const noteWithLocation = useMemo(() => notes.map(n => {
    const tags = Array.isArray(n.tags) ? n.tags : []
    const nbTag = tags.find(t => t.startsWith('nb:'))?.slice(3) || DEFAULT_NOTEBOOK_ID
    const fdTag = tags.find(t => t.startsWith('fd:'))?.slice(3) || ''
    return { ...n, notebookId: nbTag, folderId: fdTag }
  }), [notes])

  const searchedNotes = useMemo(() => {
    if (!search.trim()) return noteWithLocation
    const q = search.trim().toLowerCase()
    return noteWithLocation.filter(n => [n.title, n.content?.replace(/<[^>]*>/g, '')].join(' ').toLowerCase().includes(q))
  }, [noteWithLocation, search])

  const treeNodes = useMemo(() => {
    const nodes = [{ id: DEFAULT_NOTEBOOK_ID, name: '默认笔记本', title: '默认笔记本', type: 'notebook' }]
    folders.filter(f => f.kind === 'note').forEach(f => nodes.push({ ...f, type: 'folder', name: f.name || f.title }))
    return nodes
  }, [folders])

  const toggleExpand = useCallback((id) => {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }, [])

  const selectNote = (note) => {
    setNoteForm({
      id: note.id, title: note.title || '', content: note.content || '',
      notebookId: note.notebookId, folderId: note.folderId, tags: note.tags || [],
      favorite: workspace.noteMeta[note.id]?.favorite || false
    })
  }

  // 拖拽笔记到目标文件夹/笔记本
  const handleDragNote = useCallback(async (targetNode) => {
    const noteId = draggingNoteIdRef.current
    if (!noteId) return
    draggingNoteIdRef.current = null
    const note = noteWithLocation.find(n => String(n.id) === String(noteId))
    if (!note) return
    const isNotebook = targetNode.type === 'notebook'
    const newNotebookId = isNotebook ? targetNode.id : (targetNode.notebookId || DEFAULT_NOTEBOOK_ID)
    const newFolderId = isNotebook ? '' : targetNode.id
    if (note.notebookId === newNotebookId && note.folderId === newFolderId) return
    const updatedTags = [
      ...(note.tags || []).filter(t => !t.startsWith('nb:') && !t.startsWith('fd:')),
      `nb:${newNotebookId}`,
      ...(newFolderId ? [`fd:${newFolderId}`] : [])
    ]
    try {
      await api.notes.upsert({ id: note.id, title: note.title, content: note.content, tags: updatedTags })
      setNotes(await api.notes.list())
      notify(`笔记已移动到「${targetNode.name || targetNode.title}」`, 'success')
      setExpanded(prev => new Set([...prev, targetNode.id]))
    } catch (err) {
      handleError(err, '移动失败')
    }
  }, [noteWithLocation, handleError, notify])

  const silentSaveNote = async (currentForm) => {
    const title = currentForm.title.trim() || '未命名笔记'
    const finalTags = [
      ...(currentForm.tags || []).filter(t => !t.includes(':')),
      `nb:${currentForm.notebookId || DEFAULT_NOTEBOOK_ID}`,
      ...(currentForm.folderId ? [`fd:${currentForm.folderId}`] : [])
    ]
    setSaveStatus('保存中...')
    try {
      const res = await api.notes.upsert({ id: currentForm.id || undefined, title, content: currentForm.content, tags: finalTags })
      if (!currentForm.id && res.id) {
         setNoteForm(prev => ({...prev, id: res.id}))
      }
      setNotes(await api.notes.list())
      setSaveStatus('已自动保存')
    } catch {
      setSaveStatus('保存失败')
    }
  }

  useEffect(() => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current)
    if (noteForm.title !== undefined || noteForm.content !== undefined) {
       setSaveStatus('编辑中...')
       autoSaveTimerRef.current = setTimeout(() => {
          if (noteForm.title || noteForm.content) silentSaveNote(noteForm)
       }, 1500)
    }
    return () => clearTimeout(autoSaveTimerRef.current)
  }, [noteForm.title, noteForm.content])

  const saveNote = async () => {
    if (busy) return
    await withBusy('正在保存...', async () => {
      await silentSaveNote(noteForm)
      notify('笔记已保存', 'success')
    })
  }

  const handleImageUpload = async (file) => {
    let targetId = noteForm.id
    if (!targetId) {
       setSaveStatus('分配ID中...')
       const res = await api.notes.upsert({ title: noteForm.title || '未命名笔记', content: noteForm.content, tags: [] })
       targetId = res.id
       setNoteForm(prev => ({...prev, id: targetId}))
    }
    try {
      setImageBusy(true)
      const uploaded = await api.notes.attachments.upload(targetId, file)
      editorRef.current?.insertImage(uploaded.previewUrl, file.name)
      notify('图片已插入', 'success')
      silentSaveNote({ ...noteForm, id: targetId, content: editorRef.current?.getHTML() || noteForm.content })
    } catch(err) {
      handleError(err, '图片上传失败')
    } finally {
      setImageBusy(false)
    }
  }

  const deleteNote = async (id) => {
    if (!id) return
    if (!await confirmDialog({ title: '删除确认', message: '确定要删除这条笔记吗？此操作无法撤销。', danger: true })) return
    try {
      await withBusy('正在删除...', async () => {
        await api.notes.delete(id)
        setNotes(await api.notes.list())
        if (noteForm.id === id) setNoteForm({ title: '', content: '', tags: [] })
      })
    } catch (err) { handleError(err) }
  }

  /* ─ 右键：笔记本/文件夹节点 ─ */
  const handleFolderContextMenu = (e, node) => {
    const isNotebook = node.type === 'notebook'
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        {
          label: '新建笔记', icon: Lucide.FilePlus, onClick: () => setNoteForm({
            id: '', title: '', content: '',
            notebookId: isNotebook ? node.id : (node.notebookId || DEFAULT_NOTEBOOK_ID),
            folderId: isNotebook ? '' : node.id, tags: []
          })
        },
        {
          label: '新建子文件夹', icon: Lucide.FolderPlus, onClick: async () => {
            const name = await promptDialog({ title: '新建文件夹', message: '请输入文件夹名称', defaultValue: '新文件夹', confirmText: '创建' })
            if (!name) return
            try {
              const res = await api.folders.upsert({ title: name, name, kind: 'note', parentId: node.id })
              setFolders(prev => [...prev, res])
              setExpanded(prev => new Set([...prev, node.id, res.id]))
              notify('已创建文件夹', 'success')
            } catch (err) { notify('创建失败: ' + err.message, 'error') }
          }
        },
        ...(!isNotebook ? [
          { divider: true },
          {
            label: '重命名', icon: Lucide.Edit3, onClick: async () => {
              const newName = await promptDialog({ title: '重命名', message: '请输入新名称', defaultValue: node.name || node.title, confirmText: '确认' })
              if (!newName || newName === (node.name || node.title)) return
              try {
                const res = await api.folders.upsert({ id: node.id, title: newName, name: newName, kind: 'note' })
                setFolders(prev => prev.map(f => f.id === node.id ? { ...f, ...res, name: newName } : f))
                notify('已重命名', 'success')
              } catch (err) { notify('重命名失败: ' + err.message, 'error') }
            }
          },
          {
            label: '删除文件夹', icon: Lucide.Trash2, danger: true, onClick: async () => {
              if (!await confirmDialog({ title: '删除文件夹', message: '文件夹内笔记将回到根目录。', danger: true })) return
              try {
                await api.folders.remove(node.id)
                setFolders(prev => prev.filter(f => f.id !== node.id))
                notify('已删除', 'success')
              } catch (err) { notify('删除失败: ' + err.message, 'error') }
            }
          },
        ] : []),
      ]
    })
  }

  /* ─ 右键：笔记条目 ─ */
  const handleNoteContextMenu = (e, note) => {
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        { label: '打开编辑', icon: Lucide.Edit2, onClick: () => selectNote(note) },
        {
          label: workspace.noteMeta[note.id]?.favorite ? '取消收藏' : '收藏笔记', icon: Lucide.Star, onClick: () => {
            setWorkspace(ws => ({
              ...ws, noteMeta: { ...ws.noteMeta,
                [note.id]: { ...(ws.noteMeta[note.id] || {}), favorite: !ws.noteMeta[note.id]?.favorite }
              }
            }))
            notify(workspace.noteMeta[note.id]?.favorite ? '已取消收藏' : '已收藏', 'success')
          }
        },
        { divider: true },
        { label: '删除笔记', icon: Lucide.Trash2, danger: true, onClick: () => deleteNote(note.id) },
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
          label: '新建笔记', icon: Lucide.FilePlus, onClick: () =>
            setNoteForm({ id: '', title: '', content: '', notebookId: DEFAULT_NOTEBOOK_ID, folderId: '', tags: [] })
        },
        {
          label: '新建文件夹', icon: Lucide.FolderPlus, onClick: async () => {
            const name = await promptDialog({ title: '新建文件夹', message: '请输入文件夹名称', defaultValue: '新文件夹', confirmText: '创建' })
            if (!name) return
            try {
              const res = await api.folders.upsert({ title: name, name, kind: 'note', parentId: null })
              setFolders(prev => [...prev, res])
              setExpanded(prev => new Set([...prev, res.id]))
              notify('已创建文件夹', 'success')
            } catch (err) { notify('创建失败: ' + err.message, 'error') }
          }
        },
      ]
    })
  }

  const createFolder = async () => {
    const name = await promptDialog({ title: '新建文件夹', message: '请输入文件夹名称', defaultValue: '新文件夹', confirmText: '创建' })
    if (!name) return
    try {
      const res = await api.folders.upsert({ title: name, name, kind: 'note', parentId: null })
      setFolders(prev => [...prev, res])
      setExpanded(prev => new Set([...prev, res.id]))
      notify('已创建文件夹', 'success')
    } catch (err) { notify('创建失败: ' + err.message, 'error') }
  }

  return (
    <div className="notes-workspace" style={{ display: 'flex', height: '100%', width: '100%' }}>

      {/* ── 左侧合并面板 ── */}
      <div className="cat-list-panel" onContextMenu={handlePanelContextMenu}>
        <div className="cat-list-header">
          <div className="cat-list-search-box">
            <Lucide.Search size={14} className="cat-search-icon" />
            <input className="cat-search-input" placeholder="搜索笔记..." value={search} onChange={e => setSearch(e.target.value)} />
            {search && <button className="cat-search-clear" onClick={() => setSearch('')}><Lucide.X size={12} /></button>}
          </div>
        </div>

        {search.trim() ? (
          <div className="cat-search-results">
            <div className="cat-search-hint">共 {searchedNotes.length} 条结果</div>
            {searchedNotes.length === 0 && <div className="cat-empty-tip">未找到匹配笔记</div>}
            {searchedNotes.map(note => (
              <div key={note.id} className={`cat-item-row${noteForm?.id === note.id ? ' active' : ''}`}
                style={{ paddingLeft: 12 }}
                onClick={() => selectNote(note)}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); handleNoteContextMenu(e, note) }}>
                <span className="cat-item-icon"><Lucide.FileText size={14} /></span>
                <span className="cat-item-content">
                  <span className="cat-item-name truncate">{note.title || '无标题'}</span>
                  <span className="cat-item-sub truncate">{note.content?.replace(/<[^>]*>/g, '').slice(0, 36) || '无内容'}</span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div
            className="cat-tree-scroll"
            onContextMenu={handlePanelContextMenu}
            onDragStart={(e) => { draggingNoteIdRef.current = e.dataTransfer.getData('text/plain') }}
          >
            {treeNodes.map(node => (
              <NoteTreeNode key={node.id} node={node} level={0} expanded={expanded} onToggle={toggleExpand}
                selectedId={selectedFolderId} onSelect={n => setSelectedFolderId(n.id)}
                onContextMenu={handleFolderContextMenu}
                notes={searchedNotes} noteForm={noteForm}
                onNoteSelect={selectNote} onNoteContextMenu={handleNoteContextMenu}
                onDragNote={handleDragNote} dragOverId={dragOverId} setDragOverId={setDragOverId}
              />
            ))}
            {treeNodes.length === 0 && <div className="cat-empty-tip">右键面板创建文件夹或笔记</div>}
          </div>
        )}

        <div className="cat-list-footer">
          <button className="cat-footer-btn" onClick={createFolder}>
            <Lucide.FolderPlus size={15} /><span>新建文件夹</span>
          </button>
          <button className="cat-footer-btn primary"
            onClick={() => setNoteForm({ id: '', title: '', content: '', notebookId: DEFAULT_NOTEBOOK_ID, folderId: '', tags: [] })}>
            <Lucide.Plus size={15} /><span>新建笔记</span>
          </button>
        </div>
      </div>

      {/* ── 右侧编辑器 ── */}
      <main className="detail-panel" style={{ flex: 1, padding: 0, background: '#fff' }}>
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          {noteForm.title !== undefined || noteForm.id ? (
            <>
              <header style={{ padding: 'var(--space-md)', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className={`status-dot ${saveStatus==='已自动保存'?'green':(saveStatus==='保存中...'||saveStatus==='编辑中...'?'orange':'')}`} style={{ width: 8, height: 8, borderRadius: '50%', background: saveStatus === '已自动保存' ? 'var(--color-success)' : (saveStatus.includes('中') ? 'var(--color-warn)' : 'var(--color-border)') }} />
                  {saveStatus || (noteWithLocation.find(n => n.id === noteForm.id)?.updatedAt ? `最后更新 ${new Date(noteWithLocation.find(n => n.id === noteForm.id).updatedAt).toLocaleTimeString()}` : '等待编写')}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {noteForm.id && (
                    <button className="btn-secondary" style={{ padding: '4px 12px', color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: 5 }}
                      onClick={() => deleteNote(noteForm.id)}>
                      <Lucide.Trash2 size={13} /> 删除
                    </button>
                  )}
                  <button className="btn-primary" style={{ padding: '5px 20px' }} onClick={saveNote} disabled={busy !== ''}>保存</button>
                </div>
              </header>
              <div style={{ padding: '0 var(--space-xl)', flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <input value={noteForm.title || ''} onChange={e => setNoteForm({ ...noteForm, title: e.target.value })}
                  placeholder="标题"
                  style={{ border: 'none', background: 'transparent', fontSize: '2.5rem', fontWeight: 800, padding: '24px 0 16px', width: '100%', outline: 'none', color: 'var(--color-heading)' }} />
                <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  <MarkdownNoteEditor
                    ref={editorRef}
                    value={noteForm.content || ''}
                    onChange={md => setNoteForm({ ...noteForm, content: md })}
                    onPasteImage={handleImageUpload}
                    imageBusy={imageBusy}
                    placeholder="支持 Markdown，可粘贴图片（Ctrl+V）..."
                  />
                </div>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', opacity: 0.25, flexDirection: 'column' }}>
              <Lucide.FileText size={64} style={{ marginBottom: 16 }} />
              <p>选择或创建一个笔记开始工作</p>
            </div>
          )}
        </div>
      </main>

      {contextMenu && (
        <ContextMenu x={contextMenu.x} y={contextMenu.y} options={contextMenu.options} onClose={() => setContextMenu(null)} />
      )}
    </div>
  )
}
