import React from 'react'
import * as Lucide from 'lucide-react'

export function SyncPage({ syncStatus, busy, doSync }) {
  const isSuccess = syncStatus.status.includes('成功')
  const isFail = syncStatus.status.includes('失败')

  return (
    <div style={{ 
      padding: 'var(--space-2xl)', display: 'flex', flexDirection: 'column', 
      height: '100%', background: 'var(--color-bg)', overflowY: 'auto' 
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', width: '100%' }}>
        
        {/* 页眉 */}
        <header style={{ marginBottom: 'var(--space-2xl)' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-heading)', display: 'flex', alignItems: 'center', gap: 12 }}>
            <Lucide.Cloud size={32} color="var(--color-cta)" /> 云端数据同步
          </h1>
          <p style={{ fontSize: '1.05rem', color: 'var(--color-text-muted)', marginTop: 8 }}>
            保持您的所有设备和终端数据在同一频道。依托加密协议安全传输您的笔记、密码堡垒与任务清单。
          </p>
        </header>

        {/* 核心双栏面板 */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) minmax(300px, 1fr)', gap: 'var(--space-2xl)' }}>
          
          {/* 左侧：状态大看板 */}
          <div style={{ 
            background: 'var(--color-surface)', borderRadius: 'var(--radius-xl)', padding: 'var(--space-2xl)',
            boxShadow: 'var(--shadow-lg)', borderTop: `4px solid ${isFail ? 'var(--color-danger)' : isSuccess ? 'var(--color-cta)' : 'var(--color-primary)'}`,
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between'
          }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
                <span style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--color-text)' }}>当前连接状态</span>
                <span style={{ 
                  display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 20, fontSize: '0.9rem', fontWeight: 700,
                  background: isFail ? 'rgba(239,68,68,0.1)' : isSuccess ? 'rgba(217,119,6,0.1)' : 'var(--color-surface-2)',
                  color: isFail ? 'var(--color-danger)' : isSuccess ? 'var(--color-cta)' : 'var(--color-text)'
                }}>
                  {busy === 'sync' ? <Lucide.RefreshCw size={14} className="spin" /> : isSuccess ? <Lucide.CheckCircle size={14} /> : isFail ? <Lucide.XCircle size={14} /> : <Lucide.Activity size={14} />}
                  {busy === 'sync' ? '同步处理中...' : syncStatus.status || '就绪'}
                </span>
              </div>
              
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div style={{ 
                  width: 120, height: 120, margin: '0 auto', borderRadius: '50%', 
                  background: isSuccess ? 'var(--color-cta)' : isFail ? 'var(--color-danger)' : 'var(--color-surface-2)',
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 30px rgba(0,0,0,0.1)'
                }}>
                  {isSuccess ? <Lucide.CloudLightning size={56} /> : isFail ? <Lucide.CloudOff size={56} /> : <Lucide.Cloud size={56} />}
                </div>
                <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 24, color: 'var(--color-heading)' }}>
                  {isSuccess ? '数据库已实时对齐' : isFail ? '服务器失去连接' : '等待发起同步指令'}
                </h2>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 24 }}>
               <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ color: 'var(--color-text-muted)' }}>上一次握手时间</span>
                <span style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '1.05rem' }}>{syncStatus.lastSyncedAt ? new Date(syncStatus.lastSyncedAt).toLocaleString('zh-CN', { hour12: false }) : '全新设备・从未同步'}</span>
              </div>
              <button 
                className="btn-primary" 
                onClick={doSync} 
                style={{ width: '100%', padding: '18px', fontSize: '1.1rem', fontWeight: 700, borderRadius: 'var(--radius-lg)', marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }} 
                disabled={busy !== ''}
              >
                {busy === 'sync' ? (
                  <><Lucide.Loader2 className="spin" size={20} /> 正在执行全量数据比对...</>
                ) : (
                  <><Lucide.Send size={20} /> 立即全域同步</>
                )}
              </button>
              {isFail && (
                <div style={{ marginTop: 16, color: 'var(--color-danger)', fontSize: '0.9rem', display: 'flex', alignItems: 'flex-start', gap: 6, background: '#FEF2F2', padding: 12, borderRadius: 8 }}>
                   <Lucide.AlertOctagon size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                   <span>检测到网络异常或服务端拒绝了凭据认证。请前往配置页面检查环境，或稍作等待后重试。</span>
                </div>
              )}
            </div>
          </div>

          {/* 右侧：说明与帮助区 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
            
            <div style={{ background: 'transparent', padding: 'var(--space-xl)', borderRadius: 'var(--radius-xl)', border: '2px dashed var(--color-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <Lucide.ShieldCheck size={28} color="var(--color-text-muted)" />
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>银行级安全同步协议</h3>
              </div>
              <p style={{ color: 'var(--color-text-muted)', lineHeight: 1.6, fontSize: '0.95rem' }}>
                您的所有密码簿、个人秘密及待办任务在通过网络传输前，均会在本地实施 <strong>AES-256</strong> 军事级加密。云端服务器仅仅存储不可解密的密文砖块，即便是内部管理员也无法窥探您的隐私。
              </p>
            </div>

            <div style={{ background: 'var(--color-surface)', padding: 'var(--space-xl)', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <Lucide.History size={28} color="var(--color-primary)" />
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>冲突消歧策略</h3>
              </div>
              <p style={{ color: 'var(--color-text-muted)', lineHeight: 1.6, fontSize: '0.95rem' }}>
                当系统检测到您的当前设备离线操作时间晚于服务器记录时，将严格遵循<strong>“本地数据优先级最大化”</strong>原则。但如果您在不同设备之间同时产生了相同记录的编辑碰撞，系统会触发弹窗请您人工干预。请放心更新您的档案。
              </p>
            </div>

            <div style={{ background: 'var(--color-surface)', padding: 'var(--space-xl)', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-sm)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                 <div style={{ padding: 8, background: 'rgba(217,119,6,0.1)', borderRadius: '50%', color: 'var(--color-cta)' }}>
                   <Lucide.Wifi size={20} />
                 </div>
                 <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>流式自动更新</h3>
              </div>
              <p style={{ color: 'var(--color-text-muted)', lineHeight: 1.6, fontSize: '0.95rem' }}>
                为提供“无感体验”，当您在【管理后台】开启后台自动化同步后，本客户端会静默监听数据池变动，并尝试智能推送本地快照。不需要您每一次手动来此页面点击执行。
              </p>
            </div>

          </div>

        </div>
      </div>
    </div>
  )
}
