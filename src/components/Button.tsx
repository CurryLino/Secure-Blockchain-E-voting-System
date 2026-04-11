import React from 'react';
import { cn } from '../utils';

interface ButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  size?: 'sm' | 'default';
  disabled?: boolean;
  className?: string;
  loading?: boolean;
}


export const Button: React.FC<ButtonProps> = ({
  children,
  onClick,
  variant = 'primary',
  size = 'default',
  disabled,
  className,
  loading
}) => {
  const variants = {
    primary: "bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300",
    secondary: "bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-emerald-300",
    danger: "bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-300",
    outline: "border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:text-zinc-300"
  };

  return (
    <button 
      onClick={onClick} 
      disabled={disabled || loading}
className={cn(
        "px-4 py-2 rounded-xl font-medium transition-all flex items-center justify-center gap-2",
        size === 'sm' && 'px-3 py-1.5 text-sm h-10',

        variants[variant as keyof typeof variants],
        className
      )}
    >
      {loading ? (
        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : children}
    </button>
  );
};

