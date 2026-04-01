import React, { useState, useEffect, useRef } from 'react'
import * as Lucide from 'lucide-react'
import { api } from '../api'

// Using Lucide icons to approximate the Material Symbols used in Stitch UI
const NAV_ITEMS = [
  { key: 'admin',     label: '仪表盘', icon: <Lucide.LayoutDashboard size={24} /> },
  { key: 'passwords', label: '密码库', icon: <Lucide.Lock size={24} /> },
  { key: 'notes',     label: '笔记',   icon: <Lucide.FileText size={24} /> },
  { key: 'todos',     label: '任务',   icon: <Lucide.CheckSquare size={24} /> },
  { key: 'sync',      label: '云同步', icon: <Lucide.RefreshCcw size={24} /> },
]

export function Sidebar({ page, setPage, user, busy, logout, syncStatus }) {
  const isAdmin = user?.role === 'admin'
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [isSearching, setIsSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults(null)
      return
    }
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const res = await api.search(searchQuery.trim())
        setSearchResults(res)
      } catch (err) {
        console.error('Search failed:', err)
      } finally {
        setIsSearching(false)
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Show all nav items
  const visibleNavItems = NAV_ITEMS

  return (
    <>
      <aside className="fixed left-0 top-0 h-full z-40 flex flex-col items-center py-6 w-20 border-r border-transparent bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-xl transition-all">
        <div className="mb-10 text-xl font-bold text-slate-900 dark:text-white font-headline" title="Passman AI">
          Pass
        </div>

        <nav className="flex flex-col gap-6 flex-1 w-full items-center">
          {visibleNavItems.map(({ key, label, icon }) => {
            const isActive = page === key
            return (
              <button
                key={key}
                onClick={() => setPage(key)}
                disabled={busy !== ''}
                title={label}
                className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-300 scale-95 active:scale-90 ${
                  isActive
                    ? 'bg-primary/10 text-primary shadow-[0_0_15px_rgba(0,82,209,0.2)]'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {icon}
              </button>
            )
          })}
        </nav>

        <div className="flex flex-col gap-6 mt-auto w-full items-center">
          <button 
            className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-300 scale-95 active:scale-90 ${page === 'settings' ? 'bg-primary/10 text-primary' : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
            title="偏好设置"
            onClick={() => setPage('settings')}
          >
            <Lucide.Settings size={24} />
          </button>
          
          <div className="relative group flex items-center justify-center w-12 h-12 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="退出登录" onClick={logout}>
            <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary/20 bg-primary/10 flex items-center justify-center text-primary font-bold">
               {String(user?.name || 'U').charAt(0).toUpperCase()}
            </div>
            {/* Tooltip for logout */}
            <div className="absolute left-14 bg-surface-container-high text-on-surface text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap shadow-lg transition-opacity">
              退出登录
            </div>
          </div>
        </div>
      </aside>

      {/* Modern Top App Bar */}
      <header className="fixed top-0 right-0 left-20 z-30 flex justify-between items-center px-8 h-16 bg-white/50 dark:bg-slate-950/50 backdrop-blur-md border-b border-outline-variant/10">
        <div className="flex items-center gap-4">
          <div className="font-headline font-semibold text-xl text-on-surface tracking-tight">
            Passman AI
          </div>
          <div className="hidden md:flex ml-6 h-6 items-center gap-2 pl-6 border-l border-outline-variant/20">
            <span className={`w-2 h-2 rounded-full ${syncStatus?.status?.includes('成功') ? 'bg-green-500' : 'bg-amber-500'}`}></span>
            <span className="text-xs font-medium text-slate-500">{syncStatus?.status || '未同步'}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="relative group hidden sm:block" ref={dropdownRef}>
            <Lucide.Search className="absolute left-3 top-1/2 -translate-y-1/2 text-outline/50 w-4 h-4" />
            {isSearching && <Lucide.Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 text-primary w-4 h-4 animate-spin" />}
            <input 
              className="bg-surface-container-high border-none rounded-full py-2 pl-10 pr-10 text-sm w-48 lg:w-72 focus:ring-2 focus:ring-primary/20 transition-all focus:outline-none text-on-surface" 
              placeholder="在线全域搜索 (包含密码、笔记、任务)..." 
              type="text"
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value)
                setShowDropdown(true)
              }}
              onFocus={() => { if (searchQuery) setShowDropdown(true) }}
            />
            
            {showDropdown && searchResults && (
              <div className="absolute top-12 right-0 w-80 bg-surface rounded-2xl shadow-xl border border-outline-variant/20 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="max-h-96 overflow-y-auto p-2">
                  
                  {/* Results: Passwords */}
                  {searchResults.passwords?.length > 0 && (
                    <div className="mb-2">
                      <div className="text-xs font-semibold text-primary px-3 py-1 bg-primary/5 rounded-lg mb-1 flex items-center gap-1.5 uppercase tracking-wider"><Lucide.Lock size={12}/> 密码库</div>
                      {searchResults.passwords.map(p => (
                        <div key={p.id} onClick={() => { setShowDropdown(false); setPage('passwords'); }} className="px-3 py-2 hover:bg-surface-container-high rounded-xl cursor-pointer transition-colors">
                          <div className="text-sm font-medium text-on-surface truncate">{p.title || p.name}</div>
                          <div className="text-xs text-outline truncate">{p.username}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Results: Notes */}
                  {searchResults.notes?.length > 0 && (
                    <div className="mb-2">
                      <div className="text-xs font-semibold text-emerald-600 px-3 py-1 bg-emerald-500/10 rounded-lg mb-1 flex items-center gap-1.5 uppercase tracking-wider"><Lucide.FileText size={12}/> 笔记</div>
                      {searchResults.notes.map(n => (
                        <div key={n.id} onClick={() => { setShowDropdown(false); setPage('notes'); }} className="px-3 py-2 hover:bg-surface-container-high rounded-xl cursor-pointer transition-colors">
                          <div className="text-sm font-medium text-on-surface truncate">{n.title}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Results: Todos */}
                  {searchResults.todos?.length > 0 && (
                    <div className="mb-2">
                      <div className="text-xs font-semibold text-amber-600 px-3 py-1 bg-amber-500/10 rounded-lg mb-1 flex items-center gap-1.5 uppercase tracking-wider"><Lucide.CheckSquare size={12}/> 任务</div>
                      {searchResults.todos.map(t => (
                        <div key={t.id} onClick={() => { setShowDropdown(false); setPage('todos'); }} className="px-3 py-2 hover:bg-surface-container-high rounded-xl cursor-pointer transition-colors flex justify-between items-center">
                          <div className="text-sm font-medium text-on-surface truncate">{t.title}</div>
                          {t.is_done && <Lucide.Check size={14} className="text-emerald-500" />}
                        </div>
                      ))}
                    </div>
                  )}

                  {(!searchResults.passwords?.length && !searchResults.notes?.length && !searchResults.todos?.length) && (
                    <div className="p-6 text-center text-outline text-sm">
                      <Lucide.SearchX size={24} className="mx-auto mb-2 opacity-30" />
                      没有找到匹配的结果
                    </div>
                  )}
                  
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
    </>
  )
}
