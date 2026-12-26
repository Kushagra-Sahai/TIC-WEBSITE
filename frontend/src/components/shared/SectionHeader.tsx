import React from 'react';
import { cn } from '../../lib/utils';

interface SectionHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  inverted?: boolean;
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeader({
  kicker,
  title,
  description,
  align = 'left',
  inverted = false,
  action,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-5',
        align === 'center'
          ? 'items-center text-center mx-auto max-w-2xl'
          : 'md:flex-row md:items-end md:justify-between',
        className
      )}
    >
      <div className={cn(align === 'center' ? 'max-w-2xl' : 'max-w-2xl')}>
        {kicker && (
          <p
            className={cn(
              'text-xs font-semibold tracking-[0.16em] mb-2.5',
              inverted ? 'text-[#C8A65D]' : 'text-[#A8873F]'
            )}
          >
            {kicker}
          </p>
        )}
        <h2
          className={cn(
            'font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold leading-[1.12] tracking-tight',
            inverted ? 'text-white' : 'text-[#102C52]'
          )}
        >
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              'mt-3.5 text-[15px] leading-relaxed',
              inverted ? 'text-white/75' : 'text-[#102C52]/75'
            )}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
