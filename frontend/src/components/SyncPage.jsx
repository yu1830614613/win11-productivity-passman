import React, { useMemo } from 'react'
import * as Lucide from 'lucide-react'

export function SyncPage({ syncStatus, busy, doSync }) {
  const isSuccess = syncStatus.status.includes('成功')
  const isFail = syncStatus.status.includes('失败')
  const isSyncing = busy === 'sync'

  // Dynamic status details
  const statusConfig = useMemo(() => {
    if (isSyncing) return {
      title: '同步引擎工作运转中',
      icon: Lucide.RefreshCw,
      color: 'text-primary',
      bgClass: 'bg-primary/5',
      borderClass: 'border-primary/20 animate-pulse',
      descIcon: Lucide.Activity,
      descColor: 'text-on-surface-variant'
    }
    if (isFail) return {
      title: '服务器失去连接或被拒绝',
      icon: Lucide.CloudOff,
      color: 'text-error',
      bgClass: 'bg-error/10',
      borderClass: 'border-error/20',
      descIcon: Lucide.AlertTriangle,
      descColor: 'text-error'
    }
    if (isSuccess || syncStatus.lastSyncedAt) return {
      title: '数据库已实时对齐',
      icon: Lucide.CloudUpload,
      color: 'text-emerald-500',
      bgClass: 'bg-emerald-500/10',
      borderClass: 'border-emerald-500/20 shadow-[0_0_30px_rgba(16,185,129,0.15)]',
      descIcon: Lucide.CheckCircle2,
      descColor: 'text-on-surface-variant opacity-70'
    }
    return {
      title: '等待发起首次全域同步',
      icon: Lucide.Cloud,
      color: 'text-primary',
      bgClass: 'bg-primary/5',
      borderClass: 'border-primary/20',
      descIcon: Lucide.Clock,
      descColor: 'text-on-surface-variant opacity-70'
    }
  }, [isSyncing, isFail, isSuccess, syncStatus.lastSyncedAt])

  const IconComponent = statusConfig.icon
  const DescIcon = statusConfig.descIcon

  return (
    <>
      {/* TopAppBar override */}
      <div className="absolute top-0 right-0 left-0 h-16 pointer-events-none z-20 flex justify-between items-center px-8">
        <div className="flex items-center gap-4 pointer-events-auto mt-4 ml-4">
          <span className="text-on-surface font-headline font-semibold text-lg">Cloud Sync</span>
          <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold tracking-widest uppercase shadow-sm">Grade A</span>
        </div>
        
        <div className="flex items-center gap-6 pointer-events-auto mt-4">
          <div className="flex items-center gap-2 group cursor-pointer">
            <span className="text-sm font-medium text-outline group-hover:text-primary transition-colors">系统管理员</span>
            <Lucide.ChevronDown className="text-outline w-4 h-4 group-hover:text-primary transition-colors" />
          </div>
        </div>
      </div>

      <main className="w-full h-full bg-surface flex flex-col items-center justify-center px-6 md:px-12 py-20 overflow-y-auto relative z-0">
        
        {/* Status Header Section */}
        <div className="max-w-4xl w-full text-center mb-16 relative z-10">
          <div className={`inline-flex items-center justify-center w-24 h-24 rounded-full ${statusConfig.bgClass} mb-8 relative`}>
            {isSyncing && <div className={`absolute inset-0 rounded-full border ${statusConfig.borderClass}`}></div>}
            <IconComponent className={`${statusConfig.color} w-12 h-12 ${isSyncing ? 'animate-spin' : ''}`} strokeWidth={2} />
          </div>
          <h2 className="font-headline text-4xl md:text-5xl font-extrabold text-on-surface tracking-tight mb-4 transition-colors">
            {statusConfig.title}
          </h2>
          <p className={`text-lg font-medium flex items-center justify-center gap-2 ${statusConfig.descColor}`}>
             <DescIcon className="w-5 h-5" />
             {isFail && '检测到网络异常或凭据拒绝。请检查网络。'}
             {!isFail && (syncStatus.lastSyncedAt ? `最后同步时间：${new Date(syncStatus.lastSyncedAt).toLocaleString('zh-CN', { hour12: false })}` : '全新设备・从未同步')}
          </p>
          
          <div className="mt-12 flex flex-col items-center gap-4">
            <button 
              onClick={doSync} 
              disabled={busy !== ''}
              className="bg-gradient-to-br from-primary to-primary-container text-white px-10 py-4 rounded-xl font-bold text-lg shadow-[0_10px_30px_-10px_rgba(0,82,209,0.5)] hover:shadow-[0_15px_35px_-10px_rgba(0,82,209,0.6)] transition-all duration-300 transform hover:-translate-y-1 active:scale-95 flex items-center gap-3 disabled:opacity-70 disabled:filter-grayscale disabled:transform-none disabled:shadow-none"
            >
              <Lucide.RefreshCw className={`w-6 h-6 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? '正在全量比对中...' : '立即全域同步'}
            </button>
            <span className="text-xs text-outline font-medium tracking-wide">已连接到全球 12 个边缘节点</span>
          </div>
        </div>

        {/* Bento Grid Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl w-full relative z-10 pb-16">
          
          {/* Bank Grade Security */}
          <div className="bg-surface-container-lowest/70 backdrop-blur-2xl p-8 rounded-3xl border border-outline-variant/10 shadow-sm flex flex-col items-start gap-4 hover:shadow-xl hover:bg-white transition-all duration-500 group">
            <div className="w-12 h-12 rounded-2xl bg-secondary-container flex items-center justify-center text-on-secondary-container group-hover:scale-110 transition-transform">
              <Lucide.ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-headline text-xl font-bold text-on-surface mb-2">银行级安全协议</h3>
              <p className="text-on-surface-variant text-sm leading-relaxed">
                采用端到端 AES-256 军事级加密，所有同步数据在离开设备前均加密。我们从不掌握私钥，确保云数据的绝对隐私。
              </p>
            </div>
          </div>

          {/* Conflict Resolution */}
          <div className="bg-surface-container-lowest/70 backdrop-blur-2xl p-8 rounded-3xl border border-outline-variant/10 shadow-sm flex flex-col items-start gap-4 hover:shadow-xl hover:bg-white transition-all duration-500 group">
            <div className="w-12 h-12 rounded-2xl bg-tertiary-container/20 flex items-center justify-center text-tertiary group-hover:scale-110 transition-transform">
              <Lucide.Network className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-headline text-xl font-bold text-on-surface mb-2">冲突消除策略</h3>
              <p className="text-on-surface-variant text-sm leading-relaxed">
                基于“本地优先”原则的智能同步引擎。多设备同时修改时，自动进行语义化比对，确保更改永不丢失保持一致性。
              </p>
            </div>
          </div>

          {/* Streaming Updates */}
          <div className="bg-surface-container-lowest/70 backdrop-blur-2xl p-8 rounded-3xl border border-outline-variant/10 shadow-sm flex flex-col items-start gap-4 hover:shadow-xl hover:bg-white transition-all duration-500 group">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
              <Lucide.Zap className="w-6 h-6 whitespace-nowrap" />
            </div>
            <div>
              <h3 className="font-headline text-xl font-bold text-on-surface mb-2">流式自动更新</h3>
              <p className="text-on-surface-variant text-sm leading-relaxed">
                后台静默同步技术，通过本地状态追踪引擎实现变化推送。无需手动干预，所有设备之间的数据变更实时对齐。
              </p>
            </div>
          </div>
          
        </div>

        {/* Decorative Background Elements */}
        <div className="fixed -bottom-48 -right-48 w-96 h-96 bg-primary/5 rounded-full blur-[100px] pointer-events-none -z-10"></div>
        <div className="fixed -top-48 -left-24 w-80 h-80 bg-amber-500/5 rounded-full blur-[100px] pointer-events-none -z-10"></div>
      </main>
    </>
  )
}
