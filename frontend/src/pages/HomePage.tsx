import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  FileText,
  Layers,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { BookCover2D } from '@/components/books/BookCover2D';
import { BookCard3D } from '@/components/books/BookCard3D';
import { MagneticButton } from '@/components/animations/MagneticButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/context/ToastContext';
import {
  getBookBySlug,
  listBestsellers,
  listBooks,
  listCategories,
} from '@/services/catalogService';
import { HOME_FAQ_ITEMS } from '@/data/faq';

const HeroShelfScene = lazy(() =>
  import('@/components/three/HeroShelfScene').then((m) => ({ default: m.HeroShelfScene })),
);

const newsletterSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});
type NewsletterValues = z.infer<typeof newsletterSchema>;

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: Eye,
    tint: 'bg-[#FFEFE5]',
    title: 'Preview Free',
    description:
      'Open any book in 3D to inspect its key concepts, table of contents, and real sample pages — no account required.',
  },
  {
    step: '02',
    icon: QrCode,
    tint: 'bg-[#EEF4FF]',
    title: 'Pay by UPI',
    description:
      'Scan the flat QR code or copy the UPI ID and pay the exact INR amount from any Indian UPI app.',
  },
  {
    step: '03',
    icon: ShieldCheck,
    tint: 'bg-[#E8F7F0]',
    title: 'We Verify',
    description:
      'Submit your UTR reference on your order page. Our team manually verifies the credit against our bank statement.',
  },
  {
    step: '04',
    icon: BookOpen,
    tint: 'bg-[#F1EDFF]',
    title: 'Read in Your Library',
    description:
      'Once approved, your book unlocks automatically in My Library with the integrated PDF reader and private downloads.',
  },
];

const CATEGORY_TINTS = [
  'bg-[#FFEFE5] border-[#F6D7C5]',
  'bg-[#E8F7F0] border-[#C8EBD9]',
  'bg-[#F1EDFF] border-[#DCD4FA]',
];

