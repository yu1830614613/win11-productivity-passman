import React from 'react'

export function Panel({ title, children, className = '' }) {
  return (
    <div className={`panel ${className}`}>
      {title && <div className="paneltitle">{title}</div>}
      {children}
    </div>
  )
}

export function FormGrid({ children }) {
  return <div className="formgrid">{children}</div>
}

export function DetailSummary({ title, selected, children }) {
  return (
    <div className="detail-summary">
      <div className="detail-summary-head">
        <div>
          <div className="muted">当前详情</div>
          <strong>{title}</strong>
        </div>
        <span className="tag">{selected ? '已选中' : '编辑态'}</span>
      </div>
      {children}
    </div>
  )
}
