import React, { useEffect } from 'react'

export function DialogModal({ dialog, value, setValue, onCancel, onConfirm }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCancel()
      }
      
      const isInput = document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
      
      if ((event.key === 'Enter' || (event.key === ' ' && !isInput)) && !event.shiftKey) {
        event.preventDefault()
        onConfirm()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onCancel, onConfirm])

  return (
    <div className="modalbackdrop" onClick={onCancel}>
      <div className="modal dialog-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modalhead">
          <div className="modal-title-row">
            {dialog.danger ? (
              <span className="modal-icon danger-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </span>
            ) : (
              <span className="modal-icon info-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
              </span>
            )}
            <strong>{dialog.title || '提示'}</strong>
          </div>
          <button type="button" className="modal-close-btn" onClick={onCancel} aria-label="关闭">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div className="modalbody">
          <p className="muted">{dialog.message}</p>
          {dialog.type === 'prompt' ? (
            <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder={dialog.defaultValue || '请输入'} />
          ) : null}
          <div className="actions dialog-actions">
            <button type="button" onClick={onCancel}>{dialog.cancelText || '取消'}</button>
            <button type="button" className={dialog.danger ? 'danger' : 'primary'} onClick={onConfirm}>{dialog.confirmText || '确认'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
