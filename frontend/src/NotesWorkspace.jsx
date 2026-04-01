import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import * as Lucide from 'lucide-react'
import { api } from './api'
import WangEditorArea, { WangEditorToolbar } from './MarkdownNoteEditor'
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

export default function NotesWorkspace({ notes, setNotes, folders, setFolders, noteForm, setNoteForm, busy, notify, handleError, withBusy, confirmDialog, promptDialog, userKey }) {
  const storageKey = useMemo(() => `${NOTE_STORAGE_PREFIX}${String(userKey || 'guest')}`, [userKey])
  const [workspace, setWorkspace] = useState(emptyWorkspace())
  const [activeTab, setActiveTab] = useState('all') // 'all', 'favorites', or folder.id
  const [search, setSearch] = useState('')
  const [contextMenu, setContextMenu] = useState(null)

  // --- 全选 / 批量删除 ---
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [selectMode, setSelectMode] = useState(false)

  // --- 新建文件夹内联输入 ---
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const newFolderInputRef = useRef(null)

  const editorRef = useRef(null)
  const fileInputRef = useRef(null)
  const autoSaveTimerRef = useRef(null)
  const [saveStatus, setSaveStatus] = useState('')
  const [imageBusy, setImageBusy] = useState(false)
  const [isPreviewMode, setIsPreviewMode] = useState(false)
  const [editor, setEditor] = useState(null)

  // 用 ref 保存最新的 noteForm.id，专门解决图片上传闭包捕获旧值问题
  const noteFormRef = useRef(noteForm)
  useEffect(() => { noteFormRef.current = noteForm }, [noteForm])

  useEffect(() => { setWorkspace(readWorkspace(storageKey)) }, [storageKey])
  
  useEffect(() => {
    return () => {
      if (editor == null) return
      editor.destroy()
      setEditor(null)
    }
  }, [editor])
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(workspace)) }, [workspace, storageKey])

  // 切换 Tab 时清空多选状态
  useEffect(() => {
    setSelectedIds(new Set())
    setSelectMode(false)
  }, [activeTab, search])

  const noteWithLocation = useMemo(() => notes.map(n => {
    const tags = Array.isArray(n.tags) ? n.tags : []
    const nbTag = tags.find(t => t.startsWith('nb:'))?.slice(3) || DEFAULT_NOTEBOOK_ID
    const fdTag = tags.find(t => t.startsWith('fd:'))?.slice(3) || ''
    return { ...n, notebookId: nbTag, folderId: fdTag }
  }), [notes])

  const displayedNotes = useMemo(() => {
    let list = noteWithLocation
    if (activeTab === 'favorites') {
      list = list.filter(n => workspace.noteMeta[n.id]?.favorite)
    } else if (activeTab !== 'all') {
      list = list.filter(n => n.folderId === activeTab || n.notebookId === activeTab)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(n => [n.title, n.content?.replace(/<[^>]*>/g, '')].join(' ').toLowerCase().includes(q))
    }
    return list.sort((a,b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
  }, [noteWithLocation, search, activeTab, workspace.noteMeta])

  const viewFolders = useMemo(() => folders.filter(f => f.kind === 'note'), [folders])

  const selectNote = (note) => {
    if (selectMode) return // 多选模式下点击走切换逻辑
    setNoteForm({
      id: note.id, title: note.title || '', content: note.content || '',
      notebookId: note.notebookId, folderId: note.folderId, tags: note.tags || [],
      favorite: workspace.noteMeta[note.id]?.favorite || false
    })
  }

  const silentSaveNote = async (currentForm) => {
    if (!currentForm.title && !currentForm.content) return
    const title = currentForm.title.trim() || '未命名笔记'
    const finalTags = [
      ...(currentForm.tags || []).filter(t => !t.includes(':')),
      `nb:${currentForm.notebookId || DEFAULT_NOTEBOOK_ID}`,
      ...(currentForm.folderId ? [`fd:${currentForm.folderId}`] : [])
    ]
    setSaveStatus('自动保存中...')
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
       if (noteForm.id) {
         setSaveStatus('编辑中...')
         autoSaveTimerRef.current = setTimeout(() => {
            if (noteForm.title || noteForm.content) silentSaveNote(noteForm)
         }, 1500)
       }
    }
    return () => clearTimeout(autoSaveTimerRef.current)
  }, [noteForm.title, noteForm.content, noteForm.id])

  const saveNote = async () => {
    if (busy) return
    await withBusy('正在保存...', async () => {
      await silentSaveNote(noteForm)
      notify('笔记已保存', 'success')
    })
  }

  // 将文件读取为 base64 Data URL，用于内嵌在编辑器中（避免 img 标签无法携带 Auth Token 的问题）
  const fileToDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsDataURL(file)
  })

  // 图片上传：先将文件转为 base64 立即插入编辑器（无鉴权问题），同时异步上传到服务器备份
  const handleImageUpload = useCallback(async (file, insertFn = null) => {
    let targetId = noteFormRef.current.id
    if (!targetId) {
       setSaveStatus('分配ID中...')
       const curForm = noteFormRef.current
       const tags = [`nb:${curForm.notebookId || DEFAULT_NOTEBOOK_ID}`]
       if (curForm.folderId) tags.push(`fd:${curForm.folderId}`)
       const res = await api.notes.upsert({ title: curForm.title || '未命名笔记', content: curForm.content, tags })
       targetId = res.id
       setNoteForm(prev => ({...prev, id: targetId}))
    }
    try {
      setImageBusy(true)
      const uploaded = await api.notes.attachments.upload(targetId, file)
      
      let finalTargetId = targetId
      if (uploaded.newNoteId) {
        finalTargetId = uploaded.newNoteId
        setNoteForm(prev => ({ ...prev, id: finalTargetId }))
        setNotes(await api.notes.list())
      }
      
      // 用 base64 Data URL 插入，保证图片在 <img> 中能正常显示（不依赖后端鉴权）
      const dataUrl = await fileToDataUrl(file)
      if (insertFn) {
        insertFn(dataUrl, file.name, dataUrl)
      } else {
        editorRef.current?.insertImage(dataUrl, file.name)
      }
      notify('图片已插入', 'success')
      silentSaveNote({ ...noteFormRef.current, id: finalTargetId, content: editorRef.current?.getHTML() || noteFormRef.current.content })
    } catch(err) {
      handleError(err, '图片上传失败')
    } finally {
      setImageBusy(false)
    }
  }, []) // 依赖为空，始终通过 noteFormRef 读取最新值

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

  // --- 批量删除 ---
  const bulkDelete = async () => {
    if (selectedIds.size === 0) return
    if (!await confirmDialog({
      title: '批量删除确认',
      message: `确定要删除选中的 ${selectedIds.size} 条笔记吗？此操作无法撤销。`,
      danger: true
    })) return
    try {
      await withBusy('批量删除中...', async () => {
        for (const id of selectedIds) {
          await api.notes.delete(id)
          if (noteForm.id === id) setNoteForm({ title: '', content: '', tags: [] })
        }
        setNotes(await api.notes.list())
        setSelectedIds(new Set())
        setSelectMode(false)
        notify(`已删除 ${selectedIds.size} 条笔记`, 'success')
      })
    } catch (err) { handleError(err) }
  }

  const toggleSelectNote = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === displayedNotes.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(displayedNotes.map(n => n.id)))
    }
  }

  // --- 新建文件夹（内联输入）---
  const startCreatingFolder = () => {
    setCreatingFolder(true)
    setNewFolderName('新文件夹')
    setTimeout(() => {
      newFolderInputRef.current?.focus()
      newFolderInputRef.current?.select()
    }, 50)
  }

  const commitCreateFolder = async () => {
    const name = newFolderName.trim()
    setCreatingFolder(false)
    setNewFolderName('')
    if (!name) return
    try {
      const res = await api.folders.upsert({ title: name, name, kind: 'note', parentId: null })
      setFolders(prev => [...prev, res])
      setActiveTab(res.id)
      notify('已创建文件夹', 'success')
    } catch (err) { notify('创建失败: ' + err.message, 'error') }
  }

  const cancelCreateFolder = () => {
    setCreatingFolder(false)
    setNewFolderName('')
  }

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

  const handleFolderContextMenu = (e, folder) => {
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        {
          label: '重命名', icon: Lucide.Edit3, onClick: async () => {
            const newName = await promptDialog({ title: '重命名', message: '请输入新名称', defaultValue: folder.name, confirmText: '确认' })
            if (!newName || newName === folder.name) return
            try {
              const res = await api.folders.upsert({ id: folder.id, title: newName, name: newName, kind: 'note' })
              setFolders(prev => prev.map(f => f.id === folder.id ? { ...f, ...res, name: newName } : f))
              notify('已重命名', 'success')
            } catch (err) { notify('重命名错误', 'error') }
          }
        },
        {
          label: '删除文件夹', icon: Lucide.Trash2, danger: true, onClick: async () => {
            if (!await confirmDialog({ title: '删除文件夹', message: '文件夹内笔记将回到根目录。', danger: true })) return
            try {
              await api.folders.remove(folder.id)
              setFolders(prev => prev.filter(f => f.id !== folder.id))
              if(activeTab === folder.id) setActiveTab('all')
              notify('已删除', 'success')
            } catch (err) { notify('删除失败', 'error') }
          }
        }
      ]
    })
  }

  const initiateNewNote = async () => {
    if (busy) return
    let fdId = ''
    if (activeTab !== 'all' && activeTab !== 'favorites') fdId = activeTab
    
    await withBusy('新建...', async () => {
      const tags = [`nb:${DEFAULT_NOTEBOOK_ID}`]
      if (fdId) tags.push(`fd:${fdId}`)
      
      const res = await api.notes.upsert({ title: '', content: '', tags })
      setNotes(await api.notes.list())
      
      setNoteForm({ 
        id: res.id, 
        title: '', 
        content: '', 
        notebookId: DEFAULT_NOTEBOOK_ID, 
        folderId: fdId, 
        tags 
      })
      
      setTimeout(() => setSaveStatus('已新建'), 500)
    })
  }

  const getNoteSummary = (content) => {
    if(!content) return '无内容...'
    const stripped = content.replace(/<[^>]*>?/gm, '').replace(/[#*[\]`]/g, '').trim()
    return stripped.length > 0 ? stripped : '空笔记...'
  }
  
  const totalNotes = noteWithLocation.length
  const storageUsed = Math.min((totalNotes * 0.05).toFixed(1), 2.0)
  const storagePcnt = Math.min((storageUsed / 2.0) * 100, 100)

  const allSelected = displayedNotes.length > 0 && selectedIds.size === displayedNotes.length
  const someSelected = selectedIds.size > 0 && !allSelected

  return (
    <>
      {/* Main 3-Column Layout */}
      <div className="flex w-full h-full text-on-surface bg-surface relative z-0">
        
        {/* COLUMN 1: Folders/Library */}
        <section className="w-64 flex flex-col bg-surface-container-low/50 border-r border-outline-variant/10 shrink-0">
          <div className="p-6 pb-2">
            <button 
              className="w-full flex items-center justify-between p-3 bg-surface-container-lowest rounded-xl shadow-sm text-primary font-bold text-sm mb-6 hover:bg-white transition-colors group border border-outline-variant/5"
              onClick={initiateNewNote}
            >
              <span>新建笔记</span>
              <Lucide.Plus size={18} className="group-hover:rotate-90 transition-transform" />
            </button>
            
            <div className="space-y-6">
              <div>
                <h3 className="text-[10px] font-bold text-outline uppercase tracking-[0.2em] mb-3">默认库</h3>
                <ul className="space-y-1">
                  <li>
                    <button 
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'all' ? 'bg-primary/10 text-primary' : 'text-on-surface-variant hover:bg-surface-container-high'}`}
                      onClick={() => setActiveTab('all')}
                    >
                       <Lucide.Inbox size={18} className={activeTab === 'all' ? '' : 'text-outline'} /> 全部笔记
                    </button>
                  </li>
                  <li>
                    <button 
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === 'favorites' ? 'bg-amber-500/10 text-amber-600' : 'text-on-surface-variant hover:bg-surface-container-high'}`}
                      onClick={() => setActiveTab('favorites')}
                    >
                       <Lucide.Star size={18} className={activeTab === 'favorites' ? '' : 'text-outline'} /> 收藏夹
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-[10px] font-bold text-outline uppercase tracking-[0.2em]">私密文件夹</h3>
                  <button className="text-outline hover:text-primary transition-colors" onClick={startCreatingFolder} title="新建文件夹">
                     <Lucide.FolderPlus size={16} />
                  </button>
                </div>
                <ul className="space-y-1">
                  {/* 内联新建文件夹输入框 */}
                  {creatingFolder && (
                    <li className="flex items-center gap-2 px-2 py-1">
                      <Lucide.Folder size={16} className="text-primary shrink-0" />
                      <input
                        ref={newFolderInputRef}
                        className="flex-1 bg-surface-container text-xs text-on-surface px-2 py-1 rounded-lg border border-primary/40 focus:outline-none focus:border-primary min-w-0"
                        value={newFolderName}
                        onChange={e => setNewFolderName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') commitCreateFolder()
                          if (e.key === 'Escape') cancelCreateFolder()
                        }}
                        onBlur={commitCreateFolder}
                        maxLength={40}
                        placeholder="文件夹名称"
                      />
                    </li>
                  )}
                  {viewFolders.map((f, idx) => {
                    const colors = ['text-amber-500', 'text-blue-500', 'text-emerald-500', 'text-purple-500', 'text-rose-500']
                    const fileColor = colors[idx % colors.length]
                    const isActive = activeTab === f.id
                    return (
                      <li key={f.id}>
                        <button 
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-surface-container-highest text-on-surface' : 'text-on-surface-variant hover:bg-surface-container-high'}`}
                          onClick={() => setActiveTab(f.id)}
                          onContextMenu={(e) => { e.preventDefault(); handleFolderContextMenu(e, f) }}
                        >
                          <Lucide.Folder size={18} className={`${fileColor} ${isActive ? 'opacity-100' : 'opacity-70'}`} fill={isActive ? 'currentColor' : 'none'} />
                          <span className="truncate">{f.name}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </div>
          
          <div className="mt-auto p-6 bg-gradient-to-t from-surface-container-low to-transparent">
            <div className="p-4 rounded-xl bg-primary-container/10 border border-primary/5">
              <p className="text-[10px] text-primary font-bold uppercase mb-1">本地安全存储</p>
              <div className="w-full h-1 bg-surface-container rounded-full mb-2 overflow-hidden">
                <div className="h-full bg-primary" style={{ width: `${storagePcnt}%` }}></div>
              </div>
              <p className="text-[10px] text-outline font-medium">{storageUsed}MB / 2.0GB 已用极限</p>
            </div>
          </div>
        </section>

        {/* COLUMN 2: Note List pane */}
        <section className="w-80 flex flex-col bg-surface border-r border-outline-variant/10 shrink-0 overflow-y-auto no-scrollbar relative">
           <div className="sticky top-0 bg-surface/90 backdrop-blur-xl p-4 border-b border-outline-variant/5 z-10 flex flex-col gap-3">
             <div className="flex justify-between items-center px-2">
               <h2 className="font-headline font-bold text-on-surface truncate pr-4">
                 {activeTab === 'all' && '全部笔记'}
                 {activeTab === 'favorites' && '我收藏的笔记'}
                 {activeTab !== 'all' && activeTab !== 'favorites' && (viewFolders.find(f => f.id === activeTab)?.name || '文件夹')}
               </h2>
               {/* 多选切换按钮 */}
               <button
                 title={selectMode ? '退出多选' : '多选模式'}
                 className={`p-1.5 rounded-lg transition-colors ${selectMode ? 'bg-primary/10 text-primary' : 'text-outline hover:text-primary'}`}
                 onClick={() => { setSelectMode(v => !v); setSelectedIds(new Set()) }}
               >
                 <Lucide.CheckSquare size={17} />
               </button>
             </div>
             
             <div className="relative flex items-center bg-surface-container-low px-3 py-1.5 rounded-xl border border-outline-variant/20 focus-within:border-primary/50 transition-colors">
               <Lucide.Search className="text-outline w-4 h-4 mr-2 shrink-0" />
               <input 
                 className="bg-transparent border-none focus:ring-0 text-xs w-full p-0 text-on-surface placeholder:text-outline" 
                 placeholder="搜索笔记..." 
                 value={search} onChange={e => setSearch(e.target.value)}
               />
             </div>

             {/* 多选操作栏 */}
             {selectMode && (
               <div className="flex items-center justify-between px-1 animate-in fade-in slide-in-from-top-1 duration-150">
                 <button
                   className="flex items-center gap-1.5 text-xs text-on-surface-variant hover:text-primary font-medium transition-colors"
                   onClick={toggleSelectAll}
                 >
                   <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                     allSelected ? 'bg-primary border-primary' : someSelected ? 'bg-primary/30 border-primary' : 'border-outline'
                   }`}>
                     {allSelected && <Lucide.Check size={10} className="text-white" />}
                     {someSelected && <Lucide.Minus size={10} className="text-primary" />}
                   </div>
                   {allSelected ? '取消全选' : `全选 (${displayedNotes.length})`}
                 </button>
                 {selectedIds.size > 0 && (
                   <button
                     className="flex items-center gap-1 text-xs font-bold text-rose-500 hover:bg-rose-500/10 px-2 py-1 rounded-lg transition-colors"
                     onClick={bulkDelete}
                   >
                     <Lucide.Trash2 size={13} />
                     删除 ({selectedIds.size})
                   </button>
                 )}
               </div>
             )}
           </div>
           
           <div className="p-2 space-y-1 min-h-[50%]">
             {displayedNotes.length === 0 && (
               <div className="text-center py-10 opacity-50 flex flex-col items-center">
                 <Lucide.FileQuestion size={32} className="mb-2 text-outline" />
                 <span className="text-xs text-outline font-bold">没有找到笔记</span>
               </div>
             )}
             {displayedNotes.map(note => {
               const isActive = noteForm?.id === note.id
               const isSelected = selectedIds.has(note.id)
               const dateStr = note.updatedAt ? new Date(note.updatedAt).toLocaleDateString(undefined, { month:'short', day:'numeric' }) : '未保存'
               
               return (
                 <div 
                   key={note.id}
                   className={`p-4 rounded-2xl transition-all cursor-pointer group relative overflow-hidden ${
                     selectMode && isSelected
                       ? 'bg-primary/8 ring-1 ring-primary/30'
                       : isActive 
                         ? 'bg-surface-container-lowest shadow-sm ring-1 ring-primary/20' 
                         : 'hover:bg-surface-container-low'
                   }`}
                   onClick={() => {
                     if (selectMode) {
                       toggleSelectNote(note.id)
                     } else {
                       selectNote(note)
                     }
                   }}
                   onContextMenu={(e) => { e.preventDefault(); handleNoteContextMenu(e, note) }}
                 >
                   {/* 多选复选框 */}
                   {selectMode && (
                     <div className="absolute left-3 top-1/2 -translate-y-1/2 z-10">
                       <div className={`w-4.5 h-4.5 rounded-full border-2 flex items-center justify-center transition-all ${
                         isSelected ? 'bg-primary border-primary' : 'border-outline bg-surface'
                       }`}>
                         {isSelected && <Lucide.Check size={10} className="text-white" />}
                       </div>
                     </div>
                   )}
                   {!selectMode && isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary"></div>}
                   <div className={selectMode ? 'pl-7' : ''}>
                     <h4 className={`font-semibold text-sm mb-1 truncate flex items-center gap-1 ${isActive && !selectMode ? 'text-primary' : 'text-on-surface'}`}>
                       {workspace.noteMeta[note.id]?.favorite && <Lucide.Star size={12} className="text-amber-500 fill-amber-500 shrink-0" />}
                       {note.title || '无标题'}
                     </h4>
                     <p className="text-xs text-outline line-clamp-2 leading-relaxed mb-3">
                       {getNoteSummary(note.content)}
                     </p>
                     <div className={`flex items-center justify-between text-[10px] text-outline ${isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 transition-opacity'}`}>
                       <span className="flex items-center gap-1 font-medium bg-surface-container px-2 py-0.5 rounded-full">
                         <Lucide.Clock size={10} /> {dateStr}
                       </span>
                       {note.folderId && (
                         <span className="px-2 py-0.5 rounded-full border border-outline-variant/20 text-on-surface-variant max-w-[80px] truncate">
                           {viewFolders.find(f => f.id === note.folderId)?.name || '移动的'}
                         </span>
                       )}
                     </div>
                   </div>
                 </div>
               )
             })}
           </div>
        </section>

        {/* COLUMN 3: Right side Editor pane */}
        <section className="flex-[2] flex flex-col bg-surface-container-lowest overflow-hidden">
          {noteForm.title !== undefined || noteForm.id ? (
            <>
              <WangEditorToolbar
                editor={editor}
                extraControls={
                  <>
                    <span className={`w-2 h-2 rounded-full ${saveStatus === '已自动保存' ? 'bg-emerald-500' : (saveStatus.includes('保存中') ? 'bg-amber-500 animate-pulse' : 'bg-transparent transition-colors')}`} />
                    <span className="text-[10px] text-outline font-medium mr-4">{saveStatus}</span>
                    <button onClick={saveNote} disabled={busy !== ''} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-primary/10 text-primary text-xs font-bold transition-colors disabled:opacity-50">
                      {busy === 'password' ? <Lucide.Loader2 className="animate-spin" size={14} /> : <Lucide.Save size={14} />} 保存笔记
                    </button>
                    <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-primary/10 text-primary text-xs font-bold transition-colors">
                      <Lucide.Sparkles size={14} /> AI 续写
                    </button>
                  </>
                }
              />

              {/* Editor Surface */}
              <div className="flex-1 overflow-y-auto p-6 lg:p-12 no-scrollbar">
                <div className="w-full h-full flex flex-col">
                  <div className="mb-6 shrink-0">
                    <input 
                      className="w-full bg-transparent border-none focus:ring-0 text-3xl md:text-4xl font-headline font-extrabold p-0 placeholder:text-surface-variant outline-none text-on-surface" 
                      placeholder="新的知识灵感..." 
                      value={noteForm.title || ''}
                      onChange={e => setNoteForm(prev => ({...prev, title: e.target.value}))}
                    />
                    <div className="flex items-center gap-4 mt-4">
                      {noteForm.id && noteWithLocation.find(n => n.id === noteForm.id)?.updatedAt && (
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/10 text-outline text-[11px] font-medium">
                          <Lucide.Calendar size={12} />
                          {new Date(noteWithLocation.find(n => n.id === noteForm.id).updatedAt).toLocaleDateString()}
                        </div>
                      )}
                      {noteForm.folderId && (
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/10 text-outline text-[11px] font-medium">
                          <Lucide.Folder size={12} />
                          {viewFolders.find(f => f.id === noteForm.folderId)?.name || '文件夹'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rich Text Editor Content Area */}
                  <div className="flex-1 min-h-[50vh] max-w-none pb-32">
                     <WangEditorArea
                        ref={editorRef}
                        editor={editor}
                        setEditor={setEditor}
                        value={noteForm.content || ''}
                        onChange={html => setNoteForm(prev => ({ ...prev, content: html }))}
                        onPasteImage={handleImageUpload}
                        imageBusy={imageBusy}
                        placeholder="开启这篇空白，让万千知识汇聚于此..."
                      />
                  </div>
                </div>
              </div>
            </>
          ) : (
             <div className="flex-1 flex flex-col items-center justify-center opacity-40 select-none">
               <Lucide.Pencil size={64} className="mb-6 text-outline" strokeWidth={1} />
               <p className="font-headline font-bold text-xl text-outline mb-2">暂无阅读内容</p>
               <p className="text-sm font-medium text-outline">选择左侧的笔记，或直接新建一篇记录新知识。</p>
             </div>
          )}
        </section>

      </div>

      {contextMenu && (
        <ContextMenu x={contextMenu.x} y={contextMenu.y} options={contextMenu.options} onClose={() => setContextMenu(null)} />
      )}
    </>
  )
}
