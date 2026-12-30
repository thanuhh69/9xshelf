export interface BookCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  bookCount: number;
}

export interface BookConcept {
  id: string;
  order: number;
  title: string;
  summary: string;
  chapterLabel: string;
}

export interface BookChapter {
  id: string;
  number: number;
  title: string;
  summary: string;
  startPage?: number;
}

export interface BookPreviewPage {
  pageNumber: number;
  chapterTitle: string;
  heading: string;
  paragraphs: string[];
  codeSnippet?: {
    language: string;
    caption: string;
    code: string;
  };
  takeaway?: string;
}

export interface BookReview {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
  verifiedPurchase: boolean;
}

export interface Book {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  authorName: string;
  category: BookCategory;
  description: string;
  shortSummary: string;
  priceInr: number;
  discountPriceInr?: number | null;
  language: string;
  pageCount?: number | null;
  isbn?: string | null;
  editionLabel?: string;
  coverImageUrl?: string | null;
  previewPdfUrl?: string | null;
  accentColor: string;
  isFeatured: boolean;
  isPublished: boolean;
  isPurchasable: boolean;
  salesCount: number;
  publishedAt: string;
  concepts: BookConcept[];
  chapters: BookChapter[];
  previewPages: BookPreviewPage[];
  reviews: BookReview[];
  /** Marks development-only sample fixtures removed in Phase 4 */
  isDevSample?: boolean;
}

export type BookSortOption = 'newest' | 'price_asc' | 'price_desc' | 'popular';

export interface BookQueryFilters {
  q?: string;
  category?: string;
  language?: string;
  maxPrice?: number;
  sort?: BookSortOption;
  page?: number;
  pageSize?: number;
}
