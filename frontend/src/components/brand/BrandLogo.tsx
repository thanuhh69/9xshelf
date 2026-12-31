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
    <div className={cn('inline-flex items-center gap-2.5 select-none group', className)}>
      <img
        src="/logo-mark.png"
        alt="9X Shelf"
        width={40}
        height={40}
        loading="eager"
        decoding="async"
        className={cn(
          'shrink-0 rounded-xl object-contain shadow-sm transition-transform duration-200 group-hover:scale-[1.04]',
          variant === 'mark' ? 'h-11 w-11' : 'h-10 w-10',
        )}
      />

      {variant !== 'mark' && (
        <div className="flex flex-col leading-none">
          <span className="font-sans text-lg font-extrabold tracking-tight sm:text-xl">
            <span className="text-[#1F2A44]">9X </span>
            <span className="text-[#2F54C7]">Shelf</span>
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
