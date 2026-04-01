import React, { useState } from 'react'

function EyeIcon({ open }) {
  return open ? (
    <span className="material-symbols-outlined text-lg" data-icon="visibility_off">visibility_off</span>
  ) : (
    <span className="material-symbols-outlined text-lg" data-icon="visibility">visibility</span>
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
    <main className="min-h-screen flex flex-col md:flex-row text-on-surface antialiased overflow-hidden">
      {/* Left Panel: Minimalist Branding & Narrative */}
      <section className="hidden md:flex relative w-1/2 bg-surface-container-low items-center justify-center p-24 overflow-hidden">
        {/* Background Abstract Elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] bg-primary/5 asymmetric-shape blur-3xl"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-secondary-container/20 asymmetric-shape blur-3xl"></div>
        
        <div className="relative z-10 max-w-lg">
          {/* Brand Identity */}
          <div className="flex items-center gap-3 mb-12">
            <div className="w-12 h-12 bg-gradient-to-br from-primary to-primary-container rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
              <span className="material-symbols-outlined text-white text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>lock</span>
            </div>
            <h1 className="font-headline font-extrabold text-3xl tracking-tight text-on-surface">Passman AI</h1>
          </div>

          {/* Tagline */}
          <div className="space-y-6">
            <h2 className="font-headline font-bold text-5xl leading-tight text-on-surface tracking-tighter">
              安全存储您的数字资产，跨设备同步
            </h2>
            <p className="text-lg text-on-surface-variant leading-relaxed opacity-80">
              让工作流从未如此流畅。基于端到端加密技术，Passman 为您的隐私与生产力提供工业级的数字防护。
            </p>
          </div>

          {/* Illustration / Glassmorphism Visual */}
          <div className="mt-16 glass-card rounded-2xl p-8 border border-outline-variant/10 shadow-2xl">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-3 h-3 rounded-full bg-error/20"></div>
              <div className="w-3 h-3 rounded-full bg-tertiary-fixed-dim"></div>
              <div className="w-3 h-3 rounded-full bg-primary-fixed-dim"></div>
            </div>
            <div className="space-y-4">
              <div className="h-4 w-3/4 bg-surface-container-highest rounded-full"></div>
              <div className="h-4 w-1/2 bg-surface-container-highest rounded-full opacity-60"></div>
              <div className="grid grid-cols-3 gap-4 pt-4">
                <div className="h-20 bg-primary/10 rounded-xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary">cloud_sync</span>
                </div>
                <div className="h-20 bg-primary/5 rounded-xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary/40">shield_lock</span>
                </div>
                <div className="h-20 bg-primary/5 rounded-xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary/40">bolt</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right Panel: Login Form */}
      <section className="flex-1 flex flex-col bg-surface items-center justify-center p-8 md:p-24 relative">
        <div className="w-full max-w-md z-10">
          {/* Header for Mobile */}
          <div className="md:hidden flex flex-col items-center mb-12">
            <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary-container rounded-lg flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-white text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>lock</span>
            </div>
            <h1 className="font-headline font-bold text-2xl">Passman AI</h1>
          </div>

          {/* Form Heading */}
          <div className="mb-10 text-center md:text-left">
            <h2 className="font-headline font-bold text-3xl mb-2">
              {authMode === 'register' ? '开始您的旅程' : '欢迎回来'}
            </h2>
            <p className="text-on-surface-variant text-sm">
              {authMode === 'login' ? '请输入您的凭据以访问您的保险库' : '填写基本信息以创建一个新的安全中心'}
            </p>
          </div>

          {/* Form Errors */}
          {formError && (
            <div className="mb-6 p-4 bg-error-container text-on-error-container rounded-xl text-sm font-medium border border-error/20 flex gap-3 items-start">
               <span className="material-symbols-outlined text-error">error</span>
               {formError}
            </div>
          )}

          {/* Login Form */}
          <form className="space-y-6" onSubmit={submitAuth}>
            
            {authMode === 'register' && (
              <div className="space-y-2">
                <label className="text-sm font-semibold text-on-surface-variant ml-1" htmlFor="name">全名</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="material-symbols-outlined text-outline text-lg">badge</span>
                  </div>
                  <input 
                    type="text" 
                    id="name" 
                    name="name" 
                    className="block w-full pl-11 pr-4 py-4 bg-surface-container-high border-none rounded-xl focus:ring-4 focus:ring-primary/10 transition-all text-on-surface placeholder-outline/50" 
                    placeholder="您的姓名"
                    value={authForm.name || ''}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm font-semibold text-on-surface-variant ml-1" htmlFor="email">账号 / 邮箱</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-outline text-lg">person</span>
                </div>
                <input 
                  type="text" 
                  id="email" 
                  name="email" 
                  className="block w-full pl-11 pr-4 py-4 bg-surface-container-high border-none rounded-xl focus:ring-4 focus:ring-primary/10 transition-all text-on-surface placeholder-outline/50" 
                  placeholder="name@example.com"
                  value={authForm.identifier || authForm.email || ''}
                  onChange={(e) => setAuthForm({ ...authForm, identifier: e.target.value, email: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center px-1">
                <label className="text-sm font-semibold text-on-surface-variant" htmlFor="password">访问密码</label>
                {authMode === 'login' && (
                  <button type="button" onClick={() => switchMode('forgot')} className="text-xs font-medium text-primary hover:text-primary-container transition-colors">忘记密码？</button>
                )}
              </div>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <span className="material-symbols-outlined text-outline text-lg">key</span>
                </div>
                <input 
                  type={showPassword ? "text" : "password"} 
                  id="password" 
                  name="password" 
                  className="block w-full pl-11 pr-12 py-4 bg-surface-container-high border-none rounded-xl focus:ring-4 focus:ring-primary/10 transition-all text-on-surface placeholder-outline/50" 
                  placeholder="••••••••••••"
                  value={authForm.password || ''}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-outline hover:text-primary transition-colors"
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={busy !== ''}
              className="w-full py-4 px-6 bg-gradient-to-r from-primary to-primary-container text-white font-bold rounded-xl shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-4 disabled:opacity-70 disabled:filter-grayscale"
            >
              {busy ? '处理中...' : (authMode === 'login' ? '立即登录' : '立即注册')}
              {!busy && <span className="material-symbols-outlined text-lg">arrow_forward</span>}
            </button>
          </form>

          {/* Footer Actions */}
          <div className="mt-10 text-center">
            <p className="text-on-surface-variant text-sm flex justify-center items-center">
              {authMode === 'login' ? '还没有账号？' : '已有账号？'} 
              <button 
                type="button"
                onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                className="font-bold text-primary hover:underline decoration-2 underline-offset-4 ml-2"
              >
                {authMode === 'login' ? '前往注册' : '返回登录'}
              </button>
            </p>
          </div>

          <div className="mt-8 text-center text-xs text-outline flex items-center justify-center gap-2">
             <span className="w-2 h-2 rounded-full bg-tertiary"></span>
             演示通道: admin@example.com / admin123
          </div>

          {/* Feature Badges */}
          <div className="mt-16 flex flex-wrap justify-center md:justify-start gap-6 border-t border-outline-variant/10 pt-10">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center">
                <span className="material-symbols-outlined text-sm text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
              </div>
              <span className="text-xs font-medium text-on-surface-variant">端到端加密</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center">
                <span className="material-symbols-outlined text-sm text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>speed</span>
              </div>
              <span className="text-xs font-medium text-on-surface-variant">轻量响应</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center">
                <span className="material-symbols-outlined text-sm text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>sync</span>
              </div>
              <span className="text-xs font-medium text-on-surface-variant">云端同步</span>
            </div>
          </div>
        </div>

        {/* Background Decorative Elements for Right Panel */}
        <div className="absolute top-0 right-0 p-8 flex gap-4">
          <button className="w-10 h-10 rounded-full border border-outline-variant/20 flex items-center justify-center text-outline hover:bg-surface-container transition-colors">
            <span className="material-symbols-outlined text-lg">help_outline</span>
          </button>
          <button className="w-10 h-10 rounded-full border border-outline-variant/20 flex items-center justify-center text-outline hover:bg-surface-container transition-colors">
            <span className="material-symbols-outlined text-lg">translate</span>
          </button>
        </div>
      </section>
    </main>
  )
}
