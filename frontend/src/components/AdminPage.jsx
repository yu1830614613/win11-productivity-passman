import React, { useMemo, useState, useEffect } from 'react'
import { Panel } from './ui/Panel'
import { Pager } from './ui/Pager'
import * as Lucide from 'lucide-react'

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50]

export function AdminPage({
  user, isAdmin, setPage, homeStats, syncStatus,
  users, filteredUsers, userPageData, userPager, setUserPager,
  system, busy, adminError,
  updateUserPager, refreshAdminNow, withBusy, setSystem, notify, api,
}) {
  const [greeting, setGreeting] = useState('')

  useEffect(() => {
    const hour = new Date().getHours()
    if (hour < 6) setGreeting('凌晨好')
    else if (hour < 12) setGreeting('早上好')
    else if (hour < 14) setGreeting('中午好')
    else if (hour < 18) setGreeting('下午好')
    else setGreeting('晚上好')
  }, [])

  const statIcons = {
    'notes': <Lucide.FileText size={32} className="text-emerald-500" />,
    'passwords': <Lucide.Lock size={32} className="text-primary" />,
    'todos': <Lucide.CheckSquare size={32} className="text-amber-500" />
  }

  const statBg = {
    'notes': 'bg-emerald-500/10',
    'passwords': 'bg-primary/10',
    'todos': 'bg-amber-500/10'
  }

  return (
    <div className="admin-dashboard container-fluid relative w-full h-full overflow-y-auto no-scrollbar" style={{ padding: 'var(--space-2xl) var(--space-xl)' }}>
      
      {/* ---------- 通用仪表盘区域 ---------- */}
      <div className="mb-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <h1 className="text-4xl font-headline font-extrabold mb-2 text-on-surface flex items-center gap-3">
          {greeting}，{user?.name || '用户'} <span className="inline-block animate-bounce origin-bottom-right">👋</span>
        </h1>
        <p className="text-outline text-lg">欢迎来到 Passman，您的个人数字资产大本营。</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
        {homeStats?.map((stat, idx) => (
          <div key={idx} 
               onClick={() => setPage(stat.pageKey)}
               className="group relative overflow-hidden bg-surface rounded-2xl p-6 border border-outline-variant/10 shadow-sm hover:shadow-md hover:border-primary/30 transition-all cursor-pointer">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-outline font-semibold mb-1 uppercase tracking-widest text-xs">{stat.label}</p>
                <div className="text-5xl font-extrabold text-on-surface font-headline">{stat.value}</div>
              </div>
              <div className={`p-4 rounded-2xl ${statBg[stat.pageKey] || 'bg-surface-container'}`}>
                {statIcons[stat.pageKey] || <Lucide.Database size={32} className="text-outline" />}
              </div>
            </div>
            
            <div className="mt-6 flex items-center text-xs font-semibold text-primary opacity-0 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-300">
              前去管理 <Lucide.ArrowRight size={14} className="ml-1" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-12 animate-in fade-in slide-in-from-bottom-8 duration-700">
        {/* 安全与同步卡片 */}
        <div className="bg-surface rounded-2xl p-6 border border-outline-variant/10 shadow-sm flex flex-col justify-center relative overflow-hidden">
           <div className="absolute -right-10 -top-10 opacity-5 pointer-events-none">
             <Lucide.ShieldCheck size={200} />
           </div>
           <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-on-surface">
             <Lucide.ShieldCheck className="text-emerald-500" /> 数据安全状态
           </h3>
           <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low border border-outline-variant/5 hover:bg-surface-container transition-colors">
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-600"><Lucide.LockKeyhole size={18} /></div>
                    <div>
                      <div className="font-semibold text-sm">本地加密防护</div>
                      <div className="text-xs text-outline">已开启 AES-256 底层隔离</div>
                    </div>
                 </div>
                 <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-500/10 px-2 py-1 rounded-full"><Lucide.Check size={12}/> 健康</div>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low border border-outline-variant/5 hover:bg-surface-container transition-colors cursor-pointer" onClick={() => setPage('sync')}>
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary"><Lucide.CloudSync size={18} /></div>
                    <div>
                      <div className="font-semibold text-sm">云端同步服务</div>
                      <div className="text-xs text-outline">{syncStatus?.lastSyncedAt ? `上次同步: ${new Date(syncStatus.lastSyncedAt).toLocaleString()}` : '尚未进行跨端同步'}</div>
                    </div>
                 </div>
                 <div className={`flex items-center gap-1.5 text-xs font-bold px-2 py-1 rounded-full ${syncStatus?.status?.includes('成功') ? 'text-emerald-600 bg-emerald-500/10' : 'text-amber-600 bg-amber-500/10'}`}>
                    {syncStatus?.status?.includes('成功') ? <Lucide.Check size={12}/> : <Lucide.RefreshCcw size={12} className="animate-spin" />} {syncStatus?.status || '未同步'}
                 </div>
              </div>
           </div>
        </div>

        {/* 快捷操作卡片 */}
        <div className="bg-surface rounded-2xl p-6 border border-outline-variant/10 shadow-sm flex flex-col justify-center">
           <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-on-surface">
             <Lucide.Zap className="text-amber-500" /> 快速导航
           </h3>
           <div className="grid grid-cols-2 gap-3 h-full">
              <button onClick={() => setPage('passwords')} className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-surface-container-low hover:bg-surface-container-highest border border-outline-variant/5 transition-colors text-on-surface font-semibold text-sm group">
                 <Lucide.Key size={24} className="text-primary opacity-80 group-hover:scale-110 transition-transform" />
                 添加密码
              </button>
              <button onClick={() => setPage('notes')} className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-surface-container-low hover:bg-surface-container-highest border border-outline-variant/5 transition-colors text-on-surface font-semibold text-sm group">
                 <Lucide.PenTool size={24} className="text-emerald-500 opacity-80 group-hover:scale-110 transition-transform" />
                 记录灵感
              </button>
              <button onClick={() => setPage('todos')} className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-surface-container-low hover:bg-surface-container-highest border border-outline-variant/5 transition-colors text-on-surface font-semibold text-sm group">
                 <Lucide.ListTodo size={24} className="text-amber-500 opacity-80 group-hover:scale-110 transition-transform" />
                 规划任务
              </button>
              <button onClick={() => setPage('settings')} className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-surface-container-low hover:bg-surface-container-highest border border-outline-variant/5 transition-colors text-on-surface font-semibold text-sm group">
                 <Lucide.MonitorSmartphone size={24} className="text-indigo-500 opacity-80 group-hover:scale-110 transition-transform" />
                 个性化体验
              </button>
           </div>
        </div>
      </div>

      {/* ---------- 管理员专属区域 ---------- */}
      {isAdmin && (
        <div className="animate-in fade-in slide-in-from-bottom-10 duration-1000">
          <div className="flex items-center gap-4 my-8">
            <div className="h-px bg-outline-variant/20 flex-1"></div>
            <div className="text-xs font-bold text-error uppercase tracking-widest px-4 py-1 bg-error/10 border border-error/20 rounded-full flex items-center gap-2">
               <Lucide.ShieldAlert size={14} /> 管理员控制台
            </div>
            <div className="h-px bg-outline-variant/20 flex-1"></div>
          </div>

          {/* 顶部：系统级别配置卡片 */}
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lucide.Settings size={24} color="var(--color-primary)" /> 系统全局配置
          </h2>
          
          <div className="admin-config-grid" style={{
            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-md)', marginBottom: 'var(--space-2xl)'
          }}>
            {[
              { key: 'syncEnabled', label: '自动数据同步', desc: '开启后系统每30秒将本地数据自动推送到云端。', icon: <Lucide.CloudUpload size={24} />, action: 'system-sync', field: 'syncEnabled' },
              { key: 'emailResetEnabled', label: '邮箱找回功能', desc: '允许终端用户在未登录状态下通过安全邮箱重置密码。', icon: <Lucide.Mail size={24} />, action: 'system-email', field: 'emailResetEnabled' },
              { key: 'auditLog', label: '核心审计日志', desc: '系统底层默认记录所有敏感操作，为了数据安全此开关强制保持开启。', icon: <Lucide.ShieldCheck size={24} />, action: null, field: 'auditLog' },
            ].map(({ key, label, desc, icon, action, field }) => (
              <div key={key} style={{
                background: 'var(--color-surface)', padding: 'var(--space-xl)', borderRadius: 'var(--radius-lg)', 
                border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-sm)', display: 'flex', flexDirection: 'column'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-md)' }}>
                  <div style={{ padding: 12, borderRadius: 'var(--radius-md)', background: system[key] ? 'rgba(217,119,6,0.1)' : 'var(--color-surface-2)', color: system[key] ? 'var(--color-cta)' : 'var(--color-text-muted)' }}>
                    {icon}
                  </div>
                  <div>
                    {action ? (
                      <button type="button" className={`toggle-btn ${system[key] ? 'active' : ''}`} style={{ zoom: 1.2 }}
                        onClick={async () => {
                          await withBusy(action, async () => {
                            const next = await api.admin.updateSystem({ [field]: !system[field] })
                            setSystem(next)
                            notify(`${label}已${next[field] ? '开启' : '关闭'}`)
                          })
                        }} disabled={busy !== ''}>
                        <span className="toggle-knob" />
                      </button>
                    ) : (
                      <span className={system[key] ? 'tag tag-success' : 'tag'}>{system[key] ? '强制开启' : '关闭'}</span>
                    )}
                  </div>
                </div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 8 }}>{label}</h3>
                <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', lineHeight: 1.5, flex: 1 }}>{desc}</p>
              </div>
            ))}
          </div>

          {/* 下方：标准用户数据列表 */}
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lucide.Users size={24} color="var(--color-primary)" /> 用户账户管理
          </h2>
          
          <Panel style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg)', borderBottom: '1px solid var(--color-border)', display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'center', background: 'var(--color-surface-2)' }}>
              <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 300 }}>
                <div className="input-wrap search-wrap" style={{ flex: 1, maxWidth: 400, background: '#fff', border: '1px solid var(--color-border)' }}>
                  <span className="input-icon"><Lucide.Search size={16} /></span>
                  <input placeholder="关键字检索：用户名、邮箱..." className="border-none w-full outline-none indent-8 py-2 bg-transparent" value={userPager.query} onChange={(e) => updateUserPager({ query: e.target.value })} />
                </div>
                <select style={{ width: 140, background: '#fff', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }} value={userPager.pageSize} onChange={(e) => setUserPager((prev) => ({ ...prev, pageSize: Number(e.target.value), page: 1 }))}>
                  {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} 行 / 页</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <span className="text-sm text-outline">当前共筛出 <strong className="text-primary">{userPageData.total}</strong> 个账户</span>
                <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-outline-variant/30 hover:bg-surface-container transition-colors text-sm font-medium" onClick={refreshAdminNow} disabled={busy !== ''}>
                  <Lucide.RefreshCw size={14} className={busy ? 'animate-spin text-primary' : 'text-primary'} /> 刷新表单
                </button>
              </div>
            </div>

            <div className="overflow-x-auto min-h-[400px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface border-b-2 border-outline-variant/10">
                    <th className="py-4 px-6 font-semibold text-outline text-sm">头像</th>
                    <th className="py-4 px-6 font-semibold text-outline text-sm">账户与邮箱</th>
                    <th className="py-4 px-6 font-semibold text-outline text-sm">系统角色</th>
                    <th className="py-4 px-6 font-semibold text-outline text-sm">最后活跃</th>
                    <th className="py-4 px-6 font-semibold text-outline text-sm">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {userPageData.pageItems.map((u) => (
                    <tr key={u.id} className="border-b border-outline-variant/10 hover:bg-surface-container-lowest transition-colors">
                      <td className="py-4 px-6">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white shadow-sm ${u.role === 'admin' ? 'bg-error' : 'bg-primary'}`}>
                          {u.name?.slice(0, 1)?.toUpperCase() || 'U'}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="font-semibold text-on-surface">{u.name}</div>
                        <div className="text-xs text-outline mt-1">{u.email}</div>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold tracking-wider ${u.role === 'admin' ? 'bg-error/10 text-error border border-error/20' : 'bg-surface-container-high text-on-surface-variant'}`}>
                          {u.role === 'admin' ? '超级管理员' : '普通信赖用户'}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-sm text-outline">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('zh-CN', { hour12: false }) : '—'}
                      </td>
                      <td className="py-4 px-6">
                        <button className="px-3 py-1.5 rounded-lg border border-outline-variant/20 hover:bg-surface-container text-xs font-medium transition-colors" disabled>
                          管理授权
                        </button>
                      </td>
                    </tr>
                  ))}
                  {userPageData.pageItems.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-12 text-center text-outline">
                        <Lucide.Inbox size={48} className="opacity-30 mx-auto mb-4" />
                        <p>当前条件未检索到任何用户记录</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-outline-variant/10 bg-surface">
              <Pager page={userPageData.page} totalPages={userPageData.totalPages} total={userPageData.total} busy={busy} onChange={(next) => setUserPager((prev) => ({ ...prev, page: next }))} />
            </div>
          </Panel>

          {adminError && <div className="mt-6 p-4 rounded-xl bg-error/10 border border-error/20 text-error font-medium flex items-center gap-2"><Lucide.AlertTriangle size={18}/> {adminError}</div>}
        </div>
      )}
    </div>
  )
}
