import React from 'react'
import * as Lucide from 'lucide-react'

// Professional icons from Lucide
const NAV_ITEMS = [
  {
    key: 'notes', label: '我的笔记',
    icon: <Lucide.Edit3 size={20} />,
  },
  {
    key: 'passwords', label: '密码保险箱',
    icon: <Lucide.Key size={20} />,
  },
  {
    key: 'todos', label: '待办任务',
    icon: <Lucide.CheckCircle size={20} />,
  },
  {
    key: 'sync', label: '云端同步',
    icon: <Lucide.Cloud size={20} />,
  },
  {
    key: 'settings', label: '偏好设置',
    icon: <Lucide.Palette size={20} />,
  },
]

const ADMIN_ITEM = {
  key: 'admin', label: '管理后台',
  icon: <Lucide.Settings size={20} />,
}

export function Sidebar({ page, setPage, user, busy, logout, syncStatus }) {
  const isAdmin = user?.role === 'admin'
  const navItems = [...NAV_ITEMS, ...(isAdmin ? [ADMIN_ITEM] : [])]

  return (
    <aside className="app-sidebar">
      <div className="sidebar-header" style={{ padding: 'var(--space-lg)', borderBottom: '1px solid var(--color-sidebar-hover)' }}>
        <h2 className="app-logo" style={{ fontSize: '2rem', color: 'var(--color-sidebar-text)', marginBottom: '0' }}>Passman</h2>
        <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>AI Productivity Suite</p>
      </div>

      <nav className="sidebar-nav" style={{ padding: 'var(--space-md)', flex: 1 }}>
        {navItems.map(({ key, label, icon }) => (
          <button
            key={key}
            type="button"
            className={`nav-item ${page === key ? 'active' : ''}`}
            onClick={() => setPage(key)}
            disabled={busy !== ''}
            style={{
              display: 'flex',
              alignItems: 'center',
              width: '100%',
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              color: page === key ? 'var(--color-text-on-cta)' : 'var(--color-sidebar-text)',
              opacity: page === key ? 1 : 0.8,
              background: page === key ? 'var(--color-cta)' : 'transparent',
              marginBottom: 'var(--space-xs)',
              textAlign: 'left',
              transition: 'all var(--transition-fast)',
              cursor: 'pointer'
            }}
          >
            <span className="icon" style={{ marginRight: '12px', display: 'flex' }}>{icon}</span>
            <span className="label" style={{ fontWeight: page === key ? 600 : 400 }}>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer" style={{ padding: 'var(--space-lg)', background: 'var(--color-sidebar-hover)' }}>
        <div className="user-info" style={{ display: 'flex', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
          <div className="avatar" style={{ 
            width: 40, height: 40, borderRadius: 'var(--radius-full)', 
            background: 'var(--color-cta)', color: 'var(--color-text-on-cta)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, marginRight: '12px'
          }}>
            {String(user.name || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="details">
            <div className="name" style={{ fontWeight: 600 }}>{user.name}</div>
            <div className="role" style={{ fontSize: '0.75rem', opacity: 0.6 }}>{isAdmin ? '系统管理员' : '高级用户'}</div>
          </div>
        </div>
        
        <div className="sync-status" style={{ fontSize: '0.7rem', display: 'flex', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
          <span className={`status-dot ${syncStatus.status.includes('成功') ? 'success' : 'danger'}`} 
            style={{ 
              width: 8, height: 8, borderRadius: '50%', marginRight: 8,
              background: syncStatus.status.includes('成功') ? 'var(--color-success)' : 'var(--color-danger)'
            }} 
          />
          {syncStatus.status}
        </div>

        <button 
          onClick={logout} 
          className="logout-btn"
          style={{ 
            width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', 
            background: 'var(--color-sidebar-hover)', color: 'var(--color-sidebar-text)', fontSize: '0.85rem'
          }}
        >
          退出当前账户
        </button>
      </div>
    </aside>
  )
}
