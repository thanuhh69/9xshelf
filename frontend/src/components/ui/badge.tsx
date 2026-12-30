import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide transition-colors',
  {
    variants: {
      variant: {
        gold: 'border-[#F2B84B]/60 bg-[#FEF5E3] text-[#1F2A44]',
        navy: 'border-[#DCE5FA] bg-[#EEF4FF] text-[#3457C9]',
        peach: 'border-[#F5D7C4] bg-[#FFEFE5] text-[#1F2A44]',
        mint: 'border-[#C6EAD9] bg-[#E8F7F0] text-[#1F2A44]',
        lavender: 'border-[#D9D0FA] bg-[#F1EDFF] text-[#1F2A44]',
        muted: 'border-[#E6E8EF] bg-white text-[#5B6578]',
        dev: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
      },
    },
    defaultVariants: {
      variant: 'navy',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
