import React, { useEffect, useState } from 'react'

export default function ContextMenu({ options, x, y, onClose }) {
  const [position, setPosition] = useState({ x, y })

  useEffect(() => {
    // Adjust position if menu goes off screen
    const menuWidth = 200
    const menuHeight = options.length * 38 + 10
    let nx = x
    let ny = y

    if (x + menuWidth > window.innerWidth) nx = x - menuWidth
    if (y + menuHeight > window.innerHeight) ny = y - menuHeight

    setPosition({ x: nx, y: ny })
    
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [x, y, options, onClose])

  return (
    <div 
      className="context-menu-overlay" 
      style={{ position: 'fixed', inset: 0, zIndex: 9999 }} 
      onClick={onClose}
      onContextMenu={(e) => { e.preventDefault(); onClose(); }}
    >
      <div 
        className="context-menu"
        style={{ position: 'absolute', left: position.x, top: position.y }}
      >
        {options.map((opt, i) => (
          opt.divider ? (
            <div key={i} className="context-menu-divider" />
          ) : (
            <div 
              key={i}
              className={`context-menu-item ${opt.danger ? 'danger' : ''}`}
              onClick={(e) => { 
                e.stopPropagation(); 
                if (opt.onClick) opt.onClick(); 
                onClose(); 
              }}
            >
              {opt.icon && <opt.icon size={16} />}
              <span>{opt.label}</span>
            </div>
          )
        ))}
      </div>
    </div>
  )
}
