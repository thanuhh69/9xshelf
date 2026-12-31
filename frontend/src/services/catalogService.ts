import { apiRequest, resolveMediaUrl } from '@/services/apiClient';
import type { Book, BookCategory, BookPreviewPage, BookQueryFilters } from '@/types/book';

export interface PaginatedBooksResult {
  items: Book[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  book_count: number;
}

interface ApiPreviewPageRaw {
  pageNumber?: number;
  page_number?: number;
  chapterTitle?: string;
  chapter_title?: string;
  heading?: string;
  paragraphs?: string[] | string;
  excerpt?: string;
  codeSnippet?: BookPreviewPage['codeSnippet'];
  code_snippet?: BookPreviewPage['codeSnippet'];
  takeaway?: string;
}

interface ApiBook {
  id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  author_name: string;
  category: ApiCategory;
  short_summary: string;
  description: string;
  price_inr: string | number;
  discount_price_inr?: string | number | null;
  language: string;
  page_count?: number | null;
  isbn?: string | null;
  edition_label?: string | null;
  accent_color: string;
  cover_image_url?: string | null;
  preview_pdf_url?: string | null;
  is_featured: boolean;
  is_published: boolean;
  is_purchasable: boolean;
  sales_count: number;
  published_at?: string | null;
  concepts: {
    id: string;
    order: number;
    title: string;
    summary: string;
    chapter_label: string;
  }[];
  chapters: {
    id: string;
    number: number;
    title: string;
    summary: string;
    start_page?: number | null;
  }[];
  preview_pages: ApiPreviewPageRaw[];
  reviews: {
    id: string;
    reviewer_name: string;
    rating: number;
    title?: string | null;
    comment: string;
    created_at: string;
    verified_purchase: boolean;
  }[];
}

function normalizePreviewPages(rawPages?: ApiPreviewPageRaw[] | null): BookPreviewPage[] {
  if (!Array.isArray(rawPages)) return [];
  return rawPages
    .filter((p): p is ApiPreviewPageRaw => Boolean(p && typeof p === 'object'))
    .map((p, idx) => {
      let paragraphs: string[] = [];
      if (Array.isArray(p.paragraphs)) {
        paragraphs = p.paragraphs.map((item) => String(item ?? '').trim()).filter(Boolean);
      } else if (typeof p.paragraphs === 'string' && p.paragraphs.trim()) {
        paragraphs = p.paragraphs
          .split(/\r?\n\s*\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean);
      } else if (typeof p.excerpt === 'string' && p.excerpt.trim()) {
        paragraphs = p.excerpt
          .split(/\r?\n\s*\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean);
      }

      return {
        pageNumber: Number(p.pageNumber ?? p.page_number ?? idx + 1) || idx + 1,
        chapterTitle: String(p.chapterTitle ?? p.chapter_title ?? `Sample ${idx + 1}`),
        heading: String(p.heading ?? ''),
        paragraphs,
        codeSnippet: p.codeSnippet ?? p.code_snippet ?? undefined,
        takeaway: p.takeaway ? String(p.takeaway) : undefined,
      };
    })
    .filter((p) => p.heading || p.paragraphs.length > 0);
}

function mapCategory(cat: ApiCategory): BookCategory {
  return {
    id: cat.id,
    name: cat.name,
    slug: cat.slug,
    description: cat.description,
    bookCount: cat.book_count ?? 0,
  };
}

function mapBook(b: ApiBook): Book {
  return {
    id: b.id,
    slug: b.slug,
    title: b.title,
    subtitle: b.subtitle ?? undefined,
    authorName: b.author_name,
    category: mapCategory(b.category),
    shortSummary: b.short_summary,
    description: b.description,
    priceInr: Number(b.price_inr),
    discountPriceInr: b.discount_price_inr != null ? Number(b.discount_price_inr) : null,
    language: b.language,
    pageCount: b.page_count ?? null,
    isbn: b.isbn ?? null,
    editionLabel: b.edition_label ?? undefined,
    coverImageUrl: resolveMediaUrl(b.cover_image_url),
    previewPdfUrl: resolveMediaUrl(b.preview_pdf_url),
    accentColor: b.accent_color || '#D6AE63',
    isFeatured: b.is_featured,
    isPublished: b.is_published,
    isPurchasable: b.is_purchasable,
    salesCount: b.sales_count ?? 0,
    publishedAt: b.published_at || new Date().toISOString(),
    concepts: (b.concepts || []).map((c) => ({
      id: c.id,
      order: c.order,
      title: c.title,
      summary: c.summary,
      chapterLabel: c.chapter_label,
    })),
    chapters: (b.chapters || []).map((ch) => ({
      id: ch.id,
      number: ch.number,
      title: ch.title,
      summary: ch.summary,
      startPage: ch.start_page ?? undefined,
    })),
    previewPages: normalizePreviewPages(b.preview_pages),
    reviews: (b.reviews || []).map((r) => ({
      id: r.id,
      reviewerName: r.reviewer_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      verifiedPurchase: r.verified_purchase,
    })),
  };
}

export async function listBooks(filters: BookQueryFilters = {}): Promise<PaginatedBooksResult> {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.language && filters.language !== 'all') params.set('language', filters.language);
  if (filters.maxPrice && filters.maxPrice > 0) params.set('max_price', String(filters.maxPrice));
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.pageSize) params.set('page_size', String(filters.pageSize));

  const qs = params.toString();
  const res = await apiRequest<{
    items: ApiBook[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  }>(`/books${qs ? `?${qs}` : ''}`);

  return {
    items: res.items.map(mapBook),
    total: res.total,
    page: res.page,
    pageSize: res.page_size,
    totalPages: res.total_pages,
  };
}

export async function getBookBySlug(slug: string): Promise<Book | null> {
  try {
    const res = await apiRequest<ApiBook>(`/books/${encodeURIComponent(slug)}`);
    return mapBook(res);
  } catch {
    return null;
  }
}

export async function getRelatedBooks(bookId: string): Promise<Book[]> {
  const res = await apiRequest<ApiBook[]>(`/books/${encodeURIComponent(bookId)}/related`);
  return res.map(mapBook);
}

export async function listCategories(): Promise<BookCategory[]> {
  const res = await apiRequest<ApiCategory[]>('/categories');
  return res.map(mapCategory);
}

export async function listBestsellers(): Promise<Book[]> {
  const res = await apiRequest<{ items: ApiBook[] }>('/books?bestsellers=true&page_size=4');
  return res.items.map(mapBook);
}

export function getAvailableLanguages(): string[] {
  return ['English', 'Hindi'];
}

export async function submitBookReview(
  bookId: string,
  payload: { rating: number; title?: string; comment: string },
) {
  return apiRequest(`/books/${encodeURIComponent(bookId)}/reviews`, {
    method: 'POST',
    auth: true,
    body: JSON.stringify(payload),
  });
}
