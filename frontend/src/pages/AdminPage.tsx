import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CreditCard,
  Download,
  FileText,
  FolderTree,
  Package,
  Plus,
  RefreshCw,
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
  | 'coupons'
  | 'upi'
  | 'audit';

const ADMIN_TABS: { id: AdminTab; label: string; icon: any }[] = [
  { id: 'overview', label: 'Analytics', icon: BarChart3 },
  { id: 'payments', label: 'UPI Payments', icon: CreditCard },
  { id: 'books', label: 'Books', icon: BookOpen },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'taxonomy', label: 'Categories & Authors', icon: FolderTree },
  { id: 'customers', label: 'Customers & Admins', icon: Users },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'upi', label: 'UPI Settings', icon: Settings },
  { id: 'audit', label: 'Audit Logs', icon: FileText },
];

const CARD_TINTS = ['bg-[#FFEFE5]', 'bg-[#EEF4FF]', 'bg-[#E8F7F0]', 'bg-[#F1EDFF]'];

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

  const [confirmApprove, setConfirmApprove] = useState<PaymentSubmission | null>(null);
  const [approveNote, setApproveNote] = useState('');
  const [confirmReject, setConfirmReject] = useState<PaymentSubmission | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [showAddBook, setShowAddBook] = useState(false);
  const [newBook, setNewBook] = useState({
    title: '',
    slug: '',
    subtitle: '',
    short_summary: '',
    description: '',
    category_id: '',
    price_inr: '149',
    language: 'English',
    page_count: '200',
    rights_confirmed: false,
    is_published: false,
  });

  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [authorSlug, setAuthorSlug] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponVal, setCouponVal] = useState('10');
  const [promoteEmail, setPromoteEmail] = useState('');
  const [upiForm, setUpiForm] = useState<UpiSettings | null>(null);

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
    enabled: tab === 'books',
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
  const auditQ = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn: marketplaceApi.adminListAuditLogs,
    enabled: tab === 'audit',
  });

  useEffect(() => {
    if (upiQ.data && !upiForm) setUpiForm(upiQ.data);
  }, [upiQ.data, upiForm]);

  useEffect(() => {
    if (categoriesQ.data?.length && !newBook.category_id) {
      setNewBook((prev) => ({ ...prev, category_id: categoriesQ.data[0].id }));
    }
  }, [categoriesQ.data, newBook.category_id]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin'] });
    queryClient.invalidateQueries({ queryKey: ['books'] });
  };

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

  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await marketplaceApi.adminCreateBook({
        ...newBook,
        price_inr: Number(newBook.price_inr),
        page_count: newBook.page_count ? Number(newBook.page_count) : null,
      });
      toast({ title: 'Book created', variant: 'success' });
      setShowAddBook(false);
      setNewBook((prev) => ({
        ...prev,
        title: '',
        slug: '',
        subtitle: '',
        short_summary: '',
        description: '',
      }));
      refreshAll();
    } catch (err: any) {
      toast({ title: 'Could not create book', description: err?.message, variant: 'error' });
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

      {/* Navigation Tabs */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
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
                'inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm',
                tab === t.id
                  ? 'bg-[#F2B84B] text-[#1F2A44] shadow-sm'
                  : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:border-[#3457C9]/45 hover:text-[#1F2A44]',
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {pendingBadge !== null && (
                <span className="rounded-full bg-[#1F2A44] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingBadge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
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
                    },
                    {
                      label: 'Pending UPI Approvals',
                      value: a.pending_payments,
                      sub: `${a.approved_payments} approved · ${a.rejected_payments} rejected`,
                    },
                    {
                      label: 'Published Books',
                      value: `${a.published_books} / ${a.total_books}`,
                      sub: 'Active catalog editions',
                    },
                    {
                      label: 'Registered Users',
                      value: a.total_customers,
                      sub: `${a.total_orders} total orders`,
                    },
                  ].map((card, idx) => (
                    <div
                      key={card.label}
                      className={`rounded-2xl border border-[#E6E8EF] p-5 shadow-sm transition-transform hover:-translate-y-0.5 ${CARD_TINTS[idx % CARD_TINTS.length]}`}
                    >
                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5B6578]">
                        {card.label}
                      </p>
                      <p className="mt-2 font-serif text-3xl font-bold text-[#1F2A44]">
                        {card.value}
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#3457C9]">{card.sub}</p>
                    </div>
                  ))}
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
                  {(paymentsQ.data ?? []).map((p) => (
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
                  {(paymentsQ.data ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#5B6578]">
                        No payment submissions yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. BOOKS MANAGEMENT */}
        {tab === 'books' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Catalog Books</h2>
              <Button type="button" size="sm" onClick={() => setShowAddBook((v) => !v)}>
                <Plus className="h-4 w-4" />
                {showAddBook ? 'Cancel' : 'Add New Book'}
              </Button>
            </div>

            {showAddBook && (
              <form
                onSubmit={handleCreateBook}
                className="surface-card grid gap-4 rounded-2xl p-5 sm:grid-cols-2"
              >
                <Input
                  placeholder="Book Title *"
                  value={newBook.title}
                  onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
                  required
                />
                <Input
                  placeholder="URL Slug (e.g., dsa-made-simple) *"
                  value={newBook.slug}
                  onChange={(e) => setNewBook({ ...newBook, slug: e.target.value })}
                  required
                />
                <select
                  value={newBook.category_id}
                  onChange={(e) => setNewBook({ ...newBook, category_id: e.target.value })}
                  className="h-11 rounded-xl border border-[#E6E8EF] bg-white px-3 text-sm text-[#1F2A44]"
                  required
                >
                  {(categoriesQ.data ?? []).map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min="1"
                  placeholder="Price INR *"
                  value={newBook.price_inr}
                  onChange={(e) => setNewBook({ ...newBook, price_inr: e.target.value })}
                  required
                />
                <Input
                  placeholder="Short Summary"
                  value={newBook.short_summary}
                  onChange={(e) => setNewBook({ ...newBook, short_summary: e.target.value })}
                  className="sm:col-span-2"
                />
                <textarea
                  rows={3}
                  placeholder="Full Description"
                  value={newBook.description}
                  onChange={(e) => setNewBook({ ...newBook, description: e.target.value })}
                  className="rounded-xl border border-[#E6E8EF] bg-white px-3.5 py-2 text-sm text-[#1F2A44] sm:col-span-2"
                />
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#1F2A44] sm:col-span-2">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={newBook.rights_confirmed}
                      onChange={(e) =>
                        setNewBook({ ...newBook, rights_confirmed: e.target.checked })
                      }
                    />
                    Content &amp; Rights Confirmed
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={newBook.is_published}
                      onChange={(e) => setNewBook({ ...newBook, is_published: e.target.checked })}
                    />
                    Publish Immediately
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit">Create Book</Button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {(booksQ.data ?? []).map((b: any) => (
                <div key={b.id} className="surface-card rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={b.is_published ? 'mint' : 'muted'}>
                          {b.is_published ? 'Published' : 'Draft'}
                        </Badge>
                        {b.is_featured && <Badge variant="gold">Featured</Badge>}
                        {b.is_archived && <Badge variant="dev">Archived</Badge>}
                        <Badge variant="navy">
                          {b.has_original_pdf ? 'Private PDF Ready' : 'Missing Original PDF'}
                        </Badge>
                      </div>
                      <h3 className="mt-2 font-serif text-xl font-bold text-[#1F2A44]">
                        {b.title}
                      </h3>
                      <p className="text-xs text-[#5B6578]">
                        /{b.slug} · {formatINR(Number(b.price_inr))} · {b.concepts.length} concepts ·{' '}
                        {b.chapters.length} chapters · {b.sales_count} paid sales
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await marketplaceApi.adminUpdateBook(b.id, {
                            is_published: !b.is_published,
                          });
                          refreshAll();
                        }}
                      >
                        {b.is_published ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await marketplaceApi.adminUpdateBook(b.id, {
                            is_featured: !b.is_featured,
                          });
                          refreshAll();
                        }}
                      >
                        {b.is_featured ? 'Unfeature' : 'Feature'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await marketplaceApi.adminUpdateBook(b.id, {
                            rights_confirmed: !b.rights_confirmed,
                          });
                          refreshAll();
                        }}
                      >
                        {b.rights_confirmed ? 'Rights: Confirmed' : 'Confirm Rights'}
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3 border-t border-[#E6E8EF] pt-3 text-xs">
                    {[
                      { label: 'Upload Cover (Public)', kind: 'upload-cover' as const, accept: 'image/*' },
                      { label: 'Upload Original PDF (Private)', kind: 'upload-pdf' as const, accept: 'application/pdf' },
                      { label: 'Upload Preview PDF (Public)', kind: 'upload-preview-pdf' as const, accept: 'application/pdf' },
                    ].map((u) => (
                      <label
                        key={u.kind}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-2 font-medium text-[#1F2A44] hover:border-[#3457C9]"
                      >
                        <Upload className="h-3.5 w-3.5 text-[#3457C9]" />
                        {u.label}
                        <input
                          type="file"
                          accept={u.accept}
                          className="sr-only"
                          onChange={(e) => handleUploadFile(b.id, u.kind, e.target.files?.[0])}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. ORDERS */}
        {tab === 'orders' && (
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
                {(ordersQ.data ?? []).map((o) => (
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
                            await marketplaceApi.adminReopenOrder(o.id);
                            toast({ title: `Reopened ${o.order_number}`, variant: 'success' });
                            refreshAll();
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
                          onClick={async () => {
                            await marketplaceApi.adminRefundOrder(
                              o.id,
                              'REFUNDED',
                              'External UPI refund recorded by admin',
                            );
                            toast({ title: `Recorded refund for ${o.order_number}` });
                            refreshAll();
                          }}
                        >
                          Mark Refunded
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. CATEGORIES & AUTHORS */}
        {tab === 'taxonomy' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="surface-card rounded-2xl p-5 space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Categories</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await marketplaceApi.adminCreateCategory({ name: catName, slug: catSlug });
                  setCatName('');
                  setCatSlug('');
                  refreshAll();
                  toast({ title: 'Category added', variant: 'success' });
                }}
                className="flex gap-2"
              >
                <Input placeholder="Name" value={catName} onChange={(e) => setCatName(e.target.value)} required />
                <Input placeholder="slug" value={catSlug} onChange={(e) => setCatSlug(e.target.value)} required />
                <Button type="submit" size="sm">Add</Button>
              </form>
              <ul className="divide-y divide-[#E6E8EF] text-sm">
                {(categoriesQ.data ?? []).map((c: any) => (
                  <li key={c.id} className="flex justify-between py-2.5 text-[#1F2A44]">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-xs text-[#5B6578]">{c.book_count} books</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="surface-card rounded-2xl p-5 space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Authors</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await marketplaceApi.adminCreateAuthor({ name: authorName, slug: authorSlug });
                  setAuthorName('');
                  setAuthorSlug('');
                  refreshAll();
                  toast({ title: 'Author added', variant: 'success' });
                }}
                className="flex gap-2"
              >
                <Input placeholder="Author Name" value={authorName} onChange={(e) => setAuthorName(e.target.value)} required />
                <Input placeholder="slug" value={authorSlug} onChange={(e) => setAuthorSlug(e.target.value)} required />
                <Button type="submit" size="sm">Add</Button>
              </form>
              <ul className="divide-y divide-[#E6E8EF] text-sm">
                {(authorsQ.data ?? []).map((au: any) => (
                  <li key={au.id} className="flex justify-between py-2.5 text-[#1F2A44]">
                    <span className="font-medium">{au.name}</span>
                    <span className="text-xs text-[#5B6578]">/{au.slug}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* 6. CUSTOMERS & ADMINS */}
        {tab === 'customers' && (
          <div className="space-y-5">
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
              <Button type="submit" size="sm">Promote</Button>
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
                  {(customersQ.data ?? []).map((u: any) => (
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
                            await marketplaceApi.adminToggleCustomer(u.id, !u.is_active);
                            refreshAll();
                          }}
                        >
                          {u.is_active ? 'Active' : 'Suspended'}
                        </Button>
                      </td>
                    </tr>
                  ))}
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
                await marketplaceApi.adminCreateCoupon({
                  code: couponCode,
                  discount_type: couponType,
                  discount_value: Number(couponVal),
                });
                setCouponCode('');
                refreshAll();
                toast({ title: 'Coupon created', variant: 'success' });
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
                      await marketplaceApi.adminDeleteCoupon(c.id);
                      refreshAll();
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
                toast({ title: 'Could not save UPI settings', description: err?.message, variant: 'error' });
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
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                  UPI ID *
                </label>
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

        {/* 9. AUDIT LOGS */}
        {tab === 'audit' && (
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
                {(auditQ.data ?? []).map((log: any) => (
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
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal: Approve UPI Payment */}
      {confirmApprove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A44]/35 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-md rounded-3xl p-6 shadow-card-hover">
            <h3 className="font-serif text-xl font-bold text-[#1F2A44]">
              Confirm Manual UPI Approval
            </h3>
            <p className="mt-2 text-sm text-[#5B6578]">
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
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setConfirmApprove(null)}>
                Cancel
              </Button>
              <Button type="button" disabled={actionBusy} onClick={handleApprovePayment}>
                {actionBusy ? 'Approving...' : 'Confirm & Unlock Book'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Reject UPI Payment */}
      {confirmReject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2A44]/35 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-md rounded-3xl border-[#FCA5A5] p-6 shadow-card-hover">
            <div className="flex items-center gap-2 text-[#DC2626]">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="font-serif text-xl font-bold text-[#1F2A44]">Reject UPI Submission</h3>
            </div>
            <p className="mt-2 text-xs text-[#5B6578]">
              The customer will see this reason and can resubmit a corrected UTR on their order page.
            </p>
            <textarea
              rows={3}
              className="mt-4 w-full rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] p-3 text-sm text-[#1F2A44]"
              placeholder="Reason for rejection (e.g., UTR not found or amount mismatch) *"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setConfirmReject(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={actionBusy}
                onClick={handleRejectPayment}
              >
                {actionBusy ? 'Rejecting...' : 'Confirm Reject'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
