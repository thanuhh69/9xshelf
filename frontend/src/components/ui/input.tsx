import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex min-h-[44px] w-full rounded-xl border border-[#E6E8EF] bg-white px-3.5 py-2 text-base sm:text-sm text-[#1F2A44] placeholder:text-[#5B6578]/75 transition-colors focus-visible:outline-none focus-visible:border-[#3457C9] focus-visible:ring-2 focus-visible:ring-[#3457C9]/20 disabled:cursor-not-allowed disabled:bg-[#FAF7F0] disabled:opacity-70',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

export { Input };
