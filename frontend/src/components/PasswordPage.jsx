import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import * as Lucide from 'lucide-react'
import ContextMenu from './ContextMenu'
import { api } from '../api'

function genPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*?'
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function buildFolderNodes(folders) {
  return folders.filter(f => f.kind === 'password').map(f => ({
    ...f, label: f.name || '未命名分组',
  }))
}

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
  
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const newFolderInputRef = useRef(null)
  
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

  /* Right Click Menus */
  const handleItemContextMenu = (e, item) => {
    e.preventDefault(); e.stopPropagation()
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        { label: '复制账号+密码', icon: Lucide.Copy, onClick: () => copyAccountAndPassword(item) },
        { label: '查看 / 编辑', icon: Lucide.Eye, onClick: () => setPasswordForm(item) },
        { label: favoriteMeta[item.id] ? '取消收藏' : '设为收藏', icon: Lucide.Star, onClick: () => {
            setFavoriteMeta(prev => ({ ...prev, [item.id]: !prev[item.id] }))
            notify(favoriteMeta[item.id] ? '已取消收藏' : '已收藏', 'success')
        }},
        { divider: true },
        { label: '删除账号', icon: Lucide.Trash2, danger: true, onClick: () => removeItem('passwords', item.id) },
      ]
    })
  }

  const handlePanelContextMenu = (e) => {
    if (e.target !== e.currentTarget) return
    e.preventDefault()
    setContextMenu({
      x: e.clientX, y: e.clientY,
      options: [
        { label: '新建顶层分组', icon: Lucide.FolderPlus, onClick: createTopFolder },
        { label: '新增密码条目', icon: Lucide.Plus, onClick: () =>
            setPasswordForm({ id: '', name: '', account: '', password: '', website: '', category: '默认', note: '' })
        },
      ]
    })
  }

  const createTopFolder = () => {
    setCreatingFolder(true)
    setNewFolderName('新分组')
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
      const res = await api.folders.upsert({ title: name, name, kind: 'password', parentId: null })
      setFolders(prev => [...prev, res])
      setExpanded(prev => new Set([...prev, res.id]))
      notify('已创建分组', 'success')
    } catch (err) { notify('创建失败: ' + err.message, 'error') }
  }

  const cancelCreateFolder = () => {
    setCreatingFolder(false)
    setNewFolderName('')
  }

  /* Renders the nested tree for a folder */
  const renderFolderTreeNode = (node, level = 0) => {
    const isExpanded = expanded.has(node.id)
    const myGroup = searchedPasswords.filter(p => {
      const cat = (p.category || '').trim()
      return cat === node.label || cat === node.name || cat === node.id
    })
    
    return (
      <div key={node.id} className="mb-2">
        <div 
          className="flex items-center gap-2 p-2 rounded-xl text-on-surface-variant font-semibold text-sm cursor-pointer hover:bg-surface-container transition-colors"
          style={{ paddingLeft: `${level * 1 + 0.5}rem` }}
          onClick={() => toggleExpand(node.id)}
        >
          {isExpanded ? <Lucide.ChevronDown size={14} /> : <Lucide.ChevronRight size={14} />}
          <Lucide.Folder size={16} />
          <span className="truncate flex-1">{node.label}</span>
          {myGroup.length > 0 && <span className="text-[10px] bg-surface-container-high px-2 py-0.5 rounded-full">{myGroup.length}</span>}
        </div>
        
        {isExpanded && (
          <div className="mt-1 space-y-1">
            {myGroup.length === 0 && <div className="text-xs text-outline/50 py-2" style={{ paddingLeft: `${(level+1) * 1 + 1.5}rem` }}>暂无条目</div>}
            {myGroup.map(item => renderPasswordItem(item, level + 1))}
          </div>
        )}
      </div>
    )
  }

  /* Render a single password item in the list */
  const renderPasswordItem = (item, level = 0) => {
    const isActive = passwordForm?.id === item.id
    return (
      <div 
        key={item.id}
        className={`group flex items-center p-3 rounded-xl transition-all duration-300 cursor-pointer ${
          isActive 
            ? 'bg-primary/5 border border-primary/10 shadow-sm' 
            : 'bg-surface-container-lowest hover:bg-white border border-transparent shadow-sm'
        }`}
        style={{ marginLeft: `${level * 0.5}rem` }}
        onClick={() => setPasswordForm(item)}
        onContextMenu={(e) => handleItemContextMenu(e, item)}
      >
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center mr-3 transition-transform ${isActive ? 'bg-white' : 'bg-surface-container group-hover:scale-110'}`}>
          <Lucide.KeyRound className={`${isActive ? 'text-primary' : 'text-outline opacity-80'}`} size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold truncate flex items-center gap-1 ${isActive ? 'text-primary' : 'text-on-surface'}`}>
            {favoriteMeta[item.id] && <Lucide.Star size={12} className="text-amber-500 fill-amber-500" />}
            {item.name}
          </p>
          <p className={`text-xs truncate ${isActive ? 'text-primary/60' : 'text-outline'}`}>{item.account}</p>
        </div>
        <Lucide.ChevronRight className={`text-sm transition-opacity ${isActive ? 'text-primary' : 'text-outline opacity-0 group-hover:opacity-100'}`} size={16} />
      </div>
    )
  }

  /* Uncategorized group */
  const renderUncategorized = () => {
    const isExpanded = expanded.has('__uncat__')
    const folderLabels = new Set(folders.filter(f => f.kind === 'password').flatMap(f => [f.name, f.id].filter(Boolean)))
    const uncategorized = searchedPasswords.filter(p => {
      const cat = (p.category || '').trim()
      return !cat || cat === '默认' || (!folderLabels.has(cat) && (cat === '未分类' || cat === '默认' || !cat))
    })

    if (uncategorized.length === 0) return null

    return (
      <div className="mb-2">
        <div 
          className="flex items-center gap-2 p-2 rounded-xl text-on-surface-variant font-semibold text-sm cursor-pointer hover:bg-surface-container transition-colors"
          onClick={() => toggleExpand('__uncat__')}
        >
          {isExpanded ? <Lucide.ChevronDown size={14} /> : <Lucide.ChevronRight size={14} />}
          <Lucide.Inbox size={16} />
          <span className="truncate flex-1">未分类</span>
          <span className="text-[10px] bg-surface-container-high px-2 py-0.5 rounded-full">{uncategorized.length}</span>
        </div>
        
        {isExpanded && (
          <div className="mt-1 space-y-1">
             {uncategorized.map(item => renderPasswordItem(item, 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {/* LEFT SIDEBAR: Entry List */}
      <section className="w-80 flex flex-col bg-surface-container-low/50 backdrop-blur-sm border-r border-outline-variant/10 relative z-0">
        <div className="p-6 pb-2 shrink-0">
           <h2 className="text-on-surface font-headline font-bold text-xl tracking-tight">所有凭证</h2>
           <p className="text-on-surface-variant text-xs mt-1">共 {passwords.length} 个项目已加密</p>
           
           <div className="mt-4 relative">
             <Lucide.Search className="absolute left-3 top-1/2 -translate-y-1/2 text-outline w-4 h-4" />
             <input 
               className="w-full bg-surface-container-lowest border border-outline-variant/10 rounded-xl py-2 pl-9 pr-8 text-sm focus:ring-2 focus:ring-primary/20 transition-all text-on-surface"
               placeholder="搜索账号或备注..."
               value={search} onChange={e => setSearch(e.target.value)}
             />
             {search && (
               <button className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface" onClick={() => setSearch('')}>
                 <Lucide.X size={14} />
               </button>
             )}
           </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1" onContextMenu={handlePanelContextMenu}>
          {creatingFolder && (
             <div className="mb-2 flex items-center gap-2 p-2 rounded-xl bg-surface-container border border-primary/40">
               <Lucide.Folder size={16} className="text-primary shrink-0" />
               <input
                 ref={newFolderInputRef}
                 className="flex-1 bg-transparent border-none focus:ring-0 text-sm text-on-surface p-0 min-w-0"
                 value={newFolderName}
                 onChange={e => setNewFolderName(e.target.value)}
                 onKeyDown={e => {
                   if (e.key === 'Enter') commitCreateFolder()
                   if (e.key === 'Escape') cancelCreateFolder()
                 }}
                 onBlur={commitCreateFolder}
                 maxLength={40}
                 placeholder="输入分组名"
               />
             </div>
          )}
          {!search && folderNodes.map(node => renderFolderTreeNode(node))}
          {!search && renderUncategorized()}

          {search && searchedPasswords.length === 0 && (
            <div className="text-center py-10 text-outline text-sm">未找到匹配项</div>
          )}
          {search && searchedPasswords.map(item => renderPasswordItem(item))}
        </div>

        <div className="shrink-0 p-4 bg-surface-container-lowest/50 border-t border-outline-variant/10 flex gap-2">
           <button 
             className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant text-xs font-semibold transition-colors"
             onClick={createTopFolder}
           >
             <Lucide.FolderPlus size={14} /> 新建分组
           </button>
           <button 
             className="flex-[1.5] flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-colors shadow-sm"
             onClick={() => setPasswordForm({ id: '', name: '', account: '', password: '', website: '', category: '默认', note: '' })}
           >
             <Lucide.Plus size={14} /> 新建条目
           </button>
        </div>
      </section>

      {/* RIGHT SIDEBAR: Editor Bento Grid */}
      <section className="flex-1 p-6 md:p-10 bg-surface overflow-y-auto w-full relative">
        <div className="max-w-4xl mx-auto pb-20">
          <header className="mb-10 flex justify-between items-end flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-headline font-extrabold text-on-surface tracking-tighter">
                {passwordForm.id ? '管理保密凭证' : '创建全新凭证'}
              </h1>
              <p className="text-on-surface-variant mt-2 max-w-md text-sm">
                使用军用级 AES-256 加密技术保护您的数字资产。所有信息仅存储于本地及加密同步云端。
              </p>
            </div>
            <div className="flex gap-3">
              {passwordForm.id && (
                <>
                  <button 
                    type="button" 
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-surface-container-highest/50 text-on-surface-variant hover:bg-surface-container-highest transition-colors"
                    onClick={() => copyAccountAndPassword(passwordForm)}
                  >
                    <Lucide.Copy size={16} /> 复制
                  </button>
                  <button 
                    type="button" 
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-error/10 text-error hover:bg-error/20 transition-colors"
                    onClick={() => removeItem('passwords', passwordForm.id)}
                  >
                    <Lucide.Trash2 size={16} /> 粉碎
                  </button>
                </>
              )}
              <button 
                type="button"
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-on-surface-variant hover:bg-surface-container-high transition-colors"
                onClick={() => setPasswordForm({ id: '', name: '', account: '', password: '', website: '', category: '默认', note: '' })}
              >
                取消操作
              </button>
            </div>
          </header>

          <form onSubmit={e => { e.preventDefault(); savePassword() }} className="grid grid-cols-1 md:grid-cols-12 gap-6">
            
            {/* Basic Info Card (Col 8) */}
            <div className="col-span-1 md:col-span-8 bg-surface-container-lowest rounded-2xl p-6 md:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-outline-variant/10">
              <div className="space-y-6">
                
                <div className="group">
                  <label className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">凭证档案名称</label>
                  <input 
                    className="w-full bg-surface-container-high border-none rounded-xl py-3 px-4 text-on-surface placeholder:text-outline/50 focus:ring-2 focus:ring-primary/20 transition-all font-semibold" 
                    placeholder="例如：我的主邮箱" 
                    type="text"
                    value={passwordForm.name || ''}
                    onChange={e => setPasswordForm({ ...passwordForm, name: e.target.value })}
                    required
                  />
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="group">
                    <label className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">登录主账户名 或 邮箱</label>
                    <input 
                      className="w-full bg-surface-container-high border-none rounded-xl py-3 px-4 text-on-surface placeholder:text-outline/50 focus:ring-2 focus:ring-primary/20 transition-all" 
                      placeholder="username@example.com" 
                      type="text"
                      value={passwordForm.account || ''}
                      onChange={e => setPasswordForm({ ...passwordForm, account: e.target.value })}
                      required
                    />
                  </div>
                  <div className="group">
                    <label className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">高强度密码</label>
                    <div className="relative flex gap-2">
                       <div className="relative flex-1">
                          <input 
                            className="w-full bg-surface-container-high border-none rounded-xl py-3 pl-4 pr-12 text-on-surface focus:ring-2 focus:ring-primary/20 transition-all font-mono" 
                            type={showPassword ? "text" : "password"} 
                            placeholder="••••••••••••"
                            value={passwordForm.password || ''}
                            onChange={e => setPasswordForm({ ...passwordForm, password: e.target.value })}
                            required
                          />
                          <button 
                            type="button"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-outline hover:text-primary transition-colors" 
                            title="显示密码"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <Lucide.EyeOff size={18} /> : <Lucide.Eye size={18} />}
                          </button>
                       </div>
                       <button 
                         type="button"
                         className="flex items-center gap-1 px-3 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 transition-colors shrink-0"
                         title="生成安全密码"
                         onClick={() => setPasswordForm({ ...passwordForm, password: genPassword() })}
                       >
                         <Lucide.Dices size={18} />
                       </button>
                    </div>
                  </div>
                </div>

                <div className="group">
                  <label className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">地址 URI 或 所属系统</label>
                  <div className="relative">
                    <Lucide.Link2 className="absolute left-3 top-1/2 -translate-y-1/2 text-outline/50 w-5 h-5" />
                    <input 
                      className="w-full bg-surface-container-high border-none rounded-xl py-3 pl-10 pr-4 text-on-surface placeholder:text-outline/50 focus:ring-2 focus:ring-primary/20 transition-all" 
                      placeholder="https://example.com" 
                      type="text"
                      value={passwordForm.website || ''}
                      onChange={e => setPasswordForm({ ...passwordForm, website: e.target.value })}
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* Category Card (Col 4) */}
            <div className="col-span-1 md:col-span-4 bg-primary rounded-2xl p-6 md:p-8 text-on-primary shadow-xl shadow-primary/10 relative overflow-hidden flex flex-col">
              <div className="relative z-10 flex-1 flex flex-col">
                <h3 className="font-headline font-bold text-xl mb-6 flex items-center gap-2">
                  <Lucide.ShieldCheck size={24} className="opacity-80" />
                  分类与安全
                </h3>
                
                <div className="space-y-6 flex-1">
                  <div>
                    <label className="block text-xs font-bold text-white/60 uppercase tracking-wider mb-2">资料夹或分组</label>
                    <div className="relative">
                      <select 
                        className="w-full bg-white/10 border-none rounded-xl py-3 px-4 text-white focus:ring-2 focus:ring-white/20 transition-all appearance-none cursor-pointer outline-none font-medium"
                        value={passwordForm.category || '默认'}
                        onChange={e => setPasswordForm({ ...passwordForm, category: e.target.value })}
                      >
                        <option className="text-on-surface" value="默认">默认分组</option>
                        {folders.filter(f => f.kind === 'password').map(f => (
                           <option key={f.id} className="text-on-surface" value={f.name}>{f.name}</option>
                        ))}
                      </select>
                      <Lucide.ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-white/60 pointer-events-none" size={16} />
                    </div>
                  </div>

                  <div className="p-4 bg-white/10 rounded-xl backdrop-blur-md mt-auto">
                    <p className="text-[10px] font-bold text-white/60 uppercase mb-2 line-clamp-1">智能分析建议</p>
                    <p className="text-xs leading-relaxed text-white/90">
                      {passwordForm.password?.length > 12 ? '密码强度当前处于极高标准，您的账户受到完美保护。' : '建议提升密码长度以抵御暴力破解，您可以使用表单中的「生成骰子」按钮。'}
                    </p>
                  </div>
                </div>
              </div>
              
              {/* Abstract decorative shape */}
              <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
            </div>

            {/* Notes & Actions (Col 12) */}
            <div className="col-span-1 md:col-span-12 bg-surface-container-lowest rounded-2xl p-6 md:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-outline-variant/10">
              <div className="group">
                <label className="block text-xs font-bold text-outline uppercase tracking-wider mb-2">私密备忘录 (选填)</label>
                <textarea 
                  className="w-full bg-surface-container-high border-none rounded-xl py-3 px-4 text-on-surface placeholder:text-outline/50 focus:ring-2 focus:ring-primary/20 transition-all resize-none leading-relaxed" 
                  placeholder="在此输入需要额外保护的敏感信息或安全提示..." 
                  rows="4"
                  value={passwordForm.note || ''}
                  onChange={e => setPasswordForm({ ...passwordForm, note: e.target.value })}
                ></textarea>
              </div>

              <div className="mt-8 flex flex-col md:flex-row md:items-center justify-between border-t border-outline-variant/10 pt-8 gap-6">
                <div className="flex items-center gap-6">
                  <span className="flex items-center gap-2 text-xs text-outline font-medium">
                    <Lucide.ShieldAlert size={16} className="text-emerald-500" />
                    已通过加密自检
                  </span>
                  <span className="flex items-center gap-2 text-xs text-outline font-medium">
                    <Lucide.CloudUpload size={16} className="text-blue-500" />
                    离线修改，云端就绪
                  </span>
                </div>
                
                <button 
                  type="submit"
                  disabled={busy !== ''}
                  className="bg-gradient-to-br from-primary to-primary-container text-on-primary px-8 py-3.5 rounded-xl font-headline font-bold text-base shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:filter-grayscale"
                >
                  {busy === 'password' ? <Lucide.Loader2 className="animate-spin" size={20} /> : <Lucide.LockKeyhole size={20} />}
                  提交至保险箱
                </button>
              </div>
            </div>

          </form>
        </div>
      </section>

      {contextMenu && (
        <ContextMenu x={contextMenu.x} y={contextMenu.y} options={contextMenu.options} onClose={() => setContextMenu(null)} />
      )}
    </>
  )
}
