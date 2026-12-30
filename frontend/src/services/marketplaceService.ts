import { apiRequest, resolveMediaUrl } from '@/services/apiClient';
import type { UserProfile } from '@/context/AuthContext';

export interface UpiSettings {
  upi_id: string;
  receiver_name: string;
  mobile_upi_number: string;
  qr_image_url: string;
  instructions: string;
  active_methods: string[];
}

export interface OrderItem {
  id: string;
  book_id: string;
  book_slug?: string | null;
  book_title_snapshot: string;
  unit_price_snapshot: string;
  final_price_snapshot: string;
  cover_image_url?: string | null;
}

export interface PaymentSubmission {
  id: string;
  order_id: string;
  order_number?: string | null;
  user_id: string;
  customer_name?: string | null;
  customer_email?: string | null;
  book_title?: string | null;
  utr_reference: string;
  amount_submitted: string;
  payer_upi_id?: string | null;
  has_screenshot: boolean;
  screenshot_signed_url?: string | null;
  status: string;
  attempt_number: number;
  admin_note?: string | null;
  rejection_reason?: string | null;
  verified_at?: string | null;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  user_id: string;
  customer_name?: string | null;
  customer_email?: string | null;
  status: string;
  subtotal_amount: string;
  discount_amount: string;
  total_amount: string;
  currency: string;
  locked_utr?: string | null;
  expires_at?: string | null;
  paid_at?: string | null;
  admin_notes?: string | null;
  created_at: string;
  items: OrderItem[];
  payments: PaymentSubmission[];
}

export interface LibraryItem {
  entitlement_id: string;
  book_id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  author_name: string;
  category_name: string;
  cover_image_url?: string | null;
  accent_color: string;
  page_count?: number | null;
  granted_at: string;
  current_page: number;
  total_pages: number;
  percent_complete: string;
  reading_status: string;
  last_read_at?: string | null;
}

export interface DashboardOverview {
  total_purchased: number;
  currently_reading: number;
  completed: number;
  average_progress_percent: string;
  continue_reading?: LibraryItem | null;
  recently_opened: LibraryItem[];
  recent_purchases: LibraryItem[];
  wishlist_count: number;
  pending_payments_count: number;
  downloads_count: number;
}

export interface WishlistItem {
  id: string;
  book_id: string;
  slug: string;
  title: string;
  author_name: string;
  category_name: string;
  price_inr: string;
  discount_price_inr?: string | null;
  cover_image_url?: string | null;
  created_at: string;
}

export interface BookmarkRecord {
  id: string;
  book_id: string;
  book_title?: string | null;
  page_number: number;
  label: string;
  note?: string | null;
  created_at: string;
}

export interface SignedAccess {
  book_id: string;
  url: string;
  expires_in_seconds: number;
  filename?: string | null;
}

export interface AdminAnalytics {
  total_books: number;
  published_books: number;
  total_customers: number;
  total_orders: number;
  pending_payments: number;
  approved_payments: number;
  rejected_payments: number;
  approved_revenue_inr: string;
  recent_orders: {
    id: string;
    order_number: string;
    customer_name: string;
    customer_email: string;
    book_title: string;
    total_amount: string;
    status: string;
    created_at: string;
  }[];
  popular_books: {
    book_id: string;
    title: string;
    slug: string;
    paid_orders_count: number;
    revenue_inr: string;
  }[];
}

