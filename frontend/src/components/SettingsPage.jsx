import React from 'react'
import { Monitor, Type, Palette, LayoutTemplate, Check } from 'lucide-react'

const THEMES = [
  { id: 'light',  name: '纯白明亮',  sub: 'Light',   desc: '清爽明亮的白色背景，高对比度', color: '#ffffff', border: '#e5e7eb' },
  { id: 'warm',   name: '温暖石板',  sub: 'Warm',    desc: '柔和且护眼的暖色调',           color: '#f7f4f1', border: '#ddd5c8' },
  { id: 'dark',   name: '深邃极致',  sub: 'Dark',    desc: '适合夜间使用的极暗色调',       color: '#141517', border: '#2e3035' },
  { id: 'forest', name: '森林呼吸',  sub: 'Forest',  desc: '护眼的绿色基调',               color: '#2b3a31', border: '#3a5240' },
]

const FONT_SIZES = [
  { id: 'small',  name: '小号',  sub: 'Small',   desc: '13px，适合显示更多内容',   sample: 'text-xs' },
  { id: 'medium', name: '标准',  sub: 'Medium',  desc: '15px，推荐的阅读大小',     sample: 'text-sm' },
  { id: 'large',  name: '大号',  sub: 'Large',   desc: '17px，更加清晰易读',       sample: 'text-base' },
  { id: 'xlarge', name: '特大',  sub: 'X-Large', desc: '19px，关爱视力',           sample: 'text-lg' },
]

export function SettingsPage({ preferences, setPreferences }) {
  const handleThemeChange  = (id) => setPreferences(p => ({ ...p, theme: id }))
  const handleFontChange   = (id) => setPreferences(p => ({ ...p, fontSize: id }))

  return (
    <div className="w-full h-full overflow-y-auto bg-surface text-on-surface">
      <div className="max-w-3xl mx-auto px-8 py-10">

        {/* 页面标题 */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Monitor size={20} className="text-primary" />
            </div>
            <h1 className="text-2xl font-headline font-bold text-on-surface">个性化偏好</h1>
          </div>
          <p className="text-sm text-outline ml-13 pl-1">调整外观和字号，所有设置实时生效并永久保存在本地。</p>
        </div>

        {/* ── 主题选择 ── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Palette size={16} className="text-primary" />
            <h2 className="font-semibold text-base text-on-surface">外观皮肤</h2>
            <span className="text-[11px] text-outline font-medium bg-surface-container px-2 py-0.5 rounded-full">Theme</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {THEMES.map(theme => {
              const active = preferences.theme === theme.id
              return (
                <button
                  key={theme.id}
                  onClick={() => handleThemeChange(theme.id)}
                  className={`flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all duration-200 group ${
                    active
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-outline-variant/20 bg-surface-container-low hover:border-primary/30 hover:bg-surface-container'
                  }`}
                >
                  {/* 色板预览 */}
                  <div
                    className="w-10 h-10 rounded-xl shrink-0 border shadow-sm relative overflow-hidden"
                    style={{ background: theme.color, borderColor: theme.border }}
                  >
                    {/* 内部条纹装饰 */}
                    <div className="absolute bottom-0 left-0 right-0 h-3" style={{ background: theme.border, opacity: 0.5 }} />
                    {active && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Check size={16} className="text-primary drop-shadow" strokeWidth={3} />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-on-surface">{theme.name}</span>
                      <span className="text-[10px] text-outline font-medium">({theme.sub})</span>
                    </div>
                    <p className="text-xs text-outline mt-0.5 truncate">{theme.desc}</p>
                  </div>

                  {active && (
                    <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* ── 字号选择 ── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Type size={16} className="text-primary" />
            <h2 className="font-semibold text-base text-on-surface">界面字号</h2>
            <span className="text-[11px] text-outline font-medium bg-surface-container px-2 py-0.5 rounded-full">Font Size</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FONT_SIZES.map(size => {
              const active = preferences.fontSize === size.id
              return (
                <button
                  key={size.id}
                  onClick={() => handleFontChange(size.id)}
                  className={`flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all duration-200 ${
                    active
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-outline-variant/20 bg-surface-container-low hover:border-primary/30 hover:bg-surface-container'
                  }`}
                >
                  {/* 字号示意 */}
                  <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center font-bold font-headline ${
                    active ? 'bg-primary text-white' : 'bg-surface-container text-on-surface-variant'
                  } ${size.sample}`}>
                    Aa
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-on-surface">{size.name}</span>
                      <span className="text-[10px] text-outline font-medium">({size.sub})</span>
                    </div>
                    <p className="text-xs text-outline mt-0.5">{size.desc}</p>
                  </div>

                  {active && (
                    <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* ── 底部提示 ── */}
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-surface-container text-outline text-xs">
          <LayoutTemplate size={16} className="shrink-0" />
          <span>设置会实时生效，并保存在您的浏览器本地，不会同步到云端。</span>
        </div>

      </div>
    </div>
  )
}
