import React from 'react';

/**
 * Button - A standardized button component following Win11 design principles.
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - Button label or icon
 * @param {'primary' | 'secondary' | 'ghost' | 'danger'} [props.variant='secondary'] - Visual style
 * @param {'sm' | 'md' | 'lg'} [props.size='md'] - Size variant
 * @param {boolean} [props.loading] - Whether to show a loading spinner
 * @param {string} [props.className] - Additional CSS classes
 * @param {React.ReactNode} [props.icon] - Optional icon to display
 */
export function Button({ 
  children, 
  variant = 'secondary', 
  size = 'md', 
  loading = false, 
  className = '', 
  icon,
  disabled,
  ...props 
}) {
  const variants = {
    primary: 'bg-[var(--clr-accent)] text-white border-transparent hover:bg-[var(--blue-600)] shadow-sm font-semibold',
    secondary: 'bg-[var(--clr-surface)] text-[var(--clr-text)] border-[var(--clr-border)] hover:bg-[var(--clr-surface-subtle)] hover:border-[var(--slate-300)]',
    ghost: 'bg-transparent text-[var(--clr-text)] border-transparent hover:bg-[var(--clr-surface-subtle)]',
    danger: 'text-[var(--clr-danger)] border-red-500/20 hover:bg-red-50 hover:border-[var(--clr-danger)]'
  };

  const sizes = {
    sm: 'px-2 py-1 text-xs gap-1.5',
    md: 'px-4 py-1.5 text-sm gap-2',
    lg: 'px-6 py-2.5 text-base gap-3'
  };

  const baseClass = 'inline-flex items-center justify-center rounded-[var(--radius-sm)] border transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 whitespace-nowrap whitespace-nowrap select-none';
  
  return (
    <button 
      className={`${baseClass} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
      )}
      {!loading && icon && <span className="flex-shrink-0">{icon}</span>}
      {children}
    </button>
  );
}
