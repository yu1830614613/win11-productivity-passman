import React from 'react'
import { Panel } from './ui/Panel'
import { Pager } from './ui/Pager'
import * as Lucide from 'lucide-react'

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50]

export function AdminPage({
  users, filteredUsers, userPageData, userPager, setUserPager,
  system, busy, adminError,
  updateUserPager, refreshAdminNow, withBusy, setSystem, notify, api,
}) {
  return (
    <div className="admin-dashboard container-fluid" style={{ padding: 'var(--space-xl)', height: '100%', overflowY: 'auto' }}>
      
      {/* 顶部：系统级别配置卡片 (横向网格铺开) */}
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Lucide.Settings size={24} color="var(--color-primary)" /> 系统全局配置
      </h2>
      
      <div className="admin-config-grid" style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-md)', marginBottom: 'var(--space-2xl)'
      }}>
        {[
          { key: 'syncEnabled', label: '自动数据同步', desc: '开启后系统每30秒将本地数据自动推送到云端。', icon: <Lucide.CloudSync size={24} />, action: 'system-sync', field: 'syncEnabled' },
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

      {/* 下方：标准用户数据列表 (表格铺陈) */}
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Lucide.Users size={24} color="var(--color-primary)" /> 用户账户管理
      </h2>
      
      <Panel style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: 'var(--space-lg)', borderBottom: '1px solid var(--color-border)', display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'center', background: 'var(--color-surface-2)' }}>
          <div style={{ display: 'flex', gap: 12, flex: 1, minWidth: 300 }}>
            <div className="input-wrap search-wrap" style={{ flex: 1, maxWidth: 400, background: '#fff' }}>
              <span className="input-icon"><Lucide.Search size={16} /></span>
              <input placeholder="关键字检索：用户名、邮箱..." value={userPager.query} onChange={(e) => updateUserPager({ query: e.target.value })} />
            </div>
            <select style={{ width: 140, background: '#fff' }} value={userPager.pageSize} onChange={(e) => setUserPager((prev) => ({ ...prev, pageSize: Number(e.target.value), page: 1 }))}>
              {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} 行 / 页</option>)}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>当前共筛选出 <strong>{userPageData.total}</strong> 个账户</span>
            <button className="btn-secondary" onClick={refreshAdminNow} disabled={busy !== ''} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Lucide.RefreshCw size={14} className={busy ? 'spin' : ''} /> 刷新数据表
            </button>
          </div>
        </div>

        {/* 核心表格区域 */}
        <div className="table-responsive" style={{ overflowX: 'auto', minHeight: 400 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'var(--color-surface)', borderBottom: '2px solid var(--color-border)' }}>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--color-text-muted)' }}>头像</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--color-text-muted)' }}>账户与邮箱</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--color-text-muted)' }}>系统角色</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--color-text-muted)' }}>最后活跃时间</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--color-text-muted)' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {userPageData.pageItems.map((u) => (
                <tr key={u.id} style={{ borderBottom: '1px solid var(--color-border)', transition: 'background 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = 'var(--color-surface-2)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '50%', background: u.role === 'admin' ? 'var(--color-cta)' : 'var(--color-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '1.1rem' }}>
                      {u.name?.slice(0, 1)?.toUpperCase() || 'U'}
                    </div>
                  </td>
                  <td style={{ padding: '16px 24px' }}>
                    <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--color-text)' }}>{u.name}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: 4 }}>{u.email}</div>
                  </td>
                  <td style={{ padding: '16px 24px' }}>
                    <span className={u.role === 'admin' ? 'tag tag-primary' : 'tag tag-default'} style={{ padding: '6px 12px', borderRadius: 20 }}>
                      {u.role === 'admin' ? '超级管理员' : '普通信赖用户'}
                    </span>
                  </td>
                  <td style={{ padding: '16px 24px', color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('zh-CN', { hour12: false }) : '—'}
                  </td>
                  <td style={{ padding: '16px 24px' }}>
                    <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.85rem' }} disabled>
                      管理授权
                    </button>
                  </td>
                </tr>
              ))}
              {userPageData.pageItems.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ padding: '48px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                    <Lucide.Inbox size={48} opacity={0.3} style={{ margin: '0 auto 16px' }} />
                    <p>当前条件未检索到任何用户记录</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ padding: 'var(--space-md) var(--space-lg)', borderTop: '1px solid var(--color-border)', background: 'var(--color-surface)' }}>
          <Pager page={userPageData.page} totalPages={userPageData.totalPages} total={userPageData.total} busy={busy} onChange={(next) => setUserPager((prev) => ({ ...prev, page: next }))} />
        </div>
      </Panel>

      {adminError && <div className="error banner" style={{ marginTop: 'var(--space-xl)', borderRadius: 'var(--radius-lg)' }}>{adminError}</div>}
    </div>
  )
}
