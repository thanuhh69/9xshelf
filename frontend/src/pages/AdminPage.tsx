import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  FolderTree,
  Image as ImageIcon,
  ListOrdered,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Tag,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { marketplaceApi, type PaymentSubmission, type UpiSettings } from '@/services/marketplaceService';
import { API_BASE_URL, resolveMediaUrl } from '@/services/apiClient';
import { useAuth } from '@/context/AuthContext';
import { AdminLoginGate } from '@/components/auth/AdminLoginGate';
import { AdminBookEditor, slugifyText } from '@/components/admin/AdminBookEditor';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/context/ToastContext';
import { cn, formatINR } from '@/lib/utils';

type AdminTab =
  | 'overview'
  | 'payments'
  | 'books'
  | 'orders'
  | 'taxonomy'
  | 'customers'
  | 'reviews'
  | 'coupons'
  | 'upi'
  | 'audit';

const ADMIN_NAV_GROUPS: {
  group: string;
  items: { id: AdminTab; label: string; icon: any }[];
}[] = [
  {
    group: 'Overview',
    items: [{ id: 'overview', label: 'Dashboard', icon: BarChart3 }],
  },
  {
    group: 'Catalog & Content',
    items: [
      { id: 'books', label: 'Books & Uploads', icon: BookOpen },
      { id: 'taxonomy', label: 'Categories & Authors', icon: FolderTree },
    ],
  },
  {
    group: 'Sales & Direct UPI',
    items: [
      { id: 'payments', label: 'UPI Payments', icon: CreditCard },
      { id: 'orders', label: 'Orders', icon: Package },
      { id: 'upi', label: 'UPI & Scanner Setup', icon: Settings },
    ],
  },
  {
    group: 'Users & Operations',
    items: [
      { id: 'customers', label: 'Customers & Admins', icon: Users },
      { id: 'reviews', label: 'Reviews', icon: MessageSquare },
      { id: 'coupons', label: 'Coupons', icon: Tag },
      { id: 'audit', label: 'Audit Logs', icon: FileText },
    ],
  },
];

const ADMIN_TABS = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

const CARD_TINTS = ['bg-[#FFEFE5]', 'bg-[#EEF4FF]', 'bg-[#E8F7F0]', 'bg-[#F1EDFF]'];

/** Reusable flat admin search input with clear button & match counter. */
function AdminSearchBar({
  value,
  onChange,
  placeholder,
  count,
  total,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  count: number;
  total: number;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3457C9]" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-10 pr-24"
      />
      <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        <span className="rounded-md bg-[#EEF4FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#3457C9]">
          {count}/{total}
        </span>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="rounded p-0.5 text-[#5B6578] hover:text-[#1F2A44]"
            aria-label="Clear search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Light Warm Ivory & Pure White Admin Panel (/admin):
 * Tables, forms, and approval buttons stay strictly flat, crisp, and fast.
 */
export function AdminPage() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="page-shell py-12 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full rounded-3xl" />
      </div>
    );
  }
  if (!user || !user.is_admin) {
    return <AdminLoginGate />;
  }
  return <AdminOperationsConsole />;
}

