import React from 'react'

const csvHeaders = ['名称', '账号', '密码', '网址', '分类', '备注']
const emptyBulkImport = { csv: '', rows: [], result: null, error: '', mode: 'overwrite' }

export function BulkImportModal({ open, bulkImport, setBulkImport, onClose, onPreview, onSubmit, busy }) {
  if (!open) return null
  return (
    <div className="modalbackdrop" onClick={onClose}>
      <div className="modal bulk-import-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modalhead">
          <div className="modal-title-row">
            <span className="modal-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            </span>
            <strong>批量导入密码</strong>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} disabled={busy !== ''} aria-label="关闭">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div className="modalbody">
          <div className="bulk-import-hint">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            <span>粘贴 CSV 内容，首行表头可选。字段顺序：<code>名称, 账号, 密码, 网址, 分类, 备注</code></span>
          </div>
          <div className="import-mode-row">
            <label className="import-mode-label">导入模式</label>
            <div className="import-mode-tabs">
              {[['overwrite', '覆盖已有'], ['skip', '跳过重复']].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={bulkImport.mode === val ? 'mode-tab active' : 'mode-tab'}
                  onClick={() => setBulkImport((prev) => ({ ...prev, mode: val }))}
                  disabled={busy !== ''}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <textarea
            className="csv-input"
            rows={10}
            placeholder={`${csvHeaders.join(',')}\n示例：我的邮箱,user@example.com,MyPass123!,https://mail.com,个人,主邮箱`}
            value={bulkImport.csv}
            onChange={(e) => onPreview(e.target.value)}
          />
          <div className="actions">
            <button type="button" className="primary" onClick={onSubmit} disabled={busy !== ''}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              执行导入
            </button>
            <button type="button" onClick={() => setBulkImport(emptyBulkImport)} disabled={busy !== ''}>清空</button>
          </div>
          {bulkImport.error ? <div className="error banner">{bulkImport.error}</div> : null}
          {bulkImport.result ? (
            <div className="import-result">
              <div className="import-result-stats">
                <span className="stat-item success">✓ 成功 {bulkImport.result.created} 条</span>
                {bulkImport.result.failed > 0 && <span className="stat-item danger">✗ 失败 {bulkImport.result.failed} 条</span>}
                <span className="stat-item muted">共 {bulkImport.result.total} 条</span>
              </div>
              {bulkImport.result.items?.some((item) => !item.ok) ? (
                <div className="list import-errors">
                  {bulkImport.result.items.filter((item) => !item.ok).map((item) => (
                    <div className="card error-card" key={`${item.row_no}-${item.error}`}>
                      <div className="cardhead"><strong>第 {item.row_no} 行失败</strong><span className="tag warn">失败</span></div>
                      <div className="muted">{item.error}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {bulkImport.rows.length > 0 && !bulkImport.result ? (
            <div className="import-preview">
              <div className="import-preview-title">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                预览 {bulkImport.rows.length} 条
              </div>
              <div className="list preview-list">
                {bulkImport.rows.slice(0, 5).map((row) => (
                  <div className="card preview-card" key={row.row_no}>
                    <div className="cardhead"><strong>{row.title || '（名称为空）'}</strong><span className="tag">第 {row.row_no} 行</span></div>
                    <div className="muted">{row.username || '账号为空'} · {row.secret ? '密码已填' : '密码为空'}</div>
                  </div>
                ))}
                {bulkImport.rows.length > 5 && <div className="muted preview-more">...还有 {bulkImport.rows.length - 5} 条</div>}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