export const marketplaceApi = {
  // Settings
  getPublicUpiSettings: () => apiRequest<UpiSettings>('/settings/upi'),

  // Profile & Dashboard
  updateProfile: (payload: { full_name?: string; phone?: string }) =>
    apiRequest<UserProfile>('/users/me', {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    }),
  getDashboard: () => apiRequest<DashboardOverview>('/users/me/dashboard', { auth: true }),

  // Orders & UPI Payments
  createOrder: (bookId: string, couponCode?: string) =>
    apiRequest<OrderRecord>('/orders', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ book_id: bookId, coupon_code: couponCode || undefined }),
    }),
  listMyOrders: () => apiRequest<OrderRecord[]>('/orders', { auth: true }),
  getOrder: (orderId: string) => apiRequest<OrderRecord>(`/orders/${orderId}`, { auth: true }),
  cancelOrder: (orderId: string) =>
    apiRequest<OrderRecord>(`/orders/${orderId}/cancel`, { method: 'POST', auth: true }),

  submitPayment: (formData: FormData) =>
    apiRequest<PaymentSubmission>('/payments/submit', {
      method: 'POST',
      auth: true,
      body: formData,
    }),
  listMyPayments: () => apiRequest<PaymentSubmission[]>('/payments', { auth: true }),

  // Library, Reader & Downloads
  listLibrary: () => apiRequest<LibraryItem[]>('/library', { auth: true }),
  getLibraryBook: (bookId: string) => apiRequest<LibraryItem>(`/library/${bookId}`, { auth: true }),
  requestReaderAccess: async (bookId: string): Promise<SignedAccess> => {
    const res = await apiRequest<SignedAccess>(`/library/${bookId}/reader-access`, {
      method: 'POST',
      auth: true,
    });
    return { ...res, url: resolveMediaUrl(res.url) || res.url };
  },
  requestDownloadAccess: async (bookId: string): Promise<SignedAccess> => {
    const res = await apiRequest<SignedAccess>(`/library/${bookId}/download-access`, {
      method: 'POST',
      auth: true,
    });
    return { ...res, url: resolveMediaUrl(res.url) || res.url };
  },
  listDownloadHistory: () =>
    apiRequest<{ id: string; book_id: string; book_title: string; downloaded_at: string }[]>(
      '/library/downloads/history',
      { auth: true },
    ),

  // Reading Progress & Bookmarks
  saveReadingProgress: (bookId: string, currentPage: number, totalPages: number) =>
    apiRequest(`/reading-progress/${bookId}`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify({ current_page: currentPage, total_pages: totalPages }),
    }),
  listBookmarks: (bookId?: string) =>
    apiRequest<BookmarkRecord[]>(`/bookmarks${bookId ? `?book_id=${bookId}` : ''}`, {
      auth: true,
    }),
  saveBookmark: (bookId: string, pageNumber: number, label: string, note?: string) =>
    apiRequest<BookmarkRecord>(`/bookmarks/${bookId}`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ page_number: pageNumber, label, note }),
    }),
  deleteBookmark: (bookmarkId: string) =>
    apiRequest<void>(`/bookmarks/${bookmarkId}`, { method: 'DELETE', auth: true }),

  // Wishlist
  listWishlist: () => apiRequest<WishlistItem[]>('/wishlist', { auth: true }),
  addToWishlist: (bookId: string) =>
    apiRequest<WishlistItem>(`/wishlist/${bookId}`, { method: 'POST', auth: true }),
  removeFromWishlist: (bookId: string) =>
    apiRequest<void>(`/wishlist/${bookId}`, { method: 'DELETE', auth: true }),

  // Admin
  adminAnalytics: () => apiRequest<AdminAnalytics>('/admin/analytics', { auth: true }),
  adminListBooks: () => apiRequest<any[]>('/admin/books', { auth: true }),
  adminCreateBook: (payload: any) =>
    apiRequest<any>('/admin/books', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  adminUpdateBook: (bookId: string, payload: any) =>
    apiRequest<any>(`/admin/books/${bookId}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(payload),
    }),
  adminUploadBookFile: (bookId: string, kind: 'upload-cover' | 'upload-pdf' | 'upload-preview-pdf', file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiRequest<any>(`/admin/books/${bookId}/${kind}`, {
      method: 'POST',
      auth: true,
      body: fd,
    });
  },
  adminReplaceConcepts: (bookId: string, concepts: any[]) =>
    apiRequest<any>(`/admin/books/${bookId}/concepts`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(concepts),
    }),
  adminReplaceChapters: (bookId: string, chapters: any[]) =>
    apiRequest<any>(`/admin/books/${bookId}/chapters`, {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(chapters),
    }),
  adminListCategories: () => apiRequest<any[]>('/admin/categories', { auth: true }),
  adminCreateCategory: (payload: any) =>
    apiRequest<any>('/admin/categories', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  adminListAuthors: () => apiRequest<any[]>('/admin/authors', { auth: true }),
  adminCreateAuthor: (payload: any) =>
    apiRequest<any>('/admin/authors', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  adminListPayments: (statusFilter = 'all') =>
    apiRequest<PaymentSubmission[]>(`/admin/payments?status_filter=${statusFilter}`, { auth: true }),
  adminApprovePayment: (paymentId: string, adminNote?: string) =>
    apiRequest<PaymentSubmission>(`/admin/payments/${paymentId}/approve`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ admin_note: adminNote || undefined }),
    }),
  adminRejectPayment: (paymentId: string, rejectionReason: string, adminNote?: string) =>
    apiRequest<PaymentSubmission>(`/admin/payments/${paymentId}/reject`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ rejection_reason: rejectionReason, admin_note: adminNote || undefined }),
    }),
  adminListOrders: (statusFilter = 'all') =>
    apiRequest<OrderRecord[]>(`/admin/orders?status_filter=${statusFilter}`, { auth: true }),
  adminReopenOrder: (orderId: string) =>
    apiRequest<OrderRecord>(`/admin/orders/${orderId}/reopen`, { method: 'POST', auth: true }),
  adminRefundOrder: (orderId: string, status: 'REFUND_INITIATED' | 'REFUNDED', note: string) =>
    apiRequest<OrderRecord>(`/admin/orders/${orderId}/refund`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ status, note, revoke_library_access: true }),
    }),
  adminListCustomers: () => apiRequest<any[]>('/admin/customers', { auth: true }),
  adminToggleCustomer: (userId: string, isActive: boolean) =>
    apiRequest<any>(`/admin/customers/${userId}/status`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ is_active: isActive }),
    }),
  adminListCoupons: () => apiRequest<any[]>('/admin/coupons', { auth: true }),
  adminCreateCoupon: (payload: any) =>
    apiRequest<any>('/admin/coupons', { method: 'POST', auth: true, body: JSON.stringify(payload) }),
  adminDeleteCoupon: (couponId: string) =>
    apiRequest<void>(`/admin/coupons/${couponId}`, { method: 'DELETE', auth: true }),
  adminGetUpiSettings: () => apiRequest<UpiSettings>('/admin/settings/upi', { auth: true }),
  adminUpdateUpiSettings: (payload: UpiSettings) =>
    apiRequest<UpiSettings>('/admin/settings/upi', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),
  adminUploadUpiQr: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiRequest<UpiSettings>('/admin/settings/upi/upload-qr', {
      method: 'POST',
      auth: true,
      body: fd,
    });
  },
  adminListAuditLogs: () => apiRequest<any[]>('/admin/audit-logs', { auth: true }),
  adminListReviews: () => apiRequest<any[]>('/admin/reviews', { auth: true }),
  adminToggleReview: (reviewId: string, isVisible: boolean) =>
    apiRequest<any>(`/admin/reviews/${reviewId}?is_visible=${isVisible}`, {
      method: 'PATCH',
      auth: true,
    }),
  adminGetSiteSettings: () =>
    apiRequest<{
      brand_name: string;
      tagline: string;
      support_email: string;
      support_hours: string;
    }>('/admin/settings/site', { auth: true }),
  adminUpdateSiteSettings: (payload: {
    brand_name: string;
    tagline: string;
    support_email: string;
    support_hours: string;
  }) =>
    apiRequest<{
      brand_name: string;
      tagline: string;
      support_email: string;
      support_hours: string;
    }>('/admin/settings/site', {
      method: 'PUT',
      auth: true,
      body: JSON.stringify(payload),
    }),
  adminListAdmins: () => apiRequest<any[]>('/admin/admins', { auth: true }),
  adminPromoteUser: (email: string) =>
    apiRequest<any>('/admin/admins/promote', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ email }),
    }),
};