export function HomePage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [subscribed, setSubscribed] = useState(false);
  const [sampleIdx, setSampleIdx] = useState(0);

  useEffect(() => {
    document.title = '9X Shelf by Quantum9X — A Better Shelf. A Smarter You.';
  }, []);

  const booksQuery = useQuery({
    queryKey: ['books', 'home'],
    queryFn: () => listBooks({ sort: 'newest', pageSize: 6 }),
  });

  const books = booksQuery.data?.items ?? [];
  const featuredBook = books.find((b) => b.isFeatured) ?? books[0];

  // Fetch full details (real concepts & sample pages) for the Look Inside section
  const featuredDetailQuery = useQuery({
    queryKey: ['book', featuredBook?.slug],
    queryFn: () => getBookBySlug(featuredBook!.slug),
    enabled: Boolean(featuredBook?.slug),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: listCategories,
  });

  const bestsellersQuery = useQuery({
    queryKey: ['books', 'bestsellers'],
    queryFn: listBestsellers,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<NewsletterValues>({
    resolver: zodResolver(newsletterSchema),
  });

  const onSubscribe = async (values: NewsletterValues) => {
    setSubscribed(true);
    reset();
    toast({
      title: 'You are on the 9X Shelf release list',
      description: `We will notify ${values.email} as new Quantum9X editions launch.`,
      variant: 'success',
    });
  };

  const featuredDetail = featuredDetailQuery.data;
  const categories = categoriesQuery.data ?? [];
  const bestsellers = bestsellersQuery.data ?? [];
  const hasMultipleBooks = books.length > 1;
  const samplePages = featuredDetail?.previewPages ?? [];
  const activeSample = samplePages[sampleIdx];

  return (
    <div className="w-full">
      {/* 1. COMPACT SUNLIT LIBRARY 3D HERO (Next section partly visible on first screen) */}
      <section className="relative w-full overflow-hidden border-b border-[#E6E8EF] bg-[#FFFDF8] py-5 sm:py-7 lg:py-8">
        {/* Softly blurred original sunlit library background + readable Warm Ivory overlay */}
        <img
          src="/hero-library-bg.webp"
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-60"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FFFDF8]/92 via-[#FFFDF8]/78 to-[#EEF4FF]/45"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#FFFDF8] to-transparent"
          aria-hidden="true"
        />

        <div className="page-shell relative z-10">
          <div className="grid items-center gap-5 sm:gap-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 xl:gap-14">
            {/* Editorial Copy (order-2 below 3D books on mobile; order-1 left on desktop) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="order-2 min-w-0 lg:order-1"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#3457C9] sm:text-xs sm:tracking-[0.2em]">
                9X Shelf by Quantum9X · Discover. Read. Grow.
              </p>

              <h1 className="mt-2.5 font-serif text-[1.75rem] font-bold leading-[1.1] tracking-tight text-[#1F2A44] min-[360px]:text-3xl sm:text-5xl xl:text-[3.75rem]">
                A Better Shelf.{' '}
                <span className="block text-[#3457C9] sm:inline">A Smarter You.</span>
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#1F2A44]/85 sm:mt-4 sm:text-lg">
                Discover digital books that help you learn, build and grow. Inspect concepts and
                real sample pages in 3D before you pay.
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <MagneticButton className="w-full sm:w-auto">
                  <Button asChild size="lg" className="w-full sm:w-auto">
                    <Link to="/books">
                      Explore Books
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </MagneticButton>

                <MagneticButton className="w-full sm:w-auto">
                  <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                    <Link
                      to={
                        featuredBook
                          ? `/books/${featuredBook.slug}?preview=1`
                          : '/books'
                      }
                    >
                      <Compass className="h-4 w-4 text-[#3457C9]" />
                      Discover Your Next Read
                    </Link>
                  </Button>
                </MagneticButton>
              </div>
            </motion.div>

            {/* Interactive 3D Daylight Book Stack on Warm Wooden Shelf (lazy-loaded with instant 2D cover) */}
            <div className="order-1 min-w-0 lg:order-2">
              {featuredBook ? (
                <Suspense
                  fallback={
                    <div className="flex h-[250px] w-full items-center justify-center rounded-3xl border border-[#E6E8EF]/90 bg-white/90 shadow-card sm:h-[330px] lg:h-[430px] xl:h-[470px]">
                      <div className="w-40 sm:w-52">
                        <BookCover2D
                          title={featuredBook.title}
                          subtitle={featuredBook.subtitle}
                          author={featuredBook.authorName}
                          category={featuredBook.category.name}
                          coverImageUrl={featuredBook.coverImageUrl}
                        />
                      </div>
                    </div>
                  }
                >
                  <HeroShelfScene
                    featuredBook={featuredBook}
                    onSelectFeaturedBook={() =>
                      navigate(`/books/${featuredBook.slug}?preview=1`)
                    }
                  />
                </Suspense>
              ) : (
                <Skeleton className="h-[250px] w-full rounded-3xl sm:h-[330px] lg:h-[430px]" />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS (Starts visibly right below the hero on the first screen) */}
      <section className="w-full border-b border-[#E6E8EF] bg-[#EEF4FF] py-10 sm:py-14">
        <div className="page-shell">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
                Simple &amp; Transparent
              </span>
              <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
                How It Works
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#5B6578]">
              Preview freely, pay directly via UPI, and read permanently in your personal library.
            </p>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="surface-card rounded-2xl p-5 transition-shadow hover:shadow-card-hover"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.tint}`}
                    >
                      <Icon className="h-5 w-5 text-[#3457C9]" />
                    </div>
                    <span className="font-serif text-lg font-bold text-[#3457C9]/65">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-bold text-[#1F2A44]">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#5B6578]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. LOOK INSIDE THE BOOK (Real concepts & real sample pages from API; hidden if absent) */}
      {featuredDetail &&
        (featuredDetail.concepts.length > 0 || samplePages.length > 0) && (
          <section className="w-full border-b border-[#E6E8EF] bg-[#FFFDF8] py-12 sm:py-16">
            <div className="page-shell">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
                    Free Preview · {featuredDetail.title}
                  </span>
                  <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
                    Look Inside the Book
                  </h2>
                </div>
                <Button asChild size="sm" variant="secondary">
                  <Link to={`/books/${featuredDetail.slug}?preview=1`}>
                    <BookOpen className="h-4 w-4 text-[#3457C9]" />
                    Open Full 3D Preview
                  </Link>
                </Button>
              </div>

              <div className="mt-8 grid gap-6 sm:gap-8 lg:grid-cols-2">
                {/* Real Concepts List */}
                {featuredDetail.concepts.length > 0 && (
                  <div className="surface-card min-w-0 rounded-2xl p-4 sm:rounded-3xl sm:p-6">
                    <div className="flex items-center justify-between border-b border-[#E6E8EF] pb-4">
                      <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#1F2A44]">
                        <Layers className="h-5 w-5 text-[#3457C9]" />
                        Key Concepts You Will Learn
                      </h3>
                      <span className="text-xs font-semibold text-[#5B6578]">
                        {featuredDetail.concepts.length} concepts
                      </span>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {featuredDetail.concepts.slice(0, 6).map((c) => (
                        <div
                          key={c.id}
                          className="rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4"
                        >
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#3457C9]">
                            {c.chapterLabel}
                          </span>
                          <h4 className="mt-1 font-serif text-base font-bold text-[#1F2A44]">
                            {c.title}
                          </h4>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5B6578]">
                            {c.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Real Sample Pages Reader Excerpt */}
                {activeSample && (
                  <div className="surface-card flex min-w-0 flex-col justify-between rounded-2xl p-4 sm:rounded-3xl sm:p-6">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E8EF] pb-4">
                        <h3 className="flex items-center gap-2 font-serif text-xl font-bold text-[#1F2A44]">
                          <FileText className="h-5 w-5 text-[#3457C9]" />
                          Real Sample Page
                        </h3>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={sampleIdx === 0}
                            onClick={() => setSampleIdx((p) => Math.max(0, p - 1))}
                            aria-label="Previous sample page"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <span className="min-w-[54px] text-center text-xs font-semibold text-[#1F2A44]">
                            {sampleIdx + 1} / {samplePages.length}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={sampleIdx >= samplePages.length - 1}
                            onClick={() =>
                              setSampleIdx((p) => Math.min(samplePages.length - 1, p + 1))
                            }
                            aria-label="Next sample page"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      <div className="mt-5">
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#3457C9]">
                          {activeSample.chapterTitle}
                        </p>
                        <h4 className="mt-2 font-serif text-2xl font-bold text-[#1F2A44]">
                          {activeSample.heading}
                        </h4>
                        <div className="mt-3 space-y-3 text-sm leading-7 text-[#5B6578]">
                          {(activeSample.paragraphs ?? []).map((p, i) => (
                            <p key={i}>{p}</p>
                          ))}
                        </div>
                        {activeSample.codeSnippet && (
                          <div className="mt-4 max-w-full overflow-hidden rounded-xl border border-[#DCE5FA] bg-[#EEF4FF]">
                            <div className="border-b border-[#DCE5FA] bg-white/80 px-3.5 py-1.5 text-[11px] font-semibold text-[#3457C9]">
                              {activeSample.codeSnippet.caption}
                            </div>
                            <pre className="max-w-full overflow-x-auto p-3.5 text-xs text-[#1F2A44]">
                              <code>{activeSample.codeSnippet.code}</code>
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E8EF] pt-4">
                      <span className="text-xs text-[#5B6578]">
                        Public preview excerpt · Full book unlocked after UPI verification
                      </span>
                      <Link
                        to={`/books/${featuredDetail.slug}`}
                        className="text-xs font-semibold text-[#3457C9] hover:underline"
                      >
                        View Full Details →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

      {/* 4. FEATURED LAUNCH EDITION */}
      <section className="w-full border-b border-[#E6E8EF] bg-[#EEF4FF] py-12 sm:py-16">
        <div className="page-shell">
          <div className="mb-7 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
                Curated Spotlight
              </span>
              <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
                {hasMultipleBooks ? 'Featured Books' : 'Featured Launch Edition'}
              </h2>
            </div>
            <Link
              to="/books"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#3457C9] hover:underline"
            >
              Browse catalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {booksQuery.isLoading ? (
            <Skeleton className="h-80 w-full rounded-3xl" />
          ) : featuredBook ? (
            <BookCard3D book={featuredBook} variant="spotlight" />
          ) : null}
        </div>
      </section>

      {/* 5. POPULAR CATEGORIES */}
      {categories.length > 0 && (
        <section className="w-full border-b border-[#E6E8EF] bg-[#FFFDF8] py-12 sm:py-16">
          <div className="page-shell">
            <div className="mb-7 max-w-3xl">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
                Browse by Shelf
              </span>
              <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
                Popular Categories
              </h2>
            </div>

            <div
              className={
                categories.length === 1
                  ? 'grid gap-6'
                  : 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3'
              }
            >
              {categories.map((cat, idx) => (
                <Link
                  key={cat.id}
                  to={`/books?category=${encodeURIComponent(cat.slug)}`}
                  className={`group relative overflow-hidden rounded-3xl border p-6 shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover sm:p-8 ${
                    CATEGORY_TINTS[idx % CATEGORY_TINTS.length]
                  }`}
                >
                  <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                    <div className="max-w-2xl">
                      <span className="inline-flex items-center gap-2 rounded-full border border-[#E6E8EF] bg-white px-3 py-1 text-xs font-semibold text-[#1F2A44]">
                        <BookOpen className="h-3.5 w-3.5 text-[#3457C9]" />
                        {cat.bookCount} published title{cat.bookCount === 1 ? '' : 's'}
                      </span>
                      <h3 className="mt-3 font-serif text-2xl font-bold text-[#1F2A44] group-hover:text-[#3457C9]">
                        {cat.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#5B6578]">
                        {cat.description}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#1F2A44] shadow-sm transition-colors group-hover:bg-[#F2B84B] sm:self-center">
                      Explore Shelf
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. BESTSELLING BOOKS — Strictly hidden until genuine verified sales exist */}
      {bestsellers.length > 0 && (
        <section className="w-full border-b border-[#E6E8EF] bg-[#EEF4FF] py-12 sm:py-16">
          <div className="page-shell">
            <div className="mb-7">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
                From Verified Orders
              </span>
              <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
                Bestselling Books
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 sm:gap-6">
              {bestsellers.map((book) => (
                <BookCard3D key={book.id} book={book} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. FAQ SECTION (Rendered strictly from owner-approved answers in src/data/faq.ts) */}
      {HOME_FAQ_ITEMS.length > 0 && (
        <section id="faq" className="w-full border-b border-[#E6E8EF] bg-[#FFFDF8] py-12 sm:py-16">
          <div className="page-shell">
            <div className="max-w-3xl">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
                Answers Before You Buy
              </span>
              <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="mt-7 grid gap-4 md:grid-cols-2">
              {HOME_FAQ_ITEMS.map((item) => (
                <details
                  key={item.id}
                  open
                  className="surface-card rounded-2xl p-5"
                >
                  <summary className="cursor-pointer list-none font-serif text-lg font-bold text-[#1F2A44]">
                    {item.question}
                  </summary>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5B6578]">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. NEWSLETTER SUBSCRIPTION */}
      <section className="w-full bg-[#FFFDF8] py-12 sm:py-16">
        <div className="page-shell">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="navy">Release Dispatch</Badge>
            <h2 className="mt-3 font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
              Get Notified When New Editions Land
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5B6578] sm:text-base">
              Join the 9X Shelf dispatch for new Quantum9X book launches and sample chapter drops.
            </p>

            {subscribed ? (
              <div className="mt-6 inline-flex items-center gap-2.5 rounded-xl border border-[#C6EAD9] bg-[#E8F7F0] px-5 py-3.5 text-sm font-semibold text-[#1F2A44]">
                <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                Subscribed! You will hear from Quantum9X as new titles publish.
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubscribe)}
                noValidate
                className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
              >
                <div className="flex-1 text-left">
                  <Input
                    type="email"
                    placeholder="you@college.edu"
                    aria-label="Email address for newsletter"
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="mt-1.5 text-xs text-[#DC2626]">{errors.email.message}</p>
                  )}
                </div>
                <Button type="submit" disabled={isSubmitting} className="shrink-0">
                  Notify Me
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
