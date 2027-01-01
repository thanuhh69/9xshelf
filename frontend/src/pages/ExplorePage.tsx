import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { BookX, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  getAvailableLanguages,
  listBooks,
  listCategories,
} from '@/services/catalogService';
import { BookCard3D } from '@/components/books/BookCard3D';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import type { BookSortOption } from '@/types/book';

const PRICE_OPTIONS = [
  { label: 'Any Price', value: '' },
  { label: 'Under ₹100', value: '100' },
  { label: 'Under ₹150', value: '150' },
  { label: 'Under ₹250', value: '250' },
];

const SORT_OPTIONS: { label: string; value: BookSortOption }[] = [
  { label: 'Newest First', value: 'newest' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Popularity', value: 'popular' },
];

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get('q') ?? '';
  const category = searchParams.get('category') ?? 'all';
  const language = searchParams.get('language') ?? 'all';
  const maxPriceParam = searchParams.get('maxPrice') ?? '';
  const sort = (searchParams.get('sort') as BookSortOption) || 'newest';
  const page = Number(searchParams.get('page') || '1');

  useEffect(() => {
    document.title = 'Explore Books — 9X Shelf by Quantum9X';
  }, []);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: listCategories,
  });

  const booksQuery = useQuery({
    queryKey: ['books', 'explore', { q, category, language, maxPriceParam, sort, page }],
    queryFn: () =>
      listBooks({
        q,
        category,
        language,
        maxPrice: maxPriceParam ? Number(maxPriceParam) : undefined,
        sort,
        page,
        pageSize: 12,
      }),
  });

  const languages = getAvailableLanguages();
  const categories = categoriesQuery.data ?? [];
  const data = booksQuery.data;
  const items = data?.items ?? [];
  const hasActiveFilters = Boolean(q || category !== 'all' || language !== 'all' || maxPriceParam);
  const activeFilterCount = [category !== 'all', language !== 'all', Boolean(maxPriceParam)].filter(
    Boolean,
  ).length;

  const filterControls = (
    <div className="space-y-5">
      <div>
        <label className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#5B6578]">
          Category
        </label>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => updateParam('category', 'all')}
            className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
              category === 'all'
                ? 'bg-[#EEF4FF] font-semibold text-[#3457C9]'
                : 'text-[#5B6578] hover:bg-[#FFFDF8] hover:text-[#1F2A44]'
            }`}
          >
            <span>All Categories</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam('category', cat.slug)}
              className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                category === cat.slug
                  ? 'bg-[#EEF4FF] font-semibold text-[#3457C9]'
                  : 'text-[#5B6578] hover:bg-[#FFFDF8] hover:text-[#1F2A44]'
              }`}
            >
              <span className="truncate">{cat.name}</span>
              <span className="text-xs text-[#5B6578]">{cat.bookCount}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="explore-price" className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#5B6578]">
          Price Range
        </label>
        <select
          id="explore-price"
          value={maxPriceParam}
          onChange={(e) => updateParam('maxPrice', e.target.value)}
          aria-label="Filter by price"
          className="h-11 w-full rounded-xl border border-[#E6E8EF] bg-white px-3.5 text-base sm:text-sm text-[#1F2A44] focus:border-[#3457C9] focus:outline-none"
        >
          {PRICE_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="explore-lang" className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#5B6578]">
          Language
        </label>
        <select
          id="explore-lang"
          value={language}
          onChange={(e) => updateParam('language', e.target.value)}
          aria-label="Filter by language"
          className="h-11 w-full rounded-xl border border-[#E6E8EF] bg-white px-3.5 text-base sm:text-sm text-[#1F2A44] focus:border-[#3457C9] focus:outline-none"
        >
          <option value="all">All Languages</option>
          {languages.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="explore-sort" className="mb-2 block text-xs font-bold uppercase tracking-[0.14em] text-[#5B6578]">
          Sort By
        </label>
        <select
          id="explore-sort"
          value={sort}
          onChange={(e) => updateParam('sort', e.target.value)}
          aria-label="Sort books"
          className="h-11 w-full rounded-xl border border-[#E6E8EF] bg-white px-3.5 text-base sm:text-sm text-[#1F2A44] focus:border-[#3457C9] focus:outline-none"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {hasActiveFilters && (
        <Button type="button" variant="outline" size="sm" onClick={resetFilters} className="w-full">
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All Filters
        </Button>
      )}
    </div>
  );

  return (
    <div className="w-full pb-24 md:pb-20">
      {/* Full-Width Header Banner */}
      <section className="w-full border-b border-[#E6E8EF] bg-[#EEF4FF] py-10 sm:py-14">
        <div className="page-shell">
          <Badge variant="gold">9X Shelf Catalog</Badge>
          <h1 className="mt-3 font-serif text-3xl font-bold text-[#1F2A44] sm:text-5xl">
            Explore Digital Editions
          </h1>
          <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#5B6578] sm:text-base">
            Search by title, author, or engineering topic. Click any book to experience the
            interactive 3D Concept Preview before deciding.
          </p>
        </div>
      </section>

      <section className="page-shell mt-8">
        {/* Top Search + Mobile Bottom-Sheet Trigger */}
        <div className="mb-6 flex items-center gap-2 sm:gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3457C9]" />
            <Input
              type="search"
              value={q}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search books, authors..."
              className="pl-10"
              aria-label="Search books by title, author, or keyword"
            />
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => setMobileFiltersOpen(true)}
            className="shrink-0 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#3457C9]" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[#3457C9] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </Button>

          <span className="hidden text-xs font-medium text-[#5B6578] lg:inline">
            Showing <strong className="text-[#1F2A44]">{data?.total ?? 0}</strong> edition
            {(data?.total ?? 0) === 1 ? '' : 's'}
          </span>
        </div>

        {/* Desktop Sidebar + Full-Width Catalog Grid */}
        <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
          {/* Desktop Left Filter Sidebar */}
          <aside className="hidden lg:block">
            <div className="surface-card sticky top-24 rounded-2xl p-5">
              <div className="mb-4 flex items-center justify-between border-b border-[#E6E8EF] pb-3">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-[#1F2A44]">
                  <SlidersHorizontal className="h-4 w-4 text-[#3457C9]" />
                  Filters &amp; Sort
                </span>
              </div>
              {filterControls}
            </div>
          </aside>

          {/* Results Area */}
          <div className="min-w-0">
            {booksQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                <Skeleton className="h-80 rounded-2xl" />
                <Skeleton className="h-80 rounded-2xl" />
                <Skeleton className="h-80 rounded-2xl" />
                <Skeleton className="h-80 rounded-2xl" />
              </div>
            ) : items.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="surface-card mx-auto max-w-lg rounded-3xl p-10 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#3457C9]">
                  <BookX className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-serif text-2xl font-bold text-[#1F2A44]">
                  No matching books found
                </h2>
                <p className="mt-2 text-sm text-[#5B6578]">
                  Adjust your search keywords or clear the active filters to browse available
                  editions on 9X Shelf.
                </p>
                <Button type="button" onClick={resetFilters} className="mt-6">
                  Reset All Filters
                </Button>
              </motion.div>
            ) : items.length === 1 ? (
              <AnimatePresence mode="wait">
                <motion.div
                  key={items[0].id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                >
                  <BookCard3D book={items[0]} variant="spotlight" />
                </motion.div>
              </AnimatePresence>
            ) : (
              /* 1 card on tiny 320px, 2 cards on 360px+ phones, 4 to 6 book cards per row on desktop */
              <motion.div
                layout
                className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
              >
                <AnimatePresence>
                  {items.map((book) => (
                    <BookCard3D key={book.id} book={book} />
                  ))}
                </AnimatePresence>
              </motion.div>
            )}

            {data && data.totalPages > 1 && (
              <nav
                aria-label="Catalog pagination"
                className="mt-10 flex items-center justify-center gap-2"
              >
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => updateParam('page', String(data.page - 1))}
                >
                  Previous
                </Button>
                <span className="px-3 text-xs font-medium text-[#5B6578]">
                  Page <strong className="text-[#1F2A44]">{data.page}</strong> of {data.totalPages}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={data.page >= data.totalPages}
                  onClick={() => updateParam('page', String(data.page + 1))}
                >
                  Next
                </Button>
              </nav>
            )}
          </div>
        </div>
      </section>

      {/* Mobile Bottom Sheet for Filters */}
      <AnimatePresence>
        {mobileFiltersOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] flex items-end bg-[#1F2A44]/35 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileFiltersOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Filter and sort books"
              className="pb-safe max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border-t border-[#E6E8EF] bg-white p-5 pb-8 shadow-sheet"
            >
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[#E6E8EF]" />
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Filters &amp; Sort</h2>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="rounded-xl border border-[#E6E8EF] p-2 text-[#5B6578]"
                  aria-label="Close filters"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterControls}
              <Button
                type="button"
                className="mt-6 w-full"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Show {data?.total ?? 0} Result{(data?.total ?? 0) === 1 ? '' : 's'}
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
