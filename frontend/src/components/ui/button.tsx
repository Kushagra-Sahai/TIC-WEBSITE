import React from 'react';
import { cn } from '../../lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'gold' | 'outline' | 'ghost' | 'light';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[#102C52] text-white hover:bg-[#0B1D35] border border-transparent shadow-sm',
      gold: 'bg-[#C8A65D] text-[#0B1D35] hover:bg-[#B8944B] border border-transparent font-semibold',
      outline:
        'bg-transparent text-[#102C52] border border-[#102C52]/30 hover:border-[#102C52] hover:bg-[#102C52]/5',
      ghost: 'bg-transparent text-[#102C52] hover:bg-[#F4F5F7]',
      light:
        'bg-white text-[#0B1D35] hover:bg-[#F4F5F7] border border-white/20',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'px-4 py-2 text-xs min-h-[36px]',
      md: 'px-5 py-2.5 text-sm min-h-[42px]',
      lg: 'px-7 py-3.5 text-sm min-h-[48px]',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-sm font-medium tracking-wide transition-colors duration-200 whitespace-nowrap shrink-0 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
