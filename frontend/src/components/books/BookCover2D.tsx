import { cn } from '@/lib/utils';

interface BookCover2DProps {
  title: string;
  subtitle?: string;
  author?: string;
  category?: string;
  coverImageUrl?: string | null;
  className?: string;
  compact?: boolean;
  mini?: boolean;
}

/**
 * Daylight Warm Ivory + Soft Navy + Honey Gold 2D editorial cover component.
 */
export function BookCover2D({
  title,
  subtitle,
  author = 'Quantum9X Editorial',
  category = 'Digital Edition',
  coverImageUrl,
  className,
  compact = false,
  mini = false,
}: BookCover2DProps) {
  if (coverImageUrl) {
    return (
      <div
        className={cn(
          'relative aspect-[1/1.41] w-full overflow-hidden rounded-xl border border-[#E6E8EF] bg-white shadow-card',
          className,
        )}
      >
        <img
          src={coverImageUrl}
          alt={title}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  if (mini) {
    return (
      <div
        className={cn(
          'relative flex aspect-[1/1.41] w-full flex-col items-center justify-between overflow-hidden rounded-lg border border-[#E6E8EF] bg-[#FFFDF8] p-2 shadow-sm select-none',
          className,
        )}
      >
        <div className="h-2 w-full rounded-sm bg-[#1F2A44]" />
        <span className="font-serif text-base font-bold text-[#1F2A44]">
          9<span className="text-[#3457C9]">X</span>
        </span>
        <span className="h-1 w-full rounded-full bg-[#F2B84B]" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex aspect-[1/1.41] w-full flex-col overflow-hidden rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] text-left shadow-card select-none',
        className,
      )}
    >
      {/* Left spine crease shadow */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-3 bg-gradient-to-r from-[#1F2A44]/20 via-white/15 to-transparent"
        aria-hidden="true"
      />

      {/* Upper Soft Navy Header Band */}
      <div className={cn('bg-[#1F2A44] text-[#FFFDF8]', compact ? 'px-3 py-2.5' : 'px-4 py-4 sm:px-5')}>
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              'truncate font-semibold uppercase tracking-[0.16em] text-[#F2B84B]',
              compact ? 'text-[8px]' : 'text-[10px]',
            )}
          >
            {category}
          </span>
          <span className={cn('font-serif font-bold text-[#FFFDF8]', compact ? 'text-xs' : 'text-sm')}>
            9X
          </span>
        </div>
      </div>

      {/* Honey Gold Stripe */}
      <div className="h-1.5 w-full bg-[#F2B84B]" />

      {/* Warm Ivory Lower Editorial Area */}
      <div className={cn('flex flex-1 flex-col justify-between', compact ? 'p-3' : 'p-4 sm:p-5')}>
        <div className="my-auto">
          <h3
            className={cn(
              'font-serif font-bold leading-snug text-[#1F2A44]',
              compact ? 'line-clamp-3 text-xs sm:text-sm' : 'text-base sm:text-lg',
            )}
          >
            {title}
          </h3>
          {subtitle && !compact && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#5B6578]">
              {subtitle}
            </p>
          )}
        </div>

        <div className="mt-2 border-t border-[#E6E8EF] pt-2">
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={cn(
                'truncate font-medium text-[#1F2A44]',
                compact ? 'text-[9px]' : 'text-xs',
              )}
            >
              {author}
            </span>
            <span
              className={cn(
                'shrink-0 font-semibold uppercase tracking-[0.12em] text-[#3457C9]',
                compact ? 'text-[7px]' : 'text-[9px]',
              )}
            >
              9X Shelf
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
