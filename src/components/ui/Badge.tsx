import React from 'react';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'purple' | 'blue';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  dot = false,
}) => {
  const variantStyles = {
    default: 'bg-[#EEF2FF]/70 text-[#475569] border-[#DCE4F7]',
    success: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
    warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    error: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
    info: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    purple: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
    blue: 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]',
  };

  const dotColors = {
    default: 'bg-[#475569]',
    success: 'bg-[#0D9488]',
    warning: 'bg-[#F59E0B]',
    error: 'bg-[#F43F5E]',
    info: 'bg-[#2563EB]',
    purple: 'bg-[#7C3AED]',
    blue: 'bg-[#4F46E5]',
  };

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 font-semibold',
    md: 'text-xs px-2.5 py-1 font-semibold'
  };

  return (
    <span
      className={`inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-md border leading-tight tracking-wide uppercase break-words ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {dot && (
        <span className={`w-1.5 h-1.5 shrink-0 rounded-full ${dotColors[variant]}`} />
      )}
      {children}
    </span>
  );
};
