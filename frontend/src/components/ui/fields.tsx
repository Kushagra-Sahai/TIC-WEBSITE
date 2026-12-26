import React from 'react';
import { cn } from '../../lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'w-full rounded-sm border border-[#102C52]/20 bg-white px-3.5 py-2.5 text-sm text-[#102C52] placeholder:text-[#102C52]/45 transition-colors hover:border-[#102C52]/40 focus:border-[#C8A65D] focus:outline-none min-h-[42px] disabled:bg-[#F4F5F7] disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        className={cn(
          'w-full rounded-sm border border-[#102C52]/20 bg-white px-3.5 py-2.5 text-sm text-[#102C52] transition-colors hover:border-[#102C52]/40 focus:border-[#C8A65D] focus:outline-none min-h-[42px] disabled:bg-[#F4F5F7] disabled:cursor-not-allowed',
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-sm border border-[#102C52]/20 bg-white px-3.5 py-2.5 text-sm text-[#102C52] placeholder:text-[#102C52]/45 transition-colors hover:border-[#102C52]/40 focus:border-[#C8A65D] focus:outline-none min-h-[108px] resize-y disabled:bg-[#F4F5F7]',
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn('block text-xs font-semibold tracking-wide text-[#102C52] mb-1.5', className)}
        {...props}
      />
    );
  }
);
Label.displayName = 'Label';