function AdminOperationsConsole() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Payment approval/rejection modals
  const [confirmApprove, setConfirmApprove] = useState<PaymentSubmission | null>(null);
  const [approveNote, setApproveNote] = useState('');
  const [confirmReject, setConfirmReject] = useState<PaymentSubmission | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [confirmRefund, setConfirmRefund] = useState<{ id: string; order_number: string } | null>(null);
  const [refundNote, setRefundNote] = useState('External UPI refund recorded by admin');
  const [actionBusy, setActionBusy] = useState(false);

  // Book editor state: null = closed, 'new' = creating new book, object = editing existing book
  const [editorBook, setEditorBook] = useState<'new' | any | null>(null);

  // Per-tab instant search & filter states
  const [bookSearch, setBookSearch] = useState('');
  const [bookFilter, setBookFilter] = useState<
    'all' | 'published' | 'draft' | 'featured' | 'missing_pdf' | 'archived'
  >('all');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [taxonomySearch, setTaxonomySearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState<'all' | 'admins' | 'active' | 'suspended'>('all');
  const [auditSearch, setAuditSearch] = useState('');

  // Taxonomy / Coupon / Admin forms
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [authorSlug, setAuthorSlug] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponVal, setCouponVal] = useState('10');
  const [promoteEmail, setPromoteEmail] = useState('');
  const [upiForm, setUpiForm] = useState<UpiSettings | null>(null);
  const [siteForm, setSiteForm] = useState<{
    brand_name: string;
    tagline: string;
    support_email: string;
    support_hours: string;
  } | null>(null);
  const [reviewSearch, setReviewSearch] = useState('');

  useEffect(() => {
    document.title = 'Admin Panel — 9X Shelf by Quantum9X';
  }, []);

  const analyticsQ = useQuery({
    queryKey: ['admin', 'analytics'],
    queryFn: marketplaceApi.adminAnalytics,
  });
  const paymentsQ = useQuery({
    queryKey: ['admin', 'payments'],
    queryFn: () => marketplaceApi.adminListPayments('all'),
    enabled: tab === 'payments' || tab === 'overview',
  });
  const booksQ = useQuery({
    queryKey: ['admin', 'books'],
    queryFn: marketplaceApi.adminListBooks,
    enabled: tab === 'books' || tab === 'overview',
  });
  const ordersQ = useQuery({
    queryKey: ['admin', 'orders'],
    queryFn: () => marketplaceApi.adminListOrders('all'),
    enabled: tab === 'orders',
  });
  const categoriesQ = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: marketplaceApi.adminListCategories,
    enabled: tab === 'taxonomy' || tab === 'books',
  });
  const authorsQ = useQuery({
    queryKey: ['admin', 'authors'],
    queryFn: marketplaceApi.adminListAuthors,
    enabled: tab === 'taxonomy' || tab === 'books',
  });
  const customersQ = useQuery({
    queryKey: ['admin', 'customers'],
    queryFn: marketplaceApi.adminListCustomers,
    enabled: tab === 'customers',
  });
  const couponsQ = useQuery({
    queryKey: ['admin', 'coupons'],
    queryFn: marketplaceApi.adminListCoupons,
    enabled: tab === 'coupons',
  });
  const upiQ = useQuery({
    queryKey: ['admin', 'upi'],
    queryFn: marketplaceApi.adminGetUpiSettings,
    enabled: tab === 'upi',
  });
  const siteQ = useQuery({
    queryKey: ['admin', 'site'],
    queryFn: marketplaceApi.adminGetSiteSettings,
    enabled: tab === 'upi',
  });
  const reviewsQ = useQuery({
    queryKey: ['admin', 'reviews'],
    queryFn: marketplaceApi.adminListReviews,
    enabled: tab === 'reviews',
  });
  const auditQ = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: marketplaceApi.adminListAuditLogs,
    enabled: tab === 'audit',
  });

  useEffect(() => {
    if (upiQ.data && !upiForm) setUpiForm(upiQ.data);
  }, [upiQ.data, upiForm]);

  useEffect(() => {
    if (siteQ.data && !siteForm) setSiteForm(siteQ.data);
  }, [siteQ.data, siteForm]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin'] });
    queryClient.invalidateQueries({ queryKey: ['books'] });
  };

  // Filtered datasets
  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return (booksQ.data ?? []).filter((b: any) => {
      if (bookFilter === 'published' && !b.is_published) return false;
      if (bookFilter === 'draft' && b.is_published) return false;
      if (bookFilter === 'featured' && !b.is_featured) return false;
      if (bookFilter === 'missing_pdf' && b.has_original_pdf) return false;
      if (bookFilter === 'archived' && !b.is_archived) return false;
      if (!q) return true;
      const hay = [
        b.title,
        b.subtitle,
        b.slug,
        b.author_name,
        b.category?.name,
        b.isbn,
        b.language,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [booksQ.data, bookSearch, bookFilter]);

  const filteredPayments = useMemo(() => {
    const q = paymentSearch.trim().toLowerCase();
    return (paymentsQ.data ?? []).filter((p) => {
      if (paymentFilter !== 'all' && p.status !== paymentFilter) return false;
      if (!q) return true;
      const hay = [
        p.order_number,
        p.utr_reference,
        p.customer_name,
        p.customer_email,
        p.book_title,
        p.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [paymentsQ.data, paymentSearch, paymentFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return (ordersQ.data ?? []).filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      const hay = [
        o.order_number,
        o.customer_email,
        o.customer_name,
        o.locked_utr,
        o.items[0]?.book_title_snapshot,
        o.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [ordersQ.data, orderSearch, orderFilter]);

  const filteredCategories = useMemo(() => {
    const q = taxonomySearch.trim().toLowerCase();
    return (categoriesQ.data ?? []).filter(
      (c: any) => !q || `${c.name} ${c.slug}`.toLowerCase().includes(q),
    );
  }, [categoriesQ.data, taxonomySearch]);

  const filteredAuthors = useMemo(() => {
    const q = taxonomySearch.trim().toLowerCase();
    return (authorsQ.data ?? []).filter(
      (au: any) => !q || `${au.name} ${au.slug}`.toLowerCase().includes(q),
    );
  }, [authorsQ.data, taxonomySearch]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return (customersQ.data ?? []).filter((u: any) => {
      if (customerFilter === 'admins' && !u.roles.includes('admin')) return false;
      if (customerFilter === 'active' && !u.is_active) return false;
      if (customerFilter === 'suspended' && u.is_active) return false;
      if (!q) return true;
      return `${u.full_name} ${u.email} ${u.roles.join(' ')}`.toLowerCase().includes(q);
    });
  }, [customersQ.data, customerSearch, customerFilter]);

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return (reviewsQ.data ?? []).filter((r: any) => {
      if (!q) return true;
      return `${r.reviewer_name} ${r.title || ''} ${r.comment}`.toLowerCase().includes(q);
    });
  }, [reviewsQ.data, reviewSearch]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return (auditQ.data ?? []).filter((log: any) => {
      if (!q) return true;
      return `${log.actor_email || ''} ${log.action} ${log.entity_type} ${log.entity_id || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [auditQ.data, auditSearch]);

  const handleApprovePayment = async () => {
    if (!confirmApprove) return;
    setActionBusy(true);
    try {
      await marketplaceApi.adminApprovePayment(confirmApprove.id, approveNote);
      toast({
        title: `Approved payment for ${confirmApprove.order_number}`,
        description: 'Library entitlement granted in one atomic transaction.',
        variant: 'success',
      });
      setConfirmApprove(null);
      setApproveNote('');
      refreshAll();
    } catch (err: any) {
      toast({ title: 'Approval failed', description: err?.message, variant: 'error' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectPayment = async () => {
    if (!confirmReject || rejectReason.trim().length < 4) {
      toast({ title: 'Enter a clear rejection reason (min 4 chars)', variant: 'error' });
      return;
    }
    setActionBusy(true);
    try {
      await marketplaceApi.adminRejectPayment(confirmReject.id, rejectReason.trim());
      toast({ title: `Rejected payment for ${confirmReject.order_number}` });
      setConfirmReject(null);
      setRejectReason('');
      refreshAll();
    } catch (err: any) {
      toast({ title: 'Rejection failed', description: err?.message, variant: 'error' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleUploadFile = async (
    bookId: string,
    kind: 'upload-cover' | 'upload-pdf' | 'upload-preview-pdf',
    file?: File,
  ) => {
    if (!file) return;
    try {
      await marketplaceApi.adminUploadBookFile(bookId, kind, file);
      toast({ title: `Uploaded ${kind.replace('upload-', '')} successfully`, variant: 'success' });
      refreshAll();
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err?.message, variant: 'error' });
    }
  };

  const handleExportCsv = async () => {
    try {
      const { getFirebaseAuth } = await import('@/lib/firebase');
      const token = await getFirebaseAuth()?.currentUser?.getIdToken();
      const res = await fetch(`${API_BASE_URL}/admin/reports/orders.csv`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Could not export CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '9xshelf-orders-report.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast({ title: 'CSV export failed', description: err?.message, variant: 'error' });
    }
  };

  const a = analyticsQ.data;

  return (
    <div className="page-shell py-8 pb-24 md:pb-20">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E8EF] pb-6">
        <div className="flex items-center gap-4">
          <BrandLogo variant="mark" />
          <div>
            <Badge variant="gold">
              <Shield className="h-3 w-3" />
              Admin Control Center
            </Badge>
            <h1 className="mt-1 font-serif text-2xl font-bold text-[#1F2A44] sm:text-3xl">
              9X Shelf Operations
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setTab('books');
              setEditorBook('new');
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Book
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={refreshAll}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5 text-[#3457C9]" />
            Export Orders CSV
          </Button>
        </div>
      </div>

      {/* Mobile/Tablet Horizontal Navigation Pills */}
      <div className="no-scrollbar -mx-3.5 mt-5 flex gap-2 overflow-x-auto px-3.5 pb-2 sm:mx-0 sm:px-0 lg:hidden">
        {ADMIN_TABS.map((t) => {
          const Icon = t.icon;
          const pendingBadge =
            t.id === 'payments' && a && a.pending_payments > 0 ? a.pending_payments : null;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors',
                tab === t.id
                  ? 'bg-[#F2B84B] text-[#1F2A44] shadow-sm'
                  : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:border-[#3457C9]/45 hover:text-[#1F2A44]',
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {pendingBadge !== null && (
                <span className="rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingBadge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Professional Two-Column Desktop Workspace (Sticky Left Sidebar + Main Panel) */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[248px_1fr]">
        <aside className="hidden lg:block">
          <nav
            aria-label="Admin navigation"
            className="surface-card sticky top-24 space-y-5 rounded-3xl p-4"
          >
            {ADMIN_NAV_GROUPS.map((section) => (
              <div key={section.group}>
                <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#5B6578]">
                  {section.group}
                </p>
                <div className="mt-1.5 space-y-1">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    const badgeCount =
                      item.id === 'payments' && a && a.pending_payments > 0
                        ? a.pending_payments
                        : item.id === 'books' && a
                          ? a.total_books
                          : null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors',
                          active
                            ? 'bg-[#FEF5E3] text-[#1F2A44] ring-1 ring-[#F2B84B]'
                            : 'text-[#5B6578] hover:bg-[#EEF4FF]/70 hover:text-[#1F2A44]',
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon
                            className={cn('h-4 w-4', active ? 'text-[#1F2A44]' : 'text-[#3457C9]')}
                          />
                          {item.label}
                        </span>
                        {badgeCount !== null && (
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[10px] font-bold',
                              item.id === 'payments'
                                ? 'bg-[#DC2626] text-white'
                                : 'bg-[#EEF4FF] text-[#3457C9]',
                            )}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
        {/* 1. ANALYTICS OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {analyticsQ.isLoading || !a ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Skeleton className="h-28 rounded-2xl" />
                <Skeleton className="h-28 rounded-2xl" />
                <Skeleton className="h-28 rounded-2xl" />
                <Skeleton className="h-28 rounded-2xl" />
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      label: 'Approved Revenue',
                      value: formatINR(Number(a.approved_revenue_inr)),
                      sub: 'Excludes refunds & pending',
                      onClick: () => setTab('orders'),
                    },
                    {
                      label: 'Pending UPI Approvals',
                      value: a.pending_payments,
                      sub: `${a.approved_payments} approved · ${a.rejected_payments} rejected`,
                      onClick: () => {
                        setPaymentFilter('PENDING_VERIFICATION');
                        setTab('payments');
                      },
                    },
                    {
                      label: 'Published Books',
                      value: `${a.published_books} / ${a.total_books}`,
                      sub: 'Manage books, covers & index',
                      onClick: () => setTab('books'),
                    },
                    {
                      label: 'Registered Users',
                      value: a.total_customers,
                      sub: `${a.total_orders} total orders`,
                      onClick: () => setTab('customers'),
                    },
                  ].map((card, idx) => (
                    <button
                      key={card.label}
                      type="button"
                      onClick={card.onClick}
                      className={`rounded-2xl border border-[#E6E8EF] p-5 text-left shadow-sm transition-transform hover:-translate-y-0.5 ${CARD_TINTS[idx % CARD_TINTS.length]}`}
                    >
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5B6578]">
                        {card.label}
                      </p>
                      <p className="mt-2 font-serif text-3xl font-bold text-[#1F2A44]">
                        {card.value}
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#3457C9]">{card.sub}</p>
                    </button>
                  ))}
                </div>

                {/* Quick Admin Actions */}
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setTab('books');
                      setEditorBook('new');
                    }}
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#3457C9]" />
                    Add Book + Cover &amp; Index
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setTab('upi')}
                  >
                    <Settings className="h-3.5 w-3.5 text-[#3457C9]" />
                    Upload UPI QR Scanner &amp; UPI ID
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setPaymentFilter('PENDING_VERIFICATION');
                      setTab('payments');
                    }}
                  >
                    <CreditCard className="h-3.5 w-3.5 text-[#3457C9]" />
                    Verify Pending UPI Payments
                  </Button>
                </div>

                {/* Flat Recent Orders Table */}
                <div className="surface-card rounded-2xl p-5">
                  <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Recent Orders</h2>
                  {a.recent_orders.length === 0 ? (
                    <p className="mt-3 text-sm text-[#5B6578]">No real orders recorded yet.</p>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="border-b border-[#E6E8EF] bg-[#EEF4FF]/60 text-[#5B6578]">
                          <tr>
                            <th className="px-3 py-2.5">Order</th>
                            <th className="px-3 py-2.5">Customer</th>
                            <th className="px-3 py-2.5">Book</th>
                            <th className="px-3 py-2.5">Amount</th>
                            <th className="px-3 py-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E6E8EF]">
                          {a.recent_orders.map((o) => (
                            <tr key={o.id}>
                              <td className="px-3 py-2.5 font-mono font-semibold text-[#3457C9]">
                                {o.order_number}
                              </td>
                              <td className="px-3 py-2.5 text-[#1F2A44]">{o.customer_email}</td>
                              <td className="px-3 py-2.5 text-[#5B6578]">{o.book_title}</td>
                              <td className="px-3 py-2.5 font-semibold text-[#1F2A44]">
                                {formatINR(Number(o.total_amount))}
                              </td>
                              <td className="px-3 py-2.5">
                                <Badge variant={o.status === 'PAID' ? 'mint' : 'navy'}>
                                  {o.status}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* 2. MANUAL UPI PAYMENT VERIFICATION */}
        {tab === 'payments' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#DCE5FA] bg-[#EEF4FF] p-4 text-xs text-[#5B6578]">
              <strong className="text-[#1F2A44]">Verification Checklist:</strong> Always match both
              the UTR reference AND exact INR amount against your actual bank/UPI statement before
              approving. Approval commits the order, payment, and library entitlement atomically.
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <AdminSearchBar
                value={paymentSearch}
                onChange={setPaymentSearch}
                placeholder="Search by Order #, UTR reference, customer email/name, or book..."
                count={filteredPayments.length}
                total={(paymentsQ.data ?? []).length}
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: 'All' },
                  { id: 'PENDING_VERIFICATION' as const, label: 'Pending' },
                  { id: 'APPROVED' as const, label: 'Approved' },
                  { id: 'REJECTED' as const, label: 'Rejected' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPaymentFilter(f.id)}
                    className={cn(
                      'rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                      paymentFilter === f.id
                        ? 'bg-[#1F2A44] text-white'
                        : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:text-[#1F2A44]',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E6E8EF] bg-white shadow-sm">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E6E8EF] bg-[#EEF4FF]/70 text-[#5B6578]">
                  <tr>
                    <th className="px-4 py-3">Order &amp; Date</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Book &amp; Amount</th>
                    <th className="px-4 py-3">UTR &amp; Proof</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EF]">
                  {filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-[#3457C9]">
                          {p.order_number}
                        </div>
                        <div className="text-[11px] text-[#5B6578]">
                          {new Date(p.created_at).toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1F2A44]">{p.customer_name}</div>
                        <div className="text-xs text-[#5B6578]">{p.customer_email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[#1F2A44]">{p.book_title}</div>
                        <div className="font-bold text-[#1F2A44]">
                          {formatINR(Number(p.amount_submitted))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <code className="rounded-md border border-[#E6E8EF] bg-[#FFFDF8] px-2 py-0.5 text-xs font-bold text-[#1F2A44]">
                          {p.utr_reference}
                        </code>
                        {p.screenshot_signed_url && (
                          <a
                            href={resolveMediaUrl(p.screenshot_signed_url) || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 block text-xs font-semibold text-[#3457C9] underline"
                          >
                            View Private Screenshot
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            p.status === 'APPROVED'
                              ? 'mint'
                              : p.status === 'REJECTED'
                                ? 'dev'
                                : 'navy'
                          }
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {p.status === 'PENDING_VERIFICATION' ? (
                          <div className="inline-flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setConfirmApprove(p)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={() => setConfirmReject(p)}
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#5B6578]">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredPayments.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#5B6578]">
                        No matching payment submissions.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. BOOKS MANAGEMENT (WITH COVER, INDEX, CONCEPTS & INSTANT SEARCH) */}
        {tab === 'books' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
                  Catalog Books, Covers &amp; Index
                </h2>
                <p className="text-xs text-[#5B6578]">
                  Search books instantly, upload cover pages and PDFs, and manage chapters (Book
                  Index) &amp; Concept Preview cards.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setEditorBook(editorBook === 'new' ? null : 'new')}
              >
                <Plus className="h-4 w-4" />
                {editorBook === 'new' ? 'Close Form' : 'Add New Book'}
              </Button>
            </div>

            {/* Search & Quick Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <AdminSearchBar
                value={bookSearch}
                onChange={setBookSearch}
                placeholder="Search books by title, slug, category, author, or ISBN..."
                count={filteredBooks.length}
                total={(booksQ.data ?? []).length}
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: 'All' },
                  { id: 'published' as const, label: 'Published' },
                  { id: 'draft' as const, label: 'Drafts' },
                  { id: 'featured' as const, label: 'Featured' },
                  { id: 'missing_pdf' as const, label: 'Missing PDF' },
                  { id: 'archived' as const, label: 'Archived' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setBookFilter(f.id)}
                    className={cn(
                      'rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                      bookFilter === f.id
                        ? 'bg-[#1F2A44] text-white'
                        : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:text-[#1F2A44]',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Rich Book Editor (Create or Edit Details / Cover / Index / Concepts / Samples) */}
            {editorBook !== null && (
              <AdminBookEditor
                key={editorBook === 'new' ? 'new' : editorBook.id}
                book={editorBook === 'new' ? null : editorBook}
                categories={categoriesQ.data ?? []}
                authors={authorsQ.data ?? []}
                onClose={() => setEditorBook(null)}
                onSaved={refreshAll}
                onBookUpdated={(updated) => setEditorBook(updated)}
              />
            )}

            {/* Books List */}
            <div className="space-y-3">
              {filteredBooks.length === 0 ? (
                <div className="surface-card rounded-2xl p-8 text-center">
                  <p className="text-sm font-semibold text-[#1F2A44]">
                    {(booksQ.data ?? []).length === 0
                      ? 'No books in your catalog yet.'
                      : 'No books match your search or filter.'}
                  </p>
                  <p className="mt-1 text-xs text-[#5B6578]">
                    Click <strong>Add New Book</strong> above to create your book, upload its cover
                    page, and add its Book Index.
                  </p>
                </div>
              ) : (
                filteredBooks.map((b: any) => {
                  const thumbUrl = b.cover_image_url
                    ? resolveMediaUrl(b.cover_image_url) || b.cover_image_url
                    : null;
                  return (
                    <div key={b.id} className="surface-card rounded-2xl p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        {/* Cover Page Thumbnail */}
                        <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E6E8EF] bg-[#FFFDF8]">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={b.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="px-1.5 text-center text-[10px] text-[#5B6578]">
                              <ImageIcon className="mx-auto mb-1 h-4 w-4 text-[#9AA4B2]" />
                              No Cover
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant={b.is_published ? 'mint' : 'muted'}>
                                  {b.is_published ? 'Published' : 'Draft'}
                                </Badge>
                                {b.is_featured && <Badge variant="gold">Featured</Badge>}
                                {b.is_archived && <Badge variant="dev">Archived</Badge>}
                                <Badge variant={b.has_original_pdf ? 'navy' : 'dev'}>
                                  {b.has_original_pdf ? 'Private PDF Ready' : 'Missing Full PDF'}
                                </Badge>
                                <Badge variant={b.chapters?.length ? 'mint' : 'muted'}>
                                  <ListOrdered className="mr-1 h-3 w-3" />
                                  Index: {b.chapters?.length ?? 0} ch
                                </Badge>
                                {b.is_purchasable && <Badge variant="gold">Ready to Sell</Badge>}
                              </div>
                              <h3 className="mt-2 font-serif text-xl font-bold text-[#1F2A44]">
                                {b.title}
                              </h3>
                              <p className="text-xs text-[#5B6578]">
                                /{b.slug} · {b.category?.name || 'Uncategorized'} ·{' '}
                                <strong className="text-[#1F2A44]">
                                  {formatINR(Number(b.effective_price_inr ?? b.price_inr))}
                                </strong>{' '}
                                · {b.concepts?.length ?? 0} concepts · {b.sales_count} paid sales
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => setEditorBook(b)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit Book / Cover / Index
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={async () => {
                                  try {
                                    await marketplaceApi.adminUpdateBook(b.id, {
                                      is_published: !b.is_published,
                                    });
                                    toast({
                                      title: b.is_published ? 'Book unpublished' : 'Book published',
                                      variant: 'success',
                                    });
                                    refreshAll();
                                  } catch (err: any) {
                                    toast({ title: 'Update failed', description: err?.message, variant: 'error' });
                                  }
                                }}
                              >
                                {b.is_published ? 'Unpublish' : 'Publish'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  try {
                                    await marketplaceApi.adminUpdateBook(b.id, {
                                      is_featured: !b.is_featured,
                                    });
                                    toast({
                                      title: b.is_featured ? 'Removed from featured' : 'Marked as featured',
                                      variant: 'success',
                                    });
                                    refreshAll();
                                  } catch (err: any) {
                                    toast({ title: 'Update failed', description: err?.message, variant: 'error' });
                                  }
                                }}
                              >
                                {b.is_featured ? 'Unfeature' : 'Feature'}
                              </Button>
                              {b.is_published && (
                                <Button asChild type="button" size="sm" variant="ghost">
                                  <a href={`/books/${b.slug}`} target="_blank" rel="noreferrer">
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    View
                                  </a>
                                </Button>
                              )}
                            </div>
                          </div>

                          {/* Clear Publishing & Buy Now Readiness Banner */}
                          {!b.is_purchasable && !b.is_archived && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2B84B] bg-[#FEF5E3] px-3.5 py-2.5 text-xs text-[#1F2A44]">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <AlertTriangle className="h-4 w-4 shrink-0 text-[#B45309]" />
                                <span className="font-semibold">Buy Now disabled until complete:</span>
                                {!b.has_original_pdf && <span>Upload Original PDF ·</span>}
                                {!b.rights_confirmed && <span>Confirm Content Rights ·</span>}
                                {!b.is_published && <span>Click Publish</span>}
                              </div>
                              {!b.rights_confirmed && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={async () => {
                                    try {
                                      await marketplaceApi.adminUpdateBook(b.id, {
                                        rights_confirmed: true,
                                        is_published: true,
                                      });
                                      toast({
                                        title: 'Rights confirmed & book published',
                                        description: b.has_original_pdf
                                          ? 'Customers can now buy this book via UPI!'
                                          : 'Now upload the Full Original PDF below to enable Buy Now.',
                                        variant: 'success',
                                      });
                                      refreshAll();
                                    } catch (err: any) {
                                      toast({
                                        title: 'Could not update book',
                                        description: err?.message,
                                        variant: 'error',
                                      });
                                    }
                                  }}
                                >
                                  Confirm Rights &amp; Publish
                                </Button>
                              )}
                            </div>
                          )}

                          <div className="mt-4 flex flex-wrap gap-2.5 border-t border-[#E6E8EF] pt-3 text-xs">
                            {[
                              {
                                label: thumbUrl ? 'Replace Cover Page' : 'Upload Cover Page',
                                kind: 'upload-cover' as const,
                                accept: 'image/png,image/jpeg,image/webp',
                              },
                              {
                                label: b.has_original_pdf
                                  ? 'Replace Original PDF (Private)'
                                  : 'Upload Original PDF (Private)',
                                kind: 'upload-pdf' as const,
                                accept: 'application/pdf',
                              },
                              {
                                label: b.preview_pdf_url
                                  ? 'Replace Preview PDF (Public)'
                                  : 'Upload Preview PDF (Public)',
                                kind: 'upload-preview-pdf' as const,
                                accept: 'application/pdf',
                              },
                            ].map((u) => (
                              <label
                                key={u.kind}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-1.5 font-medium text-[#1F2A44] hover:border-[#3457C9]"
                              >
                                <Upload className="h-3.5 w-3.5 text-[#3457C9]" />
                                {u.label}
                                <input
                                  type="file"
                                  accept={u.accept}
                                  className="sr-only"
                                  onChange={(e) => {
                                    handleUploadFile(b.id, u.kind, e.target.files?.[0]);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 4. ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <AdminSearchBar
                value={orderSearch}
                onChange={setOrderSearch}
                placeholder="Search orders by Order #, UTR, customer email, or book title..."
                count={filteredOrders.length}
                total={(ordersQ.data ?? []).length}
              />
              <select
                value={orderFilter}
                onChange={(e) => setOrderFilter(e.target.value)}
                className="h-11 rounded-xl border border-[#E6E8EF] bg-white px-3 text-xs font-semibold text-[#1F2A44]"
              >
                <option value="all">All Statuses</option>
                <option value="AWAITING_PAYMENT">Awaiting Payment</option>
                <option value="PENDING_VERIFICATION">Pending Verification</option>
                <option value="PAID">Paid</option>
                <option value="REJECTED">Rejected</option>
                <option value="EXPIRED">Expired</option>
                <option value="REFUNDED">Refunded</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E6E8EF] bg-white shadow-sm">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E6E8EF] bg-[#EEF4FF]/70 text-[#5B6578]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Book &amp; Total</th>
                    <th className="px-4 py-3">Status / UTR</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EF]">
                  {filteredOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono font-bold text-[#3457C9]">
                        {o.order_number}
                      </td>
                      <td className="px-4 py-3 text-[#1F2A44]">{o.customer_email}</td>
                      <td className="px-4 py-3">
                        <div className="text-[#1F2A44]">{o.items[0]?.book_title_snapshot}</div>
                        <div className="text-xs font-bold text-[#1F2A44]">
                          {formatINR(Number(o.total_amount))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={o.status === 'PAID' ? 'mint' : 'navy'}>{o.status}</Badge>
                        {o.locked_utr && (
                          <div className="mt-1 font-mono text-[11px] text-[#5B6578]">
                            UTR: {o.locked_utr}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {(o.status === 'EXPIRED' || o.status === 'REJECTED') && (
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              try {
                                await marketplaceApi.adminReopenOrder(o.id);
                                toast({ title: `Reopened ${o.order_number}`, variant: 'success' });
                                refreshAll();
                              } catch (err: any) {
                                toast({ title: 'Could not reopen order', description: err?.message, variant: 'error' });
                              }
                            }}
                          >
                            Reopen
                          </Button>
                        )}
                        {o.status === 'PAID' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setConfirmRefund({ id: o.id, order_number: o.order_number })
                            }
                          >
                            Mark Refunded
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#5B6578]">
                        No matching orders found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. CATEGORIES & AUTHORS */}
        {tab === 'taxonomy' && (
          <div className="space-y-4">
            <AdminSearchBar
              value={taxonomySearch}
              onChange={setTaxonomySearch}
              placeholder="Search categories or authors..."
              count={filteredCategories.length + filteredAuthors.length}
              total={(categoriesQ.data ?? []).length + (authorsQ.data ?? []).length}
            />

            <div className="grid gap-6 md:grid-cols-2">
              <div className="surface-card rounded-2xl p-5 space-y-4">
                <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Categories</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await marketplaceApi.adminCreateCategory({
                        name: catName.trim(),
                        slug: slugifyText(catSlug || catName),
                      });
                      setCatName('');
                      setCatSlug('');
                      refreshAll();
                      toast({ title: 'Category added', variant: 'success' });
                    } catch (err: any) {
                      toast({ title: 'Could not add category', description: err?.message, variant: 'error' });
                    }
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <Input
                    placeholder="Category Name (e.g., Python)"
                    value={catName}
                    onChange={(e) => {
                      setCatName(e.target.value);
                      setCatSlug(slugifyText(e.target.value));
                    }}
                    className="flex-1 min-w-[140px]"
                    required
                  />
                  <Input
                    placeholder="url-slug"
                    value={catSlug}
                    onChange={(e) => setCatSlug(e.target.value)}
                    className="w-36"
                    required
                  />
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                </form>
                <ul className="divide-y divide-[#E6E8EF] text-sm">
                  {filteredCategories.map((c: any) => (
                    <li key={c.id} className="flex justify-between py-2.5 text-[#1F2A44]">
                      <span className="font-medium">
                        {c.name}{' '}
                        <span className="text-xs font-normal text-[#5B6578]">/{c.slug}</span>
                      </span>
                      <span className="text-xs text-[#5B6578]">{c.book_count} books</span>
                    </li>
                  ))}
                  {filteredCategories.length === 0 && (
                    <li className="py-4 text-center text-xs text-[#5B6578]">
                      No categories found. Add your first category above!
                    </li>
                  )}
                </ul>
              </div>

              <div className="surface-card rounded-2xl p-5 space-y-4">
                <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Authors</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await marketplaceApi.adminCreateAuthor({
                        name: authorName.trim(),
                        slug: slugifyText(authorSlug || authorName),
                      });
                      setAuthorName('');
                      setAuthorSlug('');
                      refreshAll();
                      toast({ title: 'Author added', variant: 'success' });
                    } catch (err: any) {
                      toast({ title: 'Could not add author', description: err?.message, variant: 'error' });
                    }
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <Input
                    placeholder="Author Name"
                    value={authorName}
                    onChange={(e) => {
                      setAuthorName(e.target.value);
                      setAuthorSlug(slugifyText(e.target.value));
                    }}
                    className="flex-1 min-w-[140px]"
                    required
                  />
                  <Input
                    placeholder="url-slug"
                    value={authorSlug}
                    onChange={(e) => setAuthorSlug(e.target.value)}
                    className="w-36"
                    required
                  />
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                </form>
                <ul className="divide-y divide-[#E6E8EF] text-sm">
                  {filteredAuthors.map((au: any) => (
                    <li key={au.id} className="flex justify-between py-2.5 text-[#1F2A44]">
                      <span className="font-medium">{au.name}</span>
                      <span className="text-xs text-[#5B6578]">/{au.slug}</span>
                    </li>
                  ))}
                  {filteredAuthors.length === 0 && (
                    <li className="py-4 text-center text-xs text-[#5B6578]">
                      No authors added yet.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* 6. CUSTOMERS & ADMINS */}
        {tab === 'customers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <AdminSearchBar
                value={customerSearch}
                onChange={setCustomerSearch}
                placeholder="Search users by name, email, or role..."
                count={filteredCustomers.length}
                total={(customersQ.data ?? []).length}
              />
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: 'All' },
                  { id: 'admins' as const, label: 'Admins' },
                  { id: 'active' as const, label: 'Active' },
                  { id: 'suspended' as const, label: 'Suspended' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCustomerFilter(f.id)}
                    className={cn(
                      'rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                      customerFilter === f.id
                        ? 'bg-[#1F2A44] text-white'
                        : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:text-[#1F2A44]',
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await marketplaceApi.adminPromoteUser(promoteEmail);
                  setPromoteEmail('');
                  toast({ title: 'User promoted to admin', variant: 'success' });
                  refreshAll();
                } catch (err: any) {
                  toast({ title: 'Promotion failed', description: err?.message, variant: 'error' });
                }
              }}
              className="flex max-w-md gap-2"
            >
              <Input
                type="email"
                placeholder="Promote existing user email to Admin"
                value={promoteEmail}
                onChange={(e) => setPromoteEmail(e.target.value)}
                required
              />
              <Button type="submit" size="sm">
                Promote
              </Button>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-[#E6E8EF] bg-white shadow-sm">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E6E8EF] bg-[#EEF4FF]/70 text-[#5B6578]">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Roles</th>
                    <th className="px-4 py-3">Orders / Library</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EF]">
                  {filteredCustomers.map((u: any) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1F2A44]">{u.full_name}</div>
                        <div className="text-xs text-[#5B6578]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-[#1F2A44]">{u.roles.join(', ')}</td>
                      <td className="px-4 py-3 text-[#5B6578]">
                        {u.orders_count} orders · {u.library_count} books
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant={u.is_active ? 'secondary' : 'outline'}
                          onClick={async () => {
                            try {
                              await marketplaceApi.adminToggleCustomer(u.id, !u.is_active);
                              toast({
                                title: u.is_active ? 'User suspended' : 'User reactivated',
                                variant: 'success',
                              });
                              refreshAll();
                            } catch (err: any) {
                              toast({
                                title: 'Could not update user status',
                                description: err?.message,
                                variant: 'error',
                              });
                            }
                          }}
                        >
                          {u.is_active ? 'Active' : 'Suspended'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {filteredCustomers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#5B6578]">
                        No matching users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6.5. REVIEWS MODERATION */}
        {tab === 'reviews' && (
          <div className="space-y-4">
            <AdminSearchBar
              value={reviewSearch}
              onChange={setReviewSearch}
              placeholder="Search verified buyer reviews by reviewer name, title, or comment..."
              count={filteredReviews.length}
              total={(reviewsQ.data ?? []).length}
            />
            <div className="overflow-x-auto rounded-2xl border border-[#E6E8EF] bg-white shadow-sm">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E6E8EF] bg-[#EEF4FF]/70 text-[#5B6578]">
                  <tr>
                    <th className="px-4 py-3">Reviewer</th>
                    <th className="px-4 py-3">Rating</th>
                    <th className="px-4 py-3">Review</th>
                    <th className="px-4 py-3 text-right">Visibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EF]">
                  {filteredReviews.map((r: any) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-semibold text-[#1F2A44]">{r.reviewer_name}</td>
                      <td className="px-4 py-3 font-bold text-[#1F2A44]">{r.rating} / 5</td>
                      <td className="px-4 py-3 text-[#5B6578]">
                        {r.title && <div className="font-semibold text-[#1F2A44]">{r.title}</div>}
                        <div>{r.comment}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant={r.is_visible ? 'secondary' : 'outline'}
                          onClick={async () => {
                            try {
                              await marketplaceApi.adminToggleReview(r.id, !r.is_visible);
                              toast({
                                title: r.is_visible ? 'Review hidden' : 'Review made visible',
                                variant: 'success',
                              });
                              refreshAll();
                            } catch (err: any) {
                              toast({ title: 'Update failed', description: err?.message, variant: 'error' });
                            }
                          }}
                        >
                          {r.is_visible ? 'Visible' : 'Hidden'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {filteredReviews.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#5B6578]">
                        No verified buyer reviews submitted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. COUPONS */}
        {tab === 'coupons' && (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await marketplaceApi.adminCreateCoupon({
                    code: couponCode,
                    discount_type: couponType,
                    discount_value: Number(couponVal),
                  });
                  setCouponCode('');
                  refreshAll();
                  toast({ title: 'Coupon created', variant: 'success' });
                } catch (err: any) {
                  toast({ title: 'Could not create coupon', description: err?.message, variant: 'error' });
                }
              }}
              className="flex flex-wrap gap-2"
            >
              <Input
                placeholder="CODE (e.g., STUDENT20)"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                className="w-48"
                required
              />
              <select
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as any)}
                className="h-11 rounded-xl border border-[#E6E8EF] bg-white px-3 text-sm text-[#1F2A44]"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (INR)</option>
              </select>
              <Input
                type="number"
                value={couponVal}
                onChange={(e) => setCouponVal(e.target.value)}
                className="w-28"
                required
              />
              <Button type="submit">Add Coupon</Button>
            </form>

            <div className="space-y-2">
              {(couponsQ.data ?? []).map((c: any) => (
                <div
                  key={c.id}
                  className="surface-card flex items-center justify-between rounded-xl px-4 py-3 text-sm"
                >
                  <div>
                    <strong className="font-mono text-[#3457C9]">{c.code}</strong> ·{' '}
                    {c.discount_type === 'percentage'
                      ? `${c.discount_value}% off`
                      : `₹${c.discount_value} off`}{' '}
                    · Used {c.used_count} times
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await marketplaceApi.adminDeleteCoupon(c.id);
                        toast({ title: `Deleted coupon ${c.code}`, variant: 'success' });
                        refreshAll();
                      } catch (err: any) {
                        toast({ title: 'Delete failed', description: err?.message, variant: 'error' });
                      }
                    }}
                  >
                    Delete
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. UPI SETTINGS */}
        {tab === 'upi' && upiForm && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await marketplaceApi.adminUpdateUpiSettings(upiForm);
                toast({ title: 'UPI checkout settings saved', variant: 'success' });
                queryClient.invalidateQueries({ queryKey: ['settings', 'upi'] });
                queryClient.invalidateQueries({ queryKey: ['admin', 'upi'] });
              } catch (err: any) {
                toast({
                  title: 'Could not save UPI settings',
                  description: err?.message,
                  variant: 'error',
                });
              }
            }}
            className="surface-card max-w-2xl space-y-5 rounded-3xl p-6"
          >
            <div>
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
                Direct UPI Scanner &amp; Payment Configuration
              </h2>
              <p className="mt-1 text-xs text-[#5B6578]">
                Upload your UPI QR scanner image (PhonePe, GPay, Paytm, BHIM, or bank QR) and enter
                your UPI ID / mobile UPI number. Changes appear immediately on customer checkout.
              </p>
            </div>

            {/* Flat QR Scanner Upload & Preview */}
            <div className="rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-xl border-2 border-[#1F2A44] bg-white p-2">
                  {upiForm.qr_image_url ? (
                    <img
                      src={resolveMediaUrl(upiForm.qr_image_url) || upiForm.qr_image_url}
                      alt="Uploaded UPI QR Scanner"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="px-2 text-center text-[11px] leading-snug text-[#5B6578]">
                      No custom QR uploaded (auto-generates QR from UPI ID)
                    </span>
                  )}
                </div>

                <div className="flex-1 space-y-2.5">
                  <p className="text-xs font-semibold text-[#1F2A44]">
                    Payment QR Code Scanner Image (PNG, JPG, WebP)
                  </p>
                  <p className="text-[11px] text-[#5B6578]">
                    Upload your UPI QR photo so buyers can scan directly with any UPI app, or leave
                    blank to auto-generate a high-contrast exact-amount QR from your UPI ID.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3457C9] bg-white px-3.5 py-2 text-xs font-semibold text-[#3457C9] transition hover:bg-[#EEF4FF]">
                      <Upload className="h-3.5 w-3.5" />
                      Upload QR Scanner Image
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const updated = await marketplaceApi.adminUploadUpiQr(file);
                            setUpiForm((prev) =>
                              prev ? { ...prev, qr_image_url: updated.qr_image_url } : updated,
                            );
                            toast({
                              title: 'UPI QR scanner image uploaded',
                              description: 'Now live on customer checkout.',
                              variant: 'success',
                            });
                            queryClient.invalidateQueries({ queryKey: ['settings', 'upi'] });
                            queryClient.invalidateQueries({ queryKey: ['admin', 'upi'] });
                          } catch (err: any) {
                            toast({
                              title: 'QR upload failed',
                              description: err?.message || 'Upload a PNG, JPG, or WebP under 5 MB.',
                              variant: 'error',
                            });
                          }
                        }}
                      />
                    </label>

                    {upiForm.qr_image_url && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setUpiForm({ ...upiForm, qr_image_url: '' })}
                      >
                        Remove QR (Use Auto-QR)
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">UPI ID *</label>
                <Input
                  placeholder="yourname@okaxis / merchant@ybl"
                  value={upiForm.upi_id}
                  onChange={(e) => setUpiForm({ ...upiForm, upi_id: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                  Receiver Display Name *
                </label>
                <Input
                  placeholder="Quantum9X (9X Shelf)"
                  value={upiForm.receiver_name}
                  onChange={(e) => setUpiForm({ ...upiForm, receiver_name: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Mobile-Linked UPI Number (Optional)
              </label>
              <Input
                placeholder="e.g., 9876543210"
                value={upiForm.mobile_upi_number}
                onChange={(e) => setUpiForm({ ...upiForm, mobile_upi_number: e.target.value })}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Or Paste Custom QR Image URL (Optional)
              </label>
              <Input
                placeholder="Auto-filled when you upload a QR image above"
                value={upiForm.qr_image_url}
                onChange={(e) => setUpiForm({ ...upiForm, qr_image_url: e.target.value })}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Active UPI Checkout Methods
              </label>
              <div className="flex flex-wrap gap-4 text-xs font-medium text-[#1F2A44]">
                {[
                  { id: 'qr', label: 'QR Code Scanner' },
                  { id: 'upi_id', label: 'Copy UPI ID' },
                  { id: 'upi_intent', label: 'Open UPI App Deep Link' },
                ].map((m) => {
                  const checked = upiForm.active_methods.includes(m.id);
                  return (
                    <label key={m.id} className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? Array.from(new Set([...upiForm.active_methods, m.id]))
                            : upiForm.active_methods.filter((x) => x !== m.id);
                          setUpiForm({ ...upiForm, active_methods: next });
                        }}
                      />
                      {m.label}
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Checkout Instructions
              </label>
              <textarea
                rows={4}
                value={upiForm.instructions}
                onChange={(e) => setUpiForm({ ...upiForm, instructions: e.target.value })}
                className="w-full rounded-xl border border-[#E6E8EF] bg-white px-3.5 py-2 text-sm text-[#1F2A44]"
              />
            </div>
            <Button type="submit">Save UPI Settings</Button>
          </form>
        )}

        {tab === 'upi' && siteForm && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await marketplaceApi.adminUpdateSiteSettings(siteForm);
                toast({ title: 'Site settings saved', variant: 'success' });
                queryClient.invalidateQueries({ queryKey: ['admin', 'site'] });
              } catch (err: any) {
                toast({ title: 'Could not save site settings', description: err?.message, variant: 'error' });
              }
            }}
            className="surface-card mt-6 max-w-2xl space-y-4 rounded-3xl p-6"
          >
            <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
              Platform Support &amp; Brand Settings
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">Brand Name</label>
                <Input
                  value={siteForm.brand_name}
                  onChange={(e) => setSiteForm({ ...siteForm, brand_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">Tagline</label>
                <Input
                  value={siteForm.tagline}
                  onChange={(e) => setSiteForm({ ...siteForm, tagline: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                  Support Email
                </label>
                <Input
                  type="email"
                  value={siteForm.support_email}
                  onChange={(e) => setSiteForm({ ...siteForm, support_email: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                  Support Hours
                </label>
                <Input
                  value={siteForm.support_hours}
                  onChange={(e) => setSiteForm({ ...siteForm, support_hours: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit" variant="secondary">
              Save Site Settings
            </Button>
          </form>
        )}

        {/* 9. AUDIT LOGS */}
        {tab === 'audit' && (
          <div className="space-y-4">
            <AdminSearchBar
              value={auditSearch}
              onChange={setAuditSearch}
              placeholder="Search audit logs by admin email, action (e.g., book.created), or entity..."
              count={filteredAudit.length}
              total={(auditQ.data ?? []).length}
            />
            <div className="overflow-x-auto rounded-2xl border border-[#E6E8EF] bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6E8EF] bg-[#EEF4FF]/70 text-[#5B6578]">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EF]">
                  {filteredAudit.map((log: any) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2.5 text-[#5B6578]">
                        {new Date(log.created_at).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#1F2A44]">
                        {log.actor_email || 'System'}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#3457C9]">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5 text-[#5B6578]">
                        {log.entity_type} {log.entity_id ? `(${log.entity_id.slice(0, 8)}...)` : ''}
                      </td>
                    </tr>
                  ))}
                  {filteredAudit.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#5B6578]">
                        No matching audit log entries.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Confirmation Modal: Approve UPI Payment */}
      {confirmApprove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A44]/35 p-4 backdrop-blur-xs">
          <div className="surface-card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl p-5 shadow-card-hover sm:rounded-3xl sm:p-6">
            <h3 className="font-serif text-xl font-bold text-[#1F2A44]">
              Confirm Manual UPI Approval
            </h3>
            <p className="mt-2 break-words text-sm text-[#5B6578]">
              Confirm you have verified credit of{' '}
              <strong className="text-[#1F2A44]">
                {formatINR(Number(confirmApprove.amount_submitted))}
              </strong>{' '}
              with UTR <strong className="text-[#3457C9]">{confirmApprove.utr_reference}</strong> in
              your bank/UPI statement for order <strong>{confirmApprove.order_number}</strong>.
            </p>
            <Input
              className="mt-4"
              placeholder="Optional internal verification note"
              value={approveNote}
              onChange={(e) => setApproveNote(e.target.value)}
            />
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" onClick={() => setConfirmApprove(null)} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button type="button" disabled={actionBusy} onClick={handleApprovePayment} className="w-full sm:w-auto">
                {actionBusy ? 'Approving...' : 'Confirm & Unlock Book'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Reject UPI Payment */}
      {confirmReject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A44]/35 p-4 backdrop-blur-xs">
          <div className="surface-card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border-[#FCA5A5] p-5 shadow-card-hover sm:rounded-3xl sm:p-6">
            <div className="flex items-center gap-2 text-[#DC2626]">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 className="font-serif text-xl font-bold text-[#1F2A44]">Reject UPI Submission</h3>
            </div>
            <p className="mt-2 text-xs text-[#5B6578]">
              The customer will see this reason and can resubmit a corrected UTR on their order page.
            </p>
            <textarea
              rows={3}
              className="mt-4 w-full rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] p-3 text-base sm:text-sm text-[#1F2A44]"
              placeholder="Reason for rejection (e.g., UTR not found or amount mismatch) *"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" onClick={() => setConfirmReject(null)} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={actionBusy}
                onClick={handleRejectPayment}
                className="w-full sm:w-auto"
              >
                {actionBusy ? 'Rejecting...' : 'Confirm Reject'}
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation Modal: Record External UPI Refund */}
      {confirmRefund && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A44]/35 p-4 backdrop-blur-xs">
          <div className="surface-card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border-[#FCA5A5] p-5 shadow-card-hover sm:rounded-3xl sm:p-6">
            <h3 className="break-words font-serif text-xl font-bold text-[#1F2A44]">
              Confirm External Refund ({confirmRefund.order_number})
            </h3>
            <p className="mt-2 text-xs text-[#5B6578]">
              This marks the order <strong>REFUNDED</strong>, excludes it from revenue analytics,
              and revokes the customer&apos;s library access. Refunds happen externally via your
              bank/UPI app.
            </p>
            <Input
              className="mt-4"
              placeholder="Refund reference / note *"
              value={refundNote}
              onChange={(e) => setRefundNote(e.target.value)}
            />
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" onClick={() => setConfirmRefund(null)} className="w-full sm:w-auto">
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={actionBusy}
                className="w-full sm:w-auto"
                onClick={async () => {
                  setActionBusy(true);
                  try {
                    await marketplaceApi.adminRefundOrder(
                      confirmRefund.id,
                      'REFUNDED',
                      refundNote.trim() || 'External UPI refund recorded by admin',
                    );
                    toast({ title: `Recorded refund for ${confirmRefund.order_number}` });
                    setConfirmRefund(null);
                    refreshAll();
                  } catch (err: any) {
                    toast({ title: 'Refund update failed', description: err?.message, variant: 'error' });
                  } finally {
                    setActionBusy(false);
                  }
                }}
              >
                {actionBusy ? 'Recording...' : 'Confirm Refund & Revoke Access'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
