import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  Heart,
  Layers,
  Lock,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { getBookBySlug, getRelatedBooks, submitBookReview } from '@/services/catalogService';
import { marketplaceApi } from '@/services/marketplaceService';
import { BookCover2D } from '@/components/books/BookCover2D';
import { ConceptPreviewPanel } from '@/components/books/ConceptPreviewPanel';
import { BookCard3D } from '@/components/books/BookCard3D';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

const BookDetailStage3D = lazy(() =>
  import('@/components/three/BookDetailStage3D').then((m) => ({ default: m.BookDetailStage3D })),
);

export function BookDetailPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  const wantsPreviewOnLoad = searchParams.get('preview') === '1';
  const [isBookOpen, setIsBookOpen] = useState(wantsPreviewOnLoad);
  const [flatView, setFlatView] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const bookQuery = useQuery({
    queryKey: ['book', slug],
    queryFn: () => getBookBySlug(slug),
    enabled: Boolean(slug),
  });

  const book = bookQuery.data;

  const relatedQuery = useQuery({
    queryKey: ['books', 'related', book?.id],
    queryFn: () => getRelatedBooks(book!.id),
    enabled: Boolean(book?.id),
  });

  const libraryQuery = useQuery({
    queryKey: ['library'],
    queryFn: marketplaceApi.listLibrary,
    enabled: Boolean(user),
  });

  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: marketplaceApi.listWishlist,
    enabled: Boolean(user),
  });

  const ownsBook = Boolean(book && libraryQuery.data?.some((l) => l.book_id === book.id));
  const inWishlist = Boolean(book && wishlistQuery.data?.some((w) => w.book_id === book.id));

  useEffect(() => {
    if (wantsPreviewOnLoad) setIsBookOpen(true);
  }, [wantsPreviewOnLoad]);

  useEffect(() => {
    if (!book) return;
    document.title = `${book.title} — 9X Shelf by Quantum9X`;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', book.shortSummary);

    const scriptId = 'book-jsonld';
    document.getElementById(scriptId)?.remove();

    const ld = document.createElement('script');
    ld.id = scriptId;
    ld.type = 'application/ld+json';
    ld.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: book.title,
      author: { '@type': 'Organization', name: book.authorName },
      bookFormat: 'https://schema.org/EBook',
      inLanguage: book.language,
      numberOfPages: book.pageCount ?? undefined,
      isbn: book.isbn ?? undefined,
      description: book.shortSummary,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: book.discountPriceInr ?? book.priceInr,
        availability: book.isPurchasable
          ? 'https://schema.org/InStock'
          : 'https://schema.org/PreOrder',
      },
    });
    document.head.appendChild(ld);
    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [book]);

  const handleOpenPreview = () => {
    setIsBookOpen(true);
    document.getElementById('concept-preview')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBuyNow = async () => {
    if (!book) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/books/${book.slug}`)}`);
      return;
    }
    if (ownsBook) {
      navigate(`/reader/${book.id}`);
      return;
    }
    setCreatingOrder(true);
    try {
      const order = await marketplaceApi.createOrder(book.id);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      navigate(`/checkout/${order.id}`);
    } catch (err: any) {
      toast({
        title: 'Could not start checkout',
        description: err?.message || 'Please try again.',
        variant: 'error',
      });
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!book) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/books/${book.slug}`)}`);
      return;
    }
    try {
      if (inWishlist) {
        await marketplaceApi.removeFromWishlist(book.id);
        toast({ title: 'Removed from Wishlist' });
      } else {
        await marketplaceApi.addToWishlist(book.id);
        toast({ title: 'Added to Wishlist', variant: 'success' });
      }
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    } catch (err: any) {
      toast({ title: 'Wishlist update failed', description: err?.message, variant: 'error' });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book || reviewComment.trim().length < 8) {
      toast({ title: 'Write at least 8 characters for your review', variant: 'error' });
      return;
    }
    setSubmittingReview(true);
    try {
      await submitBookReview(book.id, { rating: reviewRating, comment: reviewComment.trim() });
      setReviewComment('');
      queryClient.invalidateQueries({ queryKey: ['book', slug] });
      toast({ title: 'Verified review published', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not submit review', description: err?.message, variant: 'error' });
    } finally {
      setSubmittingReview(false);
    }
  };

  if (bookQuery.isLoading) {
    return (
      <div className="page-shell py-12">
        <Skeleton className="h-8 w-40" />
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          <Skeleton className="h-[460px] rounded-3xl" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-56" />
          </div>
        </div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="page-shell py-24 text-center">
        <h1 className="font-serif text-3xl font-bold text-[#1F2A44] sm:text-4xl">
          Book Not Found
        </h1>
        <p className="mt-3 text-sm text-[#5B6578]">
          The edition you are looking for is not published on 9X Shelf.
        </p>
        <Button asChild className="mt-6">
          <Link to="/books">Return to Explore</Link>
        </Button>
      </div>
    );
  }

  const effectivePrice = book.discountPriceInr ?? book.priceInr;
  const hasDiscount =
    typeof book.discountPriceInr === 'number' && book.discountPriceInr < book.priceInr;
  const relatedBooks = relatedQuery.data ?? [];

  return (
    <div className="w-full bg-[#FFFDF8] pb-28">
      <div className="page-shell pt-6 sm:pt-8">
        <Link
          to="/books"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#3457C9] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore Books
        </Link>

        {/* Full-Width Two-Column Desktop / Stacked Mobile */}
        <div className="mt-5 grid items-start gap-6 sm:mt-6 sm:gap-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12 xl:gap-16">
          <div className="min-w-0">
            <Suspense
              fallback={
                <div className="flex h-[290px] w-full items-center justify-center rounded-3xl border border-[#E6E8EF] bg-[#EEF4FF]/70 p-6 min-[390px]:h-[340px] sm:h-[450px]">
                  <div className="w-44 sm:w-60">
                    <BookCover2D
                      title={book.title}
                      subtitle={book.subtitle}
                      author={book.authorName}
                      category={book.category.name}
                      coverImageUrl={book.coverImageUrl}
                    />
                  </div>
                </div>
              }
            >
              <BookDetailStage3D
                book={book}
                isOpen={isBookOpen}
                flatView={flatView}
                onToggleOpen={() => setIsBookOpen((prev) => !prev)}
              />
            </Suspense>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={handleOpenPreview}>
                <BookOpen className="h-4 w-4 text-[#3457C9]" />
                {isBookOpen ? 'Jump to Preview' : 'Open 3D Preview'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setFlatView((prev) => !prev)}
              >
                <Eye className="h-4 w-4 text-[#3457C9]" />
                {flatView ? 'Show 3D Book' : 'Flat 2D Cover'}
              </Button>
            </div>
          </div>

          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="peach">{book.category.name}</Badge>
              {book.editionLabel && <Badge variant="navy">{book.editionLabel}</Badge>}
              {ownsBook && <Badge variant="mint">Owned in Your Library</Badge>}
            </div>

            <h1 className="mt-4 font-serif text-3xl font-bold leading-tight text-[#1F2A44] sm:text-4xl xl:text-[2.9rem]">
              {book.title}
            </h1>

            {book.subtitle && (
              <p className="mt-3 text-base leading-relaxed text-[#5B6578]">{book.subtitle}</p>
            )}

            <p className="mt-3 text-sm text-[#5B6578]">
              By <span className="font-semibold text-[#1F2A44]">{book.authorName}</span>
            </p>

            {/* Price Card */}
            <div className="surface-card mt-6 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#5B6578]">
                    Digital Edition Price
                  </span>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-serif text-4xl font-bold text-[#1F2A44]">
                      {formatINR(effectivePrice)}
                    </span>
                    {hasDiscount && (
                      <span className="text-base text-[#5B6578] line-through">
                        {formatINR(book.priceInr)}
                      </span>
                    )}
                  </div>
                </div>
                <Badge variant="mint">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
                  Direct UPI · Manual Verification
                </Badge>
              </div>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
                {ownsBook ? (
                  <Button asChild size="lg" className="w-full sm:w-auto">
                    <Link to={`/reader/${book.id}`}>
                      <BookOpen className="h-4 w-4" />
                      Read Now in Library
                    </Link>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleBuyNow}
                    disabled={!book.isPurchasable || creatingOrder}
                    className="w-full sm:w-auto"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {creatingOrder ? 'Creating Order...' : `Buy Now — ${formatINR(effectivePrice)}`}
                  </Button>
                )}

                <Button
                  type="button"
                  size="lg"
                  variant="secondary"
                  onClick={handleToggleWishlist}
                  className="w-full sm:w-auto"
                >
                  <Heart
                    className={`h-4 w-4 ${inWishlist ? 'fill-[#F2B84B] text-[#F2B84B]' : 'text-[#3457C9]'}`}
                  />
                  {inWishlist ? 'Saved in Wishlist' : 'Add to Wishlist'}
                </Button>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E6E8EF] pt-4 text-xs font-medium text-[#5B6578]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#3457C9]" />
                  Added to My Library after UPI approval
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[#3457C9]" />
                  Integrated PDF reader + private download
                </span>
              </div>
            </div>

            <div className="mt-6">
              <h2 className="font-sans text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
                About This Book
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#5B6578] sm:text-base">
                {book.description}
              </p>
            </div>

            <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-[#E6E8EF] bg-white p-4 shadow-sm sm:grid-cols-3">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6578]">
                  Category
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[#1F2A44]">{book.category.name}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6578]">
                  Language
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[#1F2A44]">{book.language}</dd>
              </div>
              {book.pageCount && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6578]">
                    Length
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#1F2A44]">
                    {book.pageCount} pages
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6578]">
                  Format
                </dt>
                <dd className="mt-1 text-sm font-semibold text-[#1F2A44]">
                  Digital PDF + Web Reader
                </dd>
              </div>
              {book.concepts.length > 0 && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6578]">
                    Key Concepts
                  </dt>
                  <dd className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#1F2A44]">
                    <Layers className="h-3.5 w-3.5 text-[#3457C9]" />
                    {book.concepts.length} covered
                  </dd>
                </div>
              )}
              {book.isbn && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6578]">
                    ISBN
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-[#1F2A44]">{book.isbn}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        {/* CONCEPT PREVIEW SECTION */}
        <div className="mt-12">
          <ConceptPreviewPanel
            book={book}
            isBookOpen={isBookOpen}
            flatView={flatView}
            onToggleFlatView={() => setFlatView((prev) => !prev)}
            onSkipAnimation={() => {
              setFlatView(true);
              setIsBookOpen(true);
            }}
          />
        </div>

        {/* GENUINE VERIFIED REVIEWS */}
        <section className="mt-12">
          <div className="mb-5">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
              Verified Readers Only
            </span>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:text-3xl">
              Reader Reviews
            </h2>
          </div>

          {ownsBook && (
            <form onSubmit={handleSubmitReview} className="surface-card mb-6 rounded-2xl p-5 sm:p-6">
              <p className="text-sm font-semibold text-[#1F2A44]">Share Your Verified Review</p>
              <div className="mt-3 flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="rounded-lg p-1.5"
                    aria-label={`Rate ${star} out of 5`}
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= reviewRating ? 'fill-[#F2B84B] text-[#F2B84B]' : 'text-[#D3D8E6]'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="What helped you most in this book?"
                className="mt-3 w-full rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3.5 py-2.5 text-base sm:text-sm text-[#1F2A44] placeholder:text-[#5B6578] focus:border-[#3457C9] focus:outline-none"
              />
              <Button type="submit" size="sm" disabled={submittingReview} className="mt-3">
                {submittingReview ? 'Publishing...' : 'Publish Verified Review'}
              </Button>
            </form>
          )}

          {book.reviews.length === 0 ? (
            <div className="surface-card flex items-start gap-3.5 rounded-2xl p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FF] text-[#3457C9]">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-[#1F2A44]">No verified reviews yet</p>
                <p className="mt-1 text-sm text-[#5B6578]">
                  Only customers with a verified purchase of this book in their 9X Shelf library
                  can submit a review.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {book.reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="surface-card rounded-2xl p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F2A44]">{rev.reviewerName}</span>
                    <Badge variant="gold">Verified Owner · {rev.rating}/5</Badge>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5B6578]">{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* RELATED BOOKS — Hidden when empty */}
        {relatedBooks.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif text-2xl font-bold text-[#1F2A44] sm:text-3xl">
              Related Books
            </h2>
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {relatedBooks.map((item) => (
                <BookCard3D key={item.id} book={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* STICKY BUY NOW BAR (White, high-contrast, touch-friendly, safe-area aware) */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#E6E8EF] bg-white shadow-sheet">
        <div className="page-shell flex items-center justify-between gap-2.5 py-2.5 sm:gap-3 sm:py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-serif text-xs font-bold text-[#1F2A44] min-[360px]:text-sm sm:text-base">
              {book.title}
            </p>
            <div className="flex items-baseline gap-1.5 sm:gap-2">
              <span className="font-serif text-base font-bold text-[#1F2A44] sm:text-lg">
                {formatINR(effectivePrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-[#5B6578] line-through">
                  {formatINR(book.priceInr)}
                </span>
              )}
              <span className="hidden text-xs text-[#5B6578] sm:inline">
                · Direct UPI checkout
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleToggleWishlist}
              aria-label="Add to Wishlist"
              className="min-h-[44px] px-2.5 sm:px-3.5"
            >
              <Heart
                className={`h-4 w-4 ${inWishlist ? 'fill-[#F2B84B] text-[#F2B84B]' : 'text-[#3457C9]'}`}
              />
              <span className="hidden sm:inline">{inWishlist ? 'Saved' : 'Wishlist'}</span>
            </Button>
            {ownsBook ? (
              <Button asChild size="default" className="px-3.5 sm:px-5">
                <Link to={`/reader/${book.id}`}>
                  <BookOpen className="h-4 w-4" />
                  Read Now
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                size="default"
                onClick={handleBuyNow}
                disabled={!book.isPurchasable || creatingOrder}
                className="px-3.5 sm:px-5"
              >
                <ShoppingBag className="h-4 w-4" />
                {creatingOrder ? 'Starting...' : 'Buy Now'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
