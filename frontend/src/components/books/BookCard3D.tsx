import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Layers, Sparkles } from 'lucide-react';
import { BookCover2D } from '@/components/books/BookCover2D';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatINR } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import type { Book } from '@/types/book';

interface BookCard3DProps {
  book: Book;
  variant?: 'grid' | 'spotlight';
  className?: string;
}

const TINT_CLASSES = ['bg-[#FFEFE5]', 'bg-[#E8F7F0]', 'bg-[#F1EDFF]'];

export function BookCard3D({ book, variant = 'grid', className }: BookCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const [hovered, setHovered] = useState(false);

  const effectivePrice = book.discountPriceInr ?? book.priceInr;
  const hasDiscount =
    typeof book.discountPriceInr === 'number' && book.discountPriceInr < book.priceInr;

  const tintIdx = book.title.length % TINT_CLASSES.length;
  const tintBg = TINT_CLASSES[tintIdx];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !cardRef.current) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - py) * 7,
      rotateY: (px - 0.5) * 9,
    });
  };

  const handleMouseLeave = () => {
    setHovered(false);
    setTilt({ rotateX: 0, rotateY: 0 });
  };

  if (variant === 'spotlight') {
    return (
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={handleMouseLeave}
        className={cn(
          'group relative overflow-hidden rounded-3xl border border-[#E6E8EF] bg-white p-5 shadow-card transition-all duration-300 hover:shadow-card-hover sm:p-8 lg:p-10',
          className,
        )}
      >
        <div className="relative z-10 grid items-center gap-7 lg:grid-cols-[270px_1fr] xl:grid-cols-[300px_1fr] lg:gap-12">
          {/* Interactive 3D tilting cover inside soft pastel mat */}
          <div className={cn('rounded-2xl p-5 sm:p-6 perspective-1200', tintBg)}>
            <motion.div
              animate={{
                rotateX: hovered ? tilt.rotateX : 0,
                rotateY: hovered ? tilt.rotateY : -5,
                y: hovered ? -5 : 0,
              }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              className="mx-auto w-44 preserve-3d sm:w-52 lg:w-full"
            >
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
            </motion.div>
          </div>

          {/* Editorial copy & metadata */}
          <div className="flex flex-col">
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

              <div className="flex flex-wrap items-center gap-3">
                <Button asChild size="default">
                  <Link to={`/books/${book.slug}?preview=1`}>
                    <BookOpen className="h-4 w-4" />
                    Open 3D Concept Preview
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="default">
                  <Link to={`/books/${book.slug}`}>
                    View Details
                    <ArrowRight className="h-4 w-4" />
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
    <motion.article
      ref={cardRef}
      layout
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
      animate={{
        rotateX: hovered ? tilt.rotateX : 0,
        rotateY: hovered ? tilt.rotateY : 0,
        y: hovered ? -5 : 0,
      }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6E8EF] bg-white p-3.5 shadow-card transition-shadow duration-300 hover:border-[#3457C9]/40 hover:shadow-card-hover sm:p-4',
        className,
      )}
    >
      <Link
        to={`/books/${book.slug}`}
        className={cn('block rounded-xl p-3 transition-colors', tintBg)}
      >
        <div className="mx-auto w-full max-w-[165px]">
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
    </motion.article>
  );
}
