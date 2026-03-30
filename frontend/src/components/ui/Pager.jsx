import React from 'react'

export function Pager({ page, totalPages, total, busy, onChange }) {
  return (
    <div className="pager">
      <div className="muted pager-total">共 {total} 条</div>
      <div className="pager-actions">
        <button type="button" className="pager-btn" onClick={() => onChange(1)} disabled={busy !== '' || page <= 1} title="首页">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/></svg>
        </button>
        <button type="button" className="pager-btn" onClick={() => onChange(page - 1)} disabled={busy !== '' || page <= 1} title="上一页">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <span className="pager-state">{page} / {totalPages}</span>
        <button type="button" className="pager-btn" onClick={() => onChange(page + 1)} disabled={busy !== '' || page >= totalPages} title="下一页">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        <button type="button" className="pager-btn" onClick={() => onChange(totalPages)} disabled={busy !== '' || page >= totalPages} title="末页">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/></svg>
        </button>
      </div>
    </div>
  )
}
