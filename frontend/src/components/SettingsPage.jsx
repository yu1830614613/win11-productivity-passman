import React from 'react'
import { Monitor, Type, Palette, LayoutTemplate } from 'lucide-react'

const THEMES = [
  { id: 'light', name: '纯白明亮 (Light)', desc: '清爽明亮的白色背景，高对比度', preview: '#ffffff' },
  { id: 'warm', name: '温暖石板 (Warm)', desc: '柔和且护眼的暖色调', preview: '#f7f4f1' },
  { id: 'dark', name: '深邃极致 (Dark)', desc: '适合夜间使用的极暗色调', preview: '#141517' },
  { id: 'forest', name: '森林呼吸 (Forest)', desc: '护眼的绿色基调', preview: '#2b3a31' },
]

const FONT_SIZES = [
  { id: 'small', name: '小号 (Small)', desc: '13px，适合显示更多内容' },
  { id: 'medium', name: '标准 (Medium)', desc: '15px，推荐的阅读大小' },
  { id: 'large', name: '大号 (Large)', desc: '17px，更加清晰易读' },
  { id: 'xlarge', name: '特大 (X-Large)', desc: '19px，关爱视力' },
]

export function SettingsPage({ preferences, setPreferences }) {
  const handleThemeChange = (id) => setPreferences(p => ({ ...p, theme: id }))
  const handleFontChange = (id) => setPreferences(p => ({ ...p, fontSize: id }))

  return (
    <div className="layout-25">
      <div className="explorer-panel" style={{ width: '100%', padding: 'var(--space-md)' }}>
        <h2 style={{ marginBottom: 'var(--space-md)', paddingBottom: 'var(--space-sm)', borderBottom: '1px solid var(--color-border)' }}>
          <Monitor size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          个性化与偏好设置
        </h2>

        <div style={{ maxWidth: 800 }}>
          {/* 主题设置 */}
          <div className="card" style={{ padding: 'var(--space-lg)', marginBottom: 'var(--space-lg)' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
              <Palette size={20} style={{ marginRight: 8, color: 'var(--color-cta)' }} />外观皮肤 (Theme)
            </h3>
            <p className="text-muted" style={{ marginBottom: 'var(--space-md)' }}>选择您最喜欢的主题颜色，将会全局应用到整个应用中。</p>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 'var(--space-md)' }}>
              {THEMES.map(theme => (
                <div 
                  key={theme.id}
                  onClick={() => handleThemeChange(theme.id)}
                  style={{
                    border: `2px solid ${preferences.theme === theme.id ? 'var(--color-cta)' : 'var(--color-border)'}`,
                    borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-md)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    background: 'var(--color-surface-2)',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%', background: theme.preview,
                    marginRight: 16, border: '1px solid var(--color-border-strong)', flexShrink: 0
                  }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{theme.name}</div>
                    <div className="text-muted" style={{ fontSize: '0.85em' }}>{theme.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 字体设置 */}
          <div className="card" style={{ padding: 'var(--space-lg)', marginBottom: 'var(--space-lg)' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
              <Type size={20} style={{ marginRight: 8, color: 'var(--color-cta)' }} />界面字号 (Font Size)
            </h3>
            <p className="text-muted" style={{ marginBottom: 'var(--space-md)' }}>调整全局字体大小，让阅读更加舒适。</p>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 'var(--space-md)' }}>
              {FONT_SIZES.map(size => (
                <div 
                  key={size.id}
                  onClick={() => handleFontChange(size.id)}
                  style={{
                    border: `2px solid ${preferences.fontSize === size.id ? 'var(--color-cta)' : 'var(--color-border)'}`,
                    borderRadius: 'var(--radius-lg)',
                    padding: 'var(--space-md)',
                    cursor: 'pointer',
                    background: 'var(--color-surface-2)',
                    transition: 'all var(--transition-fast)'
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: '1.1em' }}>{size.name}</div>
                  <div className="text-muted" style={{ fontSize: '0.9em', marginTop: 4 }}>{size.desc}</div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="card" style={{ padding: 'var(--space-md)', textAlign: 'center', background: 'var(--color-surface)', opacity: 0.8 }}>
            <LayoutTemplate size={24} style={{ color: 'var(--color-text-muted)', marginBottom: 8 }} />
            <p className="text-muted">设置会实时生合并在您本地设备永久保存</p>
          </div>
        </div>
      </div>
    </div>
  )
}
