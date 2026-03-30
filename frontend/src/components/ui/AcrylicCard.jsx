import React from 'react';

/**
 * AcrylicCard - A Win11-inspired card component with Acrylic translucency.
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - Card content
 * @param {string} [props.className] - Additional CSS classes
 * @param {boolean} [props.interactive] - Whether the card has hover/click effects
 * @param {Object} [props.style] - Inline styles
 */
export function AcrylicCard({ children, className = '', interactive = false, style = {}, ...props }) {
  const baseClass = 'acrylic-effect border border-white/10 rounded-[var(--radius-lg)] overflow-hidden transition-all duration-200';
  const interactiveClass = interactive ? 'cursor-pointer hover:bg-white/10 hover:shadow-hover hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]' : '';
  
  return (
    <div 
      className={`${baseClass} ${interactiveClass} ${className}`}
      style={{
        boxShadow: interactive ? 'var(--shadow-rest)' : 'none',
        ...style
      }}
      {...props}
    >
      {children}
    </div>
  );
}
