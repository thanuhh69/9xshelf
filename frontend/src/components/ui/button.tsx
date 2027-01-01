import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex max-w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3457C9] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDF8] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-[#F2B84B] text-[#1F2A44] shadow-sm hover:bg-[#E5A938] hover:shadow-honey-glow active:scale-[0.99]',
        secondary:
          'bg-white text-[#1F2A44] border border-[#E6E8EF] shadow-sm hover:border-[#3457C9]/45 hover:bg-[#EEF4FF]/60',
        outline:
          'border border-[#E6E8EF] bg-transparent text-[#1F2A44] hover:border-[#3457C9] hover:text-[#3457C9] hover:bg-[#EEF4FF]/50',
        ghost: 'text-[#5B6578] hover:text-[#1F2A44] hover:bg-[#EEF4FF]/70',
        link: 'text-[#3457C9] underline-offset-4 hover:underline',
        destructive: 'bg-[#DC2626] text-white hover:bg-[#B91C1C]',
      },
      size: {
        default: 'min-h-[44px] px-4 sm:px-5 py-2.5',
        sm: 'min-h-[40px] rounded-lg px-3 sm:px-3.5 text-xs',
        lg: 'min-h-[48px] rounded-xl px-5 sm:px-7 text-sm sm:text-base',
        icon: 'h-11 w-11 shrink-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };
