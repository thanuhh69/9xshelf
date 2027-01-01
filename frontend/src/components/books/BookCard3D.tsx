import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Layers, Sparkles } from 'lucide-react';
import { BookCover2D } from '@/components/books/BookCover2D';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatINR } from '@/lib/utils';
import type { Book } from '@/types/book';

interface BookCard3DProps {
  book: Book;
  variant?: 'grid' | 'spotlight';
  className?: string;
}

const TINT_CLASSES = ['bg-[#FFEFE5]', 'bg-[#E8F7F0]', 'bg-[#F1EDFF]'];

export function BookCard3D({ book, variant = 'grid', className }: BookCard3DProps) {
  const effectivePrice = book.discountPriceInr ?? book.priceInr;
  const hasDiscount =
    typeof book.discountPriceInr === 'number' && book.discountPriceInr < book.priceInr;

  const tintIdx = book.title.length % TINT_CLASSES.length;
  const tintBg = TINT_CLASSES[tintIdx];

  if (variant === 'spotlight') {
    return (
      <div
        className={cn(
          'group relative overflow-hidden rounded-3xl border border-[#E6E8EF] bg-white p-5 shadow-card transition-all duration-200 hover:shadow-card-hover sm:p-8 lg:p-10',
          className,
        )}
      >
        <div className="relative z-10 grid items-center gap-6 sm:gap-7 lg:grid-cols-[270px_1fr] xl:grid-cols-[300px_1fr] lg:gap-12">
          {/* Lightweight GPU-accelerated cover elevation inside soft pastel mat */}
          <div className={cn('min-w-0 rounded-2xl p-4 sm:p-6', tintBg)}>
            <div className="mx-auto w-40 transition-transform duration-300 ease-out will-change-transform group-hover:-translate-y-1.5 group-hover:scale-[1.02] sm:w-52 lg:w-full">
              <Link
                to={`/books/${book.slug}`}
                className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3457C9]"
              >
                <BookCover2D
                  title={book.title}
                  subtitle={book.subtitle}
                  author={book.authorName}
                  category={book.category.name}
                  coverImageUrl={book.coverImageUrl}
                />
              </Link>
            </div>
          </div>

          {/* Editorial copy & metadata */}
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="gold">
                <Sparkles className="h-3.5 w-3.5" />
                {book.editionLabel || 'Featured Digital Edition'}
              </Badge>
              <Badge variant="peach">{book.category.name}</Badge>
            </div>

            <Link to={`/books/${book.slug}`} className="group/title mt-4 block">
              <h3 className="font-serif text-2xl font-bold leading-snug text-[#1F2A44] transition-colors group-hover/title:text-[#3457C9] sm:text-3xl lg:text-4xl">
                {book.title}
              </h3>
            </Link>

            <p className="mt-2 text-sm text-[#5B6578]">
              By <span className="font-semibold text-[#1F2A44]">{book.authorName}</span> ·{' '}
              {book.language}
              {book.pageCount ? ` · ${book.pageCount} pages` : ''}
            </p>

            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#5B6578] sm:text-base">
              {book.shortSummary}
            </p>

            {book.concepts.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {book.concepts.slice(0, 3).map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-1.5 text-xs font-medium text-[#1F2A44]"
                  >
                    <Layers className="h-3.5 w-3.5 text-[#3457C9]" />
                    {c.title}
                  </span>
                ))}
                {book.concepts.length > 3 && (
                  <span className="inline-flex items-center rounded-xl border border-[#DCE5FA] bg-[#EEF4FF] px-3 py-1.5 text-xs font-semibold text-[#3457C9]">
                    +{book.concepts.length - 3} more concepts inside
                  </span>
                )}
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E8EF] pt-6">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5B6578]">
                  Student Launch Price
                </span>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                  <span className="font-serif text-3xl font-bold text-[#1F2A44]">
                    {formatINR(effectivePrice)}
                  </span>
                  {hasDiscount && (
                    <span className="text-sm text-[#5B6578] line-through">
                      {formatINR(book.priceInr)}
                    </span>
                  )}
                  <span className="text-xs font-medium text-[#3457C9]">
                    One-time UPI · Lifetime library
                  </span>
                </div>
              </div>

              <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <Button asChild size="default" className="w-full sm:w-auto">
                  <Link to={`/books/${book.slug}?preview=1`}>
                    <BookOpen className="h-4 w-4 shrink-0" />
                    <span className="truncate">Open 3D Preview</span>
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="default" className="w-full sm:w-auto">
                  <Link to={`/books/${book.slug}`}>
                    View Details
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <article
      className={cn(
        'group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E6E8EF] bg-white p-3 shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-[#3457C9]/40 hover:shadow-card-hover sm:p-4',
        className,
      )}
    >
      <Link
        to={`/books/${book.slug}`}
        className={cn('block rounded-xl p-3 transition-colors', tintBg)}
      >
        <div className="mx-auto w-full max-w-[165px] transition-transform duration-200 group-hover:scale-[1.03]">
          <BookCover2D
            title={book.title}
            subtitle={book.subtitle}
            author={book.authorName}
            category={book.category.name}
            coverImageUrl={book.coverImageUrl}
            compact
          />
        </div>
      </Link>

      <div className="mt-3.5 flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[10px] font-semibold text-[#3457C9]">
            {book.category.name}
          </span>
          <span className="hidden text-[11px] text-[#5B6578] sm:inline">{book.language}</span>
        </div>

        <Link to={`/books/${book.slug}`} className="mt-2 block">
          <h3 className="line-clamp-2 font-serif text-sm font-bold leading-snug text-[#1F2A44] transition-colors group-hover:text-[#3457C9] sm:text-base">
            {book.title}
          </h3>
        </Link>
        <p className="mt-1 truncate text-xs text-[#5B6578]">{book.authorName}</p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E6E8EF] pt-3">
          <div className="flex items-baseline gap-1.5">
            <span className="font-serif text-base font-bold text-[#1F2A44] sm:text-lg">
              {formatINR(effectivePrice)}
            </span>
            {hasDiscount && (
              <span className="text-[11px] text-[#5B6578] line-through">
                {formatINR(book.priceInr)}
              </span>
            )}
          </div>
          <Button asChild size="sm" variant="default" className="min-h-[36px] px-3 text-xs">
            <Link to={`/books/${book.slug}`}>View</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
