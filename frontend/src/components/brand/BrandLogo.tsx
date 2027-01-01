import { cn } from '@/lib/utils';

interface BrandLogoProps {
  variant?: 'full' | 'mark' | 'compact';
  className?: string;
  showSubtext?: boolean;
}

/**
 * Official 9X Shelf by Quantum9X owl & open-book emblem paired with brand wordmark.
 */
export function BrandLogo({
  variant = 'full',
  className,
  showSubtext = true,
}: BrandLogoProps) {
  return (
    <div className={cn('inline-flex min-w-0 items-center gap-2 sm:gap-2.5 select-none group', className)}>
      <img
        src="/logo-mark.png"
        alt="9X Shelf"
        width={40}
        height={40}
        loading="eager"
        decoding="async"
        className={cn(
          'shrink-0 rounded-xl object-contain shadow-sm transition-transform duration-200 group-hover:scale-[1.04]',
          variant === 'mark' ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-9 w-9 sm:h-10 sm:w-10',
        )}
      />

      {variant !== 'mark' && (
        <div className="flex min-w-0 flex-col leading-none">
          <span className="truncate font-sans text-base font-extrabold tracking-tight min-[360px]:text-lg sm:text-xl">
            <span className="text-[#1F2A44]">9X </span>
            <span className="text-[#2F54C7]">Shelf</span>
          </span>
          {variant === 'full' && showSubtext && (
            <span className="mt-0.5 truncate text-[9px] font-semibold uppercase tracking-[0.14em] text-[#5B6578] min-[360px]:text-[10px] sm:mt-1 sm:tracking-[0.2em]">
              by Quantum9X
            </span>
          )}
        </div>
      )}
    </div>
  );
}
