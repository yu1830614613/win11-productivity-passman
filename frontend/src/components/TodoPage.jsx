import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import * as Lucide from 'lucide-react'
import ContextMenu from './ContextMenu'
import { api } from '../api'

export function TodoPage({
  todos, folders, setFolders, todoForm, setTodoForm,
  busy, notify, saveTodo, removeItem, toggleTodo, confirmDialog, promptDialog
}) {
  const [contextMenu, setContextMenu] = useState(null)
  const [search, setSearch] = useState('')
  const [activeFolderId, setActiveFolderId] = useState('all')
  const [favoriteMeta, setFavoriteMeta] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp.todo.favorites') || '{}') } catch { return {} }
  })
  
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const newFolderInputRef = useRef(null)

  useEffect(() => { localStorage.setItem('pp.todo.favorites', JSON.stringify(favoriteMeta)) }, [favoriteMeta])

  const folderNodes = useMemo(() => folders.filter(f => f.kind === 'todo'), [folders])

  const displayedTodos = useMemo(() => {
    let list = todos
    if (activeFolderId !== 'all') {
      list = list.filter(t => (t.tags || []).some(tag => tag === `fd:${activeFolderId}`) || t.category === activeFolderId)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(t => [t.title, t.description, t.deadline].join(' ').toLowerCase().includes(q))
    }
    // Sort: uncompleted first, then by deadline
    return list.sort((a,b) => {
       if (a.completed !== b.completed) return a.completed ? 1 : -1;
       return new Date(a.deadline || '2099') - new Date(b.deadline || '2099')
    })
  }, [todos, search, activeFolderId])

  /* Right Click Menus */
  const handleItemContextMenu = (e, item) => {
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

  const handleFolderContextMenu = (e, folder) => {
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        { label: '重命名', icon: Lucide.Edit3, onClick: async () => {
            const newName = await promptDialog({ title: '重命名清单', message: '请输入新名称', defaultValue: folder.name, confirmText: '确认' })
            if (!newName || newName === folder.name) return
            try {
              const res = await api.folders.upsert({ id: folder.id, title: newName, name: newName, kind: 'todo' })
              setFolders(prev => prev.map(f => f.id === folder.id ? { ...f, ...res, name: newName } : f))
              notify('已重命名', 'success')
            } catch (err) { notify('重命名失败', 'error') }
        }},
        { label: '删除清单', icon: Lucide.Trash2, danger: true, onClick: async () => {
            if (!await confirmDialog({ title: '删除清单', message: '清单内的任务将变为未分类。', danger: true })) return
            await api.folders.remove(folder.id)
            setFolders(prev => prev.filter(f => f.id !== folder.id))
            if(activeFolderId===folder.id) setActiveFolderId('all')
            notify('已删除', 'success')
        }}
      ]
    })
  }

  const createTopFolder = () => {
    setCreatingFolder(true)
    setNewFolderName('新清单')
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
      const res = await api.folders.upsert({ title: name, name, kind: 'todo', parentId: null })
      setFolders(prev => [...prev, res])
      setActiveFolderId(res.id)
      notify('已创建清单', 'success')
    } catch (err) { notify('创建失败: ' + err.message, 'error') }
  }

  const cancelCreateFolder = () => {
    setCreatingFolder(false)
    setNewFolderName('')
  }
  
  // Calculate completion
  const completedCount = todos.filter(t=>t.completed).length
  const totalCount = todos.length
  const completionRate = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100)

  return (
    <>
      {/* Local App Bar override specific to Todo Page design */}
      <div className="absolute top-0 right-0 left-0 h-16 pointer-events-none z-20 flex justify-between items-center px-8 font-headline font-semibold text-lg">
        <div className="flex items-center gap-2 pointer-events-auto mt-4 ml-4">
          <span className="text-on-surface">任务编排</span>
          <span className="text-xs font-normal text-outline px-2 py-0.5 bg-surface-container rounded-full">Pro</span>
        </div>
        <div className="flex items-center gap-6 pointer-events-auto">
          <div className="relative hidden md:block group">
            <Lucide.Search className="absolute left-3 top-1/2 -translate-y-1/2 text-outline w-4 h-4" />
            <input 
              className="pl-10 pr-4 py-2 bg-surface-container-low border border-outline-variant/20 rounded-xl text-sm focus:ring-2 focus:ring-primary/20 w-64 transition-all" 
              placeholder="搜索任务或背景..." 
              value={search} onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <main className="w-full h-full p-4 md:p-8 overflow-y-auto bg-surface relative z-0">
        <div className="max-w-5xl mx-auto pb-20">
          
          {/* Page Header */}
          <div className="mb-10 flex flex-col md:flex-row justify-between md:items-end gap-4">
            <div>
              <h1 className="font-headline text-4xl font-extrabold tracking-tight text-on-surface mb-2">
                {todoForm.id ? '更新或追溯行动项' : '编排新的核心任务'}
              </h1>
              <p className="text-outline text-lg font-normal">通过智能拆解与时间锁定，将宏大目标转化为可执行的原子行动。</p>
            </div>
            <div className="flex gap-3">
              <button 
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-surface-container hover:bg-surface-container-high transition-colors text-on-surface"
                onClick={createTopFolder}
              >
                <Lucide.FolderPlus size={16} /> 新建清单
              </button>
              <button 
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                onClick={() => setTodoForm({ id: '', title: '', deadline: '', remindAt: '', completed: false, description: '' })}
              >
                <Lucide.Plus size={16} /> 创建任务
              </button>
            </div>
          </div>

          {/* Orchestration Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            
            {/* Form Section */}
            <div className="col-span-1 md:col-span-8">
              <div className="bg-surface-container-lowest/80 backdrop-blur-xl p-8 rounded-2xl shadow-sm border border-outline-variant/10">
                <form onSubmit={e => { e.preventDefault(); saveTodo() }} className="space-y-8">
                  {/* Action Description */}
                  <div className="space-y-3">
                    <label className="block text-sm font-semibold text-on-surface tracking-wide">主体行动描述</label>
                    <input 
                      className="w-full bg-surface-container-highest/50 border-none rounded-xl p-4 text-on-surface placeholder:text-outline/50 focus:ring-2 focus:ring-primary/40 transition-all text-lg font-medium" 
                      placeholder="例如：完成下一季度的市场调研报告初稿" 
                      required
                      value={todoForm.title || ''}
                      onChange={e => setTodoForm({ ...todoForm, title: e.target.value })}
                    />
                  </div>

                  {/* Date & Time Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <label className="block text-sm font-semibold text-on-surface tracking-wide">截止日期</label>
                      <div className="relative">
                        <Lucide.Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-outline w-5 h-5" />
                        <input 
                          className="w-full bg-surface-container-highest/50 border-none rounded-xl py-4 pl-12 pr-4 text-on-surface focus:ring-2 focus:ring-primary/40 transition-all font-mono" 
                          type="date"
                          value={todoForm.deadline || ''}
                          onChange={e => setTodoForm({ ...todoForm, deadline: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-3">
                      <label className="block text-sm font-semibold text-on-surface tracking-wide">所属清单分类</label>
                      <div className="relative">
                        <Lucide.Folder className="absolute left-4 top-1/2 -translate-y-1/2 text-outline w-5 h-5" />
                        <select 
                          className="w-full bg-surface-container-highest/50 border-none rounded-xl py-4 pl-12 pr-4 text-on-surface focus:ring-2 focus:ring-primary/40 transition-all appearance-none cursor-pointer"
                          value={todoForm.category || 'all'}
                          onChange={e => setTodoForm({...todoForm, category: e.target.value})}
                        >
                          <option value="all">未分类</option>
                          {folderNodes.map(f => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </select>
                        <Lucide.ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-outline pointer-events-none w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  {/* Breakdown / Context */}
                  <div className="space-y-3">
                    <label className="block text-sm font-semibold text-on-surface tracking-wide">行动拆解或背景资料</label>
                    <textarea 
                      className="w-full bg-surface-container-highest/50 border-none rounded-xl p-4 text-on-surface placeholder:text-outline/50 focus:ring-2 focus:ring-primary/40 transition-all resize-none" 
                      placeholder="输入相关链接、参考资料或将任务拆解为更小的步骤..." 
                      rows="6"
                      value={todoForm.description || ''}
                      onChange={e => setTodoForm({ ...todoForm, description: e.target.value })}
                    ></textarea>
                  </div>

                  <div className="flex flex-col sm:flex-row justify-between pt-4 items-center gap-4">
                    <div className="flex gap-2 w-full justify-start">
                      {todoForm.id && (
                        <>
                          <button type="button" 
                            className={`flex items-center gap-2 px-4 py-3 rounded-xl font-bold transition-all ${todoForm.completed ? 'bg-emerald-500/10 text-emerald-600' : 'bg-surface-container text-on-surface hover:bg-surface-container-high'}`}
                            onClick={() => toggleTodo(todoForm)}
                          >
                             {todoForm.completed ? <Lucide.CheckCircle2 size={18} /> : <Lucide.Circle size={18} />}
                             {todoForm.completed ? '已达成' : '标记完成'}
                          </button>
                          <button type="button" 
                            className="flex items-center gap-2 px-4 py-3 rounded-xl font-bold bg-error/10 text-error hover:bg-error/20 transition-all"
                            onClick={() => removeItem('todos', todoForm.id)}
                          >
                             <Lucide.Trash2 size={18} />
                          </button>
                        </>
                      )}
                    </div>
                    
                    <button 
                      type="submit"
                      disabled={busy !== ''}
                      className="flex w-full sm:w-auto items-center justify-center gap-2 px-8 py-4 bg-gradient-to-br from-primary to-primary-container text-white font-bold rounded-xl hover:shadow-lg hover:shadow-primary/20 transition-all active:scale-95 group disabled:opacity-70 disabled:filter-grayscale"
                    >
                      <span>{todoForm.id ? '记录任务进展' : '登记新行动'}</span>
                      {busy === 'todo' ? <Lucide.Loader2 className="animate-spin w-4 h-4 ml-1" /> : <Lucide.Send className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Secondary Info Section */}
            <div className="col-span-1 md:col-span-4 space-y-6 flex flex-col">
              
              {/* Efficiency Baseline Card */}
              <div className="bg-gradient-to-br from-surface-container-low to-surface-container p-6 rounded-2xl border border-outline-variant/10 shrink-0">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-headline font-bold text-on-surface">效率基准</h3>
                  <Lucide.Activity className="text-primary w-5 h-5" />
                </div>
                <div className="space-y-4">
                  <div className="flex items-end gap-2">
                    <span className="text-4xl font-extrabold font-headline leading-none text-primary">{completionRate}%</span>
                    <span className="text-xs text-outline mb-1 font-semibold">总完成率</span>
                  </div>
                  <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all duration-1000" style={{ width: `${completionRate}%` }}></div>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed font-medium">
                    您的专注时间多集中在早间，建议将复杂核心任务排期在此段时间段。共计 {totalCount} 个任务。
                  </p>
                </div>
              </div>

              {/* Task List (Replaced Recent Actions) */}
              <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10 flex-1 flex flex-col overflow-hidden max-h-[600px]">
                
                {/* List Tabs/Folders */}
                <div className="flex gap-2 overflow-x-auto pb-4 mb-2 no-scrollbar shrink-0 border-b border-outline-variant/10">
                  <button 
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${activeFolderId === 'all' ? 'bg-primary text-white' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'}`}
                    onClick={() => setActiveFolderId('all')}
                  >全部</button>
                  {folderNodes.map(f => (
                    <button 
                      key={f.id}
                      className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${activeFolderId === f.id ? 'bg-primary text-white' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'}`}
                      onClick={() => setActiveFolderId(f.id)}
                      onContextMenu={(e) => { e.preventDefault(); handleFolderContextMenu(e, f) }}
                    >
                      {f.name}
                    </button>
                  ))}
                  {creatingFolder && (
                    <div className="shrink-0 flex items-center bg-surface-container rounded-full px-2 py-1 border border-primary/40">
                      <input
                        ref={newFolderInputRef}
                        className="bg-transparent border-none focus:ring-0 text-xs text-on-surface p-0 w-24"
                        value={newFolderName}
                        onChange={e => setNewFolderName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') commitCreateFolder()
                          if (e.key === 'Escape') cancelCreateFolder()
                        }}
                        onBlur={commitCreateFolder}
                        placeholder="输入新清单"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-3 overflow-y-auto no-scrollbar flex-1 pr-2">
                  {displayedTodos.length === 0 && (
                    <div className="text-center py-8 text-outline text-sm font-medium">没有任何任务</div>
                  )}
                  {displayedTodos.map(item => {
                    const isActive = todoForm?.id === item.id
                    return (
                      <div 
                        key={item.id}
                        className={`flex items-start gap-4 p-3 rounded-xl group cursor-pointer transition-all border ${
                          isActive ? 'bg-primary/5 border-primary/20 shadow-sm' : 'border-transparent hover:bg-surface-container-low'
                        }`}
                        onClick={() => setTodoForm(item)}
                        onContextMenu={(e) => { e.preventDefault(); handleItemContextMenu(e, item) }}
                      >
                        <button 
                          className={`mt-0.5 shrink-0 transition-colors ${item.completed ? 'text-emerald-500 hover:text-emerald-600' : 'text-outline hover:text-primary'}`}
                          onClick={(e) => { e.stopPropagation(); toggleTodo(item) }}
                        >
                          {item.completed ? <Lucide.CheckCircle2 size={18} /> : <Lucide.Circle size={18} />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold truncate transition-colors ${item.completed ? 'text-outline line-through opacity-70' : (isActive ? 'text-primary' : 'text-on-surface group-hover:text-primary')}`}>
                             {favoriteMeta[item.id] && <Lucide.Star size={12} className="inline mr-1 text-amber-500 fill-amber-500" />}
                             {item.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            {item.deadline && (
                              <span className={`text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded ${new Date(item.deadline) < new Date() && !item.completed ? 'bg-error/10 text-error' : 'bg-surface-container text-outline'}`}>
                                {item.deadline}
                              </span>
                            )}
                            <span className="text-[10px] text-outline opacity-60">
                               {item.completed ? '已完成' : '待办'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* AI Helper Tooltip (Contextual) */}
              <div className="bg-blue-500/10 p-4 rounded-xl border border-blue-500/20 flex gap-3 shrink-0">
                <Lucide.Sparkles className="text-blue-500 w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed font-medium">
                  <span className="font-bold flex block mb-1">AI 效率洞察：</span>
                  此页面的交互与响应速度已通过底层架构重构显著优化。复杂工程任务建议通过表单详情区进一步拆解子列表。
                </p>
              </div>

            </div>
          </div>

          <div className="mt-16 pt-8 border-t border-outline-variant/10 flex flex-col md:flex-row justify-between items-center opacity-40 gap-4">
             <div className="flex gap-4 text-xs">
                <span className="font-bold tracking-[0.2em] uppercase">Security Level: Grade A</span>
                <span className="font-bold tracking-[0.2em] uppercase">Cloud Sync: Active</span>
             </div>
             <div className="text-[10px] font-bold tracking-[0.2em] uppercase">
                Passman AI Suite © 2024
             </div>
          </div>
        </div>

      </main>
      
      {/* Visual Polish Ambient glow */}
      <div className="fixed top-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px] pointer-events-none z-[-1]"></div>

      {contextMenu && (
        <ContextMenu x={contextMenu.x} y={contextMenu.y} options={contextMenu.options} onClose={() => setContextMenu(null)} />
      )}
    </>
  )
}
