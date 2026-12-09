import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'destructive' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex max-w-full items-center justify-center text-center font-semibold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const sizeStyles = {
    sm: 'text-xs px-3 py-1.5 min-h-[32px] gap-1.5',
    md: 'text-sm px-4 py-2.5 min-h-[44px] gap-2',
    lg: 'text-base px-6 py-3 min-h-[48px] gap-2.5'
  };

  const variantStyles = {
    primary: 'bg-[#4F46E5] text-white shadow-sm shadow-indigo-600/20 hover:bg-[#4338CA] focus:ring-[#4F46E5] active:bg-[#3730A3]',
    secondary: 'bg-[#1E1B4B] text-white hover:bg-[#312E81] focus:ring-[#1E1B4B] active:bg-[#1E1B4B]',
    destructive: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] focus:ring-[#DC2626] active:bg-[#991B1B]',
    outline: 'border border-[#DCE4F7] bg-white text-[#0F172A] hover:bg-[#EEF2FF]/70 hover:border-[#C7D2FE] focus:ring-[#4F46E5]',
    ghost: 'text-[#475569] hover:text-[#1E1B4B] hover:bg-[#EEF2FF]/70 focus:ring-[#4F46E5]'
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin -ml-1 mr-1.5 h-4 w-4 shrink-0 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : leftIcon ? (
        <span className="shrink-0">{leftIcon}</span>
      ) : null}
      <span className="inline-flex min-w-0 flex-wrap items-center justify-center gap-1.5 break-words leading-snug">{children}</span>
      {rightIcon && !isLoading && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
};
