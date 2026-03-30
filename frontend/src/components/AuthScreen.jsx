import React, { useState } from 'react'

function EyeIcon({ open }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
  )
}

export function AuthScreen({ authMode, setAuthMode, authForm, setAuthForm, authPrefs, setAuthPrefs, doLogin, doForgot, busy, formError }) {
  const [showPassword, setShowPassword] = useState(false)

  const submitAuth = (event) => {
    event.preventDefault()
    if (busy !== '') return
    if (authMode === 'forgot') doForgot()
    else doLogin()
  }

  const switchMode = (nextMode) => {
    setAuthMode(nextMode)
    setAuthForm((prev) => ({
      ...prev,
      email: nextMode === 'forgot' ? (prev.email || prev.identifier) : prev.email,
      identifier: nextMode === 'login' ? (prev.identifier || prev.email) : prev.identifier,
      password: nextMode === 'forgot' ? '' : prev.password,
    }))
  }

  return (
    <div className="auth-container" style={{ 
      display: 'flex', height: '100vh', width: '100vw', 
      background: 'var(--color-background)', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-xl)'
    }}>
      <div className="auth-card-group" style={{ 
        display: 'flex', width: '1000px', height: '640px', 
        background: '#fff', borderRadius: 'var(--radius-xl)', overflow: 'hidden',
        boxShadow: 'var(--shadow-2xl)', border: '1px solid var(--color-border)'
      }}>
        {/* Left Hero */}
        <section className="auth-hero" style={{ 
          flex: 1, background: 'var(--color-primary)', color: 'white', padding: '60px',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between'
        }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', background: 'rgba(255,255,255,0.1)', borderRadius: 20, fontSize: '0.8rem', fontWeight: 600, marginBottom: 40 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              AI NATIVE PRODUCTIVITY
            </div>
            <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '3.5rem', lineHeight: 1, marginBottom: 24 }}>Passman<br/>Suite</h1>
            <p style={{ fontSize: '1.1rem', opacity: 0.9, lineHeight: 1.6, maxWidth: 320 }}>安全存储您的数字资产，跨设备同步，让工作流从未如此流畅。</p>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
             {[
               { icon: "✓", title: '端到端加密', desc: '本地优先，保障数据安全' },
               { icon: "⚡", title: '轻量响应', desc: '毫秒级启动与搜索体验' },
               { icon: "☁", title: '云端同步', desc: '支持私有部署与多端互通' }
             ].map((pt, i) => (
               <div key={i} style={{ display: 'flex', gap: 16 }}>
                 <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>{pt.icon}</div>
                 <div>
                   <div style={{ fontWeight: 700, fontSize: '1rem' }}>{pt.title}</div>
                   <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>{pt.desc}</div>
                 </div>
               </div>
             ))}
          </div>
        </section>

        {/* Right Form */}
        <section className="auth-form-side" style={{ flex: 1.1, padding: '60px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ marginBottom: 40 }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: 8, color: 'var(--color-primary)' }}>
              {authMode === 'register' ? '开始您的旅程' : '欢迎回来'}
            </h2>
            <p style={{ color: 'var(--color-text-muted)' }}>{authMode === 'login' ? '输入凭据以进入您的生产力工作区' : '填写基本信息以创建一个新的安全中心'}</p>
          </div>

          <form onSubmit={submitAuth} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {authMode === 'register' && (
              <div className="field-group">
                <label className="field-label">全名</label>
                <input style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', width: '100%' }} placeholder="您的姓名" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} />
              </div>
            )}
            <div className="field-group">
              <label className="field-label">账号 / 邮箱</label>
              <input style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', width: '100%' }} placeholder="admin@example.com" value={authForm.identifier || authForm.email} onChange={(e) => setAuthForm({ ...authForm, identifier: e.target.value, email: e.target.value })} />
            </div>
            <div className="field-group">
              <label className="field-label">访问密码</label>
              <input style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)', width: '100%' }} type="password" placeholder="••••••••" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
            </div>

            <button type="submit" className="btn-primary" style={{ padding: '14px', borderRadius: 'var(--radius-md)', marginTop: 10, fontWeight: 700 }} disabled={busy !== ''}>
              {busy ? '正在验证...' : authMode === 'login' ? '立即登录' : '立即注册'}
            </button>
            
            <div style={{ textAlign: 'center', marginTop: 12 }}>
               <button type="button" className="text-btn" style={{ fontSize: '0.9rem' }} onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>
                 {authMode === 'login' ? '还没有账号？前往注册' : '已有账号？返回登录'}
               </button>
            </div>
          </form>

          {formError && <div style={{ marginTop: 24, padding: '12px', background: '#FEF2F2', color: '#B91C1C', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', textAlign: 'center' }}>{formError}</div>}
          
          <div style={{ marginTop: 'auto', paddingTop: 40, borderTop: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-cta)' }}></span>
            演示通道: admin@example.com / admin123
          </div>
        </section>
      </div>
    </div>
  )
}
