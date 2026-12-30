import { cn } from '@/lib/utils';

interface BrandLogoProps {
  variant?: 'full' | 'mark' | 'compact';
  className?: string;
  showSubtext?: boolean;
}

/**
 * Distinctive 9X Shelf monogram with minimal architectural open-book shelf base,
 * styled for the bright Warm Ivory & Soft Navy daylight theme.
 */
export function BrandLogo({
  variant = 'full',
  className,
  showSubtext = true,
}: BrandLogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none group', className)}>
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6E8EF] bg-white shadow-sm transition-all duration-300 group-hover:border-[#F2B84B] group-hover:shadow-honey-glow">
        <svg viewBox="0 0 64 64" fill="none" className="h-8 w-8" aria-hidden="true">
          <path
            d="M11 49C18.5 45.6 25.5 45.6 32 49C38.5 45.6 45.5 45.6 53 49"
            stroke="#F2B84B"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <line
            x1="32"
            y1="49"
            x2="32"
            y2="42.5"
            stroke="#F2B84B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M26.5 23C26.5 26.87 23.37 30 19.5 30C15.63 30 12.5 26.87 12.5 23C12.5 19.13 15.63 16 19.5 16C23.37 16 26.5 19.13 26.5 23ZM26.5 23V31.5C26.5 36.2 23 39.5 18 39.5H15"
            stroke="#1F2A44"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M35.5 16.5L50 39M50 16.5L35.5 39"
            stroke="#3457C9"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {variant !== 'mark' && (
        <div className="flex flex-col leading-none">
          <span className="font-serif text-lg font-bold tracking-tight text-[#1F2A44] sm:text-xl">
            9X Shelf
          </span>
          {variant === 'full' && showSubtext && (
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5B6578]">
              by Quantum9X
            </span>
          )}
        </div>
      )}
    </div>
  );
}
