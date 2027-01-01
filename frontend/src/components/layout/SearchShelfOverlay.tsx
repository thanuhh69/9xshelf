import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BookOpen, Search, X } from 'lucide-react';
import { listBooks } from '@/services/catalogService';
import { BookCover2D } from '@/components/books/BookCover2D';
import { formatINR } from '@/lib/utils';
import type { Book } from '@/types/book';

interface SearchShelfOverlayProps {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export function SearchShelfOverlay({
  open,
  onClose,
  initialQuery = '',
}: SearchShelfOverlayProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Book[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    listBooks({ q: query, pageSize: 6 })
      .then((res) => {
        if (active) setResults(res.items);
      })
      .catch(() => {
        if (active) setResults([]);
      });
    return () => {
      active = false;
    };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClose();
    navigate(query.trim() ? `/books?q=${encodeURIComponent(query.trim())}` : '/books');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[80] flex items-start justify-center bg-[#1F2A44]/35 px-3 pt-4 sm:px-4 sm:pt-20"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E6E8EF] bg-white shadow-card-hover sm:rounded-3xl"
            role="dialog"
            aria-modal="true"
            aria-label="Search 9X Shelf books"
          >
            <form
              onSubmit={handleSubmit}
              className="flex shrink-0 items-center gap-2 border-b border-[#E6E8EF] bg-[#FFFDF8] px-3.5 py-3 sm:gap-3 sm:px-5 sm:py-4"
            >
              <Search className="h-5 w-5 shrink-0 text-[#3457C9]" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search books, topics, or authors..."
                className="min-w-0 flex-1 bg-transparent text-base text-[#1F2A44] placeholder:text-[#5B6578] focus:outline-none"
                aria-label="Search books"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="min-h-[36px] shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-[#5B6578] hover:bg-[#EEF4FF] hover:text-[#1F2A44]"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6E8EF] bg-white text-[#5B6578] transition-colors hover:border-[#3457C9] hover:text-[#3457C9]"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            <div className="flex-1 overflow-y-auto bg-white p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.16em] text-[#5B6578]">
                <span>
                  {query.trim()
                    ? `Shelf matches for “${query.trim()}”`
                    : 'Currently on the 9X Shelf'}
                </span>
                <span className="text-[#3457C9]">
                  {results.length} title{results.length === 1 ? '' : 's'}
                </span>
              </div>

              {results.length > 0 ? (
                <div className="relative pb-3 perspective-1200">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <AnimatePresence mode="popLayout">
                      {results.map((book, idx) => (
                        <motion.button
                          key={book.id}
                          type="button"
                          layout
                          initial={{ opacity: 0, y: 18, scale: 0.94 }}
                          animate={{
                            opacity: 1,
                            y: query.trim() ? -4 : 0,
                            scale: query.trim() ? 1.01 : 1,
                          }}
                          exit={{ opacity: 0, y: 14, scale: 0.95 }}
                          transition={{
                            type: 'spring',
                            stiffness: 280,
                            damping: 22,
                            delay: idx * 0.04,
                          }}
                          onClick={() => {
                            onClose();
                            navigate(`/books/${book.slug}?preview=1`);
                          }}
                          className="group flex items-center gap-4 rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-3.5 text-left shadow-sm transition-all hover:border-[#3457C9]/50 hover:bg-[#EEF4FF]/50 hover:shadow-card"
                        >
                          <div className="w-16 shrink-0 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105">
                            <BookCover2D
                              title={book.title}
                              author={book.authorName}
                              category={book.category.name}
                              coverImageUrl={book.coverImageUrl}
                              mini
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#3457C9]">
                              {book.category.name}
                            </span>
                            <h4 className="mt-0.5 line-clamp-2 font-serif text-base font-bold text-[#1F2A44] group-hover:text-[#3457C9]">
                              {book.title}
                            </h4>
                            <p className="mt-1 text-xs text-[#5B6578]">{book.authorName}</p>
                            <div className="mt-2 flex items-center justify-between">
                              <span className="font-serif text-sm font-bold text-[#1F2A44]">
                                {formatINR(book.discountPriceInr ?? book.priceInr)}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3457C9]">
                                <BookOpen className="h-3 w-3" />
                                Concept Preview
                              </span>
                            </div>
                          </div>
                        </motion.button>
                      ))}
                    </AnimatePresence>
                  </div>

                  {/* Daylight Honey-Gold Shelf Accent Ledge */}
                  <div
                    className="mt-5 h-1.5 w-full rounded-full bg-gradient-to-r from-[#EEF4FF] via-[#F2B84B] to-[#EEF4FF]"
                    aria-hidden="true"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] px-6 py-10 text-center">
                  <p className="font-serif text-lg font-bold text-[#1F2A44]">
                    No matching books on the shelf yet
                  </p>
                  <p className="mt-1.5 text-sm text-[#5B6578]">
                    Try searching for “Python”, “functions”, “data structures”, or browse the full
                    catalog.
                  </p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8EF] pt-3.5 text-xs text-[#5B6578]">
                <span className="hidden sm:inline">Press Esc to close · Enter to view in Explore</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(
                      query.trim()
                        ? `/books?q=${encodeURIComponent(query.trim())}`
                        : '/books',
                    );
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#3457C9] hover:underline"
                >
                  Open Explore Catalog
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
