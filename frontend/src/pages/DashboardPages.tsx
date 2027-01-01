import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Heart,
  LayoutDashboard,
  Package,
  Search,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { marketplaceApi, type LibraryItem } from '@/services/marketplaceService';
import { LibraryShelf3D } from '@/components/three/LibraryShelf3D';
import { BookCover2D } from '@/components/books/BookCover2D';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { cn, formatINR } from '@/lib/utils';

const DASH_NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/library', label: 'My Library', icon: BookMarked, end: false },
  { to: '/dashboard/orders', label: 'Orders', icon: Package, end: false },
  { to: '/dashboard/payments', label: 'Payments', icon: CreditCard, end: false },
  { to: '/dashboard/wishlist', label: 'Wishlist', icon: Heart, end: false },
  { to: '/dashboard/profile', label: 'Profile & Settings', icon: UserIcon, end: false },
];

export function DashboardLayout() {
  const { user } = useAuth();
  return (
    <div className="page-shell py-6 pb-24 sm:py-8 md:pb-20">
      <div className="grid gap-6 sm:gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="min-w-0 space-y-3">
          <div className="surface-card rounded-2xl p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#3457C9]">
              Reader Account
            </p>
            <p className="mt-1 truncate font-serif text-lg font-bold text-[#1F2A44]">
              {user?.full_name || 'Reader'}
            </p>
            <p className="truncate text-xs text-[#5B6578]">{user?.email}</p>
          </div>

          <nav
            aria-label="Customer dashboard navigation"
            className="no-scrollbar -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:px-0 lg:flex-col lg:overflow-visible"
          >
            {DASH_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                      isActive
                        ? 'border border-[#DCE5FA] bg-[#EEF4FF] text-[#3457C9]'
                        : 'border border-transparent text-[#5B6578] hover:bg-white hover:text-[#1F2A44]',
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

const STAT_TINTS = ['bg-[#FFEFE5]', 'bg-[#E8F7F0]', 'bg-[#F1EDFF]', 'bg-[#EEF4FF]'];

export function DashboardOverviewPage() {
  useEffect(() => {
    document.title = 'Dashboard — 9X Shelf by Quantum9X';
  }, []);

  const dashQuery = useQuery({
    queryKey: ['dashboard'],
    queryFn: marketplaceApi.getDashboard,
  });

  if (dashQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  const d = dashQuery.data;
  if (!d) return null;

  const stats = [
    { label: 'Total Purchased', value: d.total_purchased, sub: 'Unlocked editions' },
    { label: 'Currently Reading', value: d.currently_reading, sub: 'In progress' },
    { label: 'Completed', value: d.completed, sub: 'Finished books' },
    {
      label: 'Avg. Progress',
      value: `${Math.round(Number(d.average_progress_percent || 0))}%`,
      sub: `${d.pending_payments_count} pending verification`,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <Badge variant="gold">Personal Shelf Overview</Badge>
        <h1 className="mt-2 font-serif text-3xl font-bold text-[#1F2A44]">Your Reading Hub</h1>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((st, idx) => (
          <motion.div
            key={st.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className={`min-w-0 rounded-2xl border border-[#E6E8EF] p-3.5 shadow-sm sm:p-5 ${STAT_TINTS[idx % STAT_TINTS.length]}`}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#5B6578] sm:text-[11px] sm:tracking-[0.14em]">
              {st.label}
            </p>
            <p className="mt-1.5 font-serif text-2xl font-bold text-[#1F2A44] sm:mt-2 sm:text-3xl">{st.value}</p>
            <p className="mt-1 text-[11px] font-medium text-[#3457C9] sm:text-xs">{st.sub}</p>
          </motion.div>
        ))}
      </div>

      {d.continue_reading ? (
        <section className="surface-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
            Continue Reading
          </p>
          <div className="mt-4 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center sm:gap-5">
            <div className="flex min-w-0 w-full items-center gap-3.5 sm:w-auto sm:gap-4">
              <div className="w-14 shrink-0 sm:w-16">
                <BookCover2D
                  title={d.continue_reading.title}
                  coverImageUrl={d.continue_reading.cover_image_url}
                  mini
                />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="break-words font-serif text-lg font-bold text-[#1F2A44] sm:text-xl">
                  {d.continue_reading.title}
                </h2>
                <p className="mt-1 text-xs text-[#5B6578]">
                  Page {d.continue_reading.current_page} of {d.continue_reading.total_pages} ·{' '}
                  {Math.round(Number(d.continue_reading.percent_complete))}% complete
                </p>
                <div className="mt-2.5 h-2 w-full max-w-[220px] overflow-hidden rounded-full bg-[#EEF4FF]">
                  <div
                    className="h-full rounded-full bg-[#F2B84B]"
                    style={{
                      width: `${Math.min(100, Number(d.continue_reading.percent_complete))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
            <Button asChild className="w-full sm:w-auto">
              <Link to={`/reader/${d.continue_reading.book_id}`}>
                <BookOpen className="h-4 w-4" />
                Resume Reading
              </Link>
            </Button>
          </div>
        </section>
      ) : (
        <section className="surface-card rounded-3xl p-8 text-center">
          <h2 className="font-serif text-2xl font-bold text-[#1F2A44]">
            Your Library Awaits Its First Book
          </h2>
          <p className="mt-2 text-sm text-[#5B6578]">
            Once your Direct UPI payment is verified and approved, your book drops straight onto
            your 3D shelf.
          </p>
          <Button asChild className="mt-5">
            <Link to="/books">
              Explore Books
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </section>
      )}

      {d.recent_purchases.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
              Recent Library Additions
            </h2>
            <Link
              to="/dashboard/library"
              className="text-xs font-semibold text-[#3457C9] hover:underline"
            >
              Open 3D Library →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {d.recent_purchases.map((book) => (
              <div
                key={book.entitlement_id}
                className="surface-card flex items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-serif text-base font-bold text-[#1F2A44]">
                    {book.title}
                  </p>
                  <p className="text-xs text-[#5B6578]">{book.author_name}</p>
                </div>
                <Button asChild size="sm" variant="default">
                  <Link to={`/reader/${book.book_id}`}>Read</Link>
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function DashboardLibraryPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<LibraryItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'My Library — 9X Shelf by Quantum9X';
  }, []);

  const libQuery = useQuery({
    queryKey: ['library'],
    queryFn: marketplaceApi.listLibrary,
  });

  const items = libQuery.data ?? [];
  const filtered = items.filter((item) => {
    const matchesQ =
      !search.trim() ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.author_name.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || item.reading_status === statusFilter;
    return matchesQ && matchesStatus;
  });

  const activeBook = selected ?? filtered[0] ?? null;

  const handleDownload = async (bookId: string) => {
    setDownloadingId(bookId);
    try {
      const access = await marketplaceApi.requestDownloadAccess(bookId);
      window.location.assign(access.url);
      toast({ title: 'Starting private PDF download', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Download failed', description: err?.message, variant: 'error' });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div>
          <Badge variant="gold">3D Personal Bookshelf</Badge>
          <h1 className="mt-2 font-serif text-2xl font-bold text-[#1F2A44] sm:text-3xl">My Library</h1>
        </div>
        <div className="flex w-full flex-col gap-2 min-[420px]:flex-row sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3457C9]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter library..."
              className="w-full pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by reading status"
            className="min-h-[44px] w-full rounded-xl border border-[#E6E8EF] bg-white px-3 text-base sm:text-xs font-medium text-[#1F2A44] min-[420px]:w-auto"
          >
            <option value="all">All Statuses</option>
            <option value="not_started">Not Started</option>
            <option value="reading">Reading</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      {libQuery.isLoading ? (
        <Skeleton className="h-80 w-full rounded-3xl" />
      ) : filtered.length === 0 ? (
        <div className="surface-card rounded-3xl p-10 text-center">
          <p className="font-serif text-2xl font-bold text-[#1F2A44]">
            No books in your library yet
          </p>
          <p className="mt-2 text-sm text-[#5B6578]">
            Approved purchases appear automatically here on your 3D shelf.
          </p>
          <Button asChild className="mt-5">
            <Link to="/books">Browse Storefront</Link>
          </Button>
        </div>
      ) : (
        <>
          <LibraryShelf3D
            items={filtered}
            selectedBookId={activeBook?.book_id ?? null}
            onSelect={setSelected}
          />

          {activeBook && (
            <div className="surface-card flex flex-col items-start justify-between gap-5 rounded-2xl p-4 sm:rounded-3xl sm:p-6 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <Badge variant="peach">{activeBook.category_name}</Badge>
                <h2 className="mt-2 break-words font-serif text-xl font-bold text-[#1F2A44] sm:text-2xl">
                  {activeBook.title}
                </h2>
                <p className="mt-1 text-xs text-[#5B6578]">
                  By {activeBook.author_name} · Page {activeBook.current_page} /{' '}
                  {activeBook.total_pages} ({Math.round(Number(activeBook.percent_complete))}%)
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-2.5">
                <Button asChild className="w-full sm:w-auto">
                  <Link to={`/reader/${activeBook.book_id}`}>
                    <BookOpen className="h-4 w-4" />
                    Read Now
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={downloadingId === activeBook.book_id}
                  onClick={() => handleDownload(activeBook.book_id)}
                  className="w-full sm:w-auto"
                >
                  <Download className="h-4 w-4 text-[#3457C9]" />
                  {downloadingId === activeBook.book_id ? 'Preparing...' : 'Download PDF'}
                </Button>
                <Button asChild variant="outline" className="w-full sm:w-auto">
                  <Link to={`/books/${activeBook.slug}`}>Open Details</Link>
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function DashboardOrdersPage() {
  useEffect(() => {
    document.title = 'My Orders — 9X Shelf by Quantum9X';
  }, []);

  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: marketplaceApi.listMyOrders,
  });

  const orders = ordersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="gold">Order History</Badge>
        <h1 className="mt-2 font-serif text-3xl font-bold text-[#1F2A44]">My Orders</h1>
      </div>

      {ordersQuery.isLoading ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : orders.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 text-center">
          <p className="font-serif text-xl font-bold text-[#1F2A44]">No orders yet</p>
          <Button asChild className="mt-4">
            <Link to="/books">Explore Books</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <div
              key={o.id}
              className="surface-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#3457C9]">
                    {o.order_number}
                  </span>
                  <Badge variant={o.status === 'PAID' ? 'mint' : 'navy'}>
                    {o.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
                <p className="mt-1.5 font-serif text-lg font-bold text-[#1F2A44]">
                  {o.items[0]?.book_title_snapshot || 'Digital Edition'}
                </p>
                <p className="mt-1 text-xs text-[#5B6578]">
                  Amount: {formatINR(Number(o.total_amount))} ·{' '}
                  {new Date(o.created_at).toLocaleDateString('en-IN')}
                  {o.locked_utr ? ` · UTR: ${o.locked_utr}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                {o.status === 'PAID' && o.items[0] ? (
                  <Button asChild size="sm">
                    <Link to={`/reader/${o.items[0].book_id}`}>Read Now</Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="secondary">
                    <Link to={`/checkout/${o.id}`}>
                      {o.status === 'AWAITING_PAYMENT'
                        ? 'Pay & Submit UTR'
                        : o.status === 'REJECTED'
                          ? 'Resubmit UTR'
                          : 'View Details'}
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardPaymentsPage() {
  useEffect(() => {
    document.title = 'My Payments — 9X Shelf by Quantum9X';
  }, []);

  const paymentsQuery = useQuery({
    queryKey: ['payments'],
    queryFn: marketplaceApi.listMyPayments,
  });

  const payments = paymentsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="gold">Direct UPI Verification</Badge>
        <h1 className="mt-2 font-serif text-3xl font-bold text-[#1F2A44]">Payment Submissions</h1>
      </div>

      {paymentsQuery.isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : payments.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 text-center text-sm text-[#5B6578]">
          No UPI payment references submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {payments.map((p) => (
            <div key={p.id} className="surface-card rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {p.status === 'APPROVED' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                  ) : (
                    <Clock className="h-4 w-4 text-[#3457C9]" />
                  )}
                  <span className="font-mono text-xs font-bold text-[#1F2A44]">
                    UTR: {p.utr_reference}
                  </span>
                  <Badge
                    variant={
                      p.status === 'APPROVED' ? 'mint' : p.status === 'REJECTED' ? 'dev' : 'navy'
                    }
                  >
                    {p.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
                <span className="font-serif text-lg font-bold text-[#1F2A44]">
                  {formatINR(Number(p.amount_submitted))}
                </span>
              </div>
              <p className="mt-2 text-sm text-[#5B6578]">
                {p.book_title} · Order {p.order_number} · Attempt #{p.attempt_number}
              </p>
              {p.rejection_reason && (
                <div className="mt-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                  <strong>Rejection reason:</strong> {p.rejection_reason}{' '}
                  <Link
                    to={`/checkout/${p.order_id}`}
                    className="ml-2 font-semibold text-[#3457C9] underline"
                  >
                    Resubmit corrected UTR →
                  </Link>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardWishlistPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();

  const wishlistQuery = useQuery({
    queryKey: ['wishlist'],
    queryFn: marketplaceApi.listWishlist,
  });

  const handleRemove = async (bookId: string) => {
    await marketplaceApi.removeFromWishlist(bookId);
    queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    toast({ title: 'Removed from Wishlist' });
  };

  const items = wishlistQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="lavender">Saved for Later</Badge>
        <h1 className="mt-2 font-serif text-3xl font-bold text-[#1F2A44]">My Wishlist</h1>
      </div>

      {items.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 text-center">
          <p className="font-serif text-xl font-bold text-[#1F2A44]">Your wishlist is empty</p>
          <Button asChild className="mt-4">
            <Link to="/books">Discover Books</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((w) => (
            <div
              key={w.id}
              className="surface-card flex items-center justify-between gap-4 rounded-2xl p-5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#3457C9]">{w.category_name}</p>
                <Link
                  to={`/books/${w.slug}`}
                  className="mt-1 block truncate font-serif text-lg font-bold text-[#1F2A44] hover:text-[#3457C9]"
                >
                  {w.title}
                </Link>
                <p className="mt-1 text-sm font-bold text-[#1F2A44]">
                  {formatINR(Number(w.discount_price_inr ?? w.price_inr))}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Button size="sm" onClick={() => navigate(`/books/${w.slug}`)}>
                  View
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleRemove(w.book_id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardProfilePage() {
  const { user, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);

  const bookmarksQuery = useQuery({
    queryKey: ['bookmarks'],
    queryFn: () => marketplaceApi.listBookmarks(),
  });

  const downloadsQuery = useQuery({
    queryKey: ['downloads'],
    queryFn: marketplaceApi.listDownloadHistory,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await marketplaceApi.updateProfile({ full_name: fullName, phone });
      await refreshProfile();
      toast({ title: 'Profile updated', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Update failed', description: err?.message, variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <Badge variant="gold">Account &amp; Reading History</Badge>
        <h1 className="mt-2 font-serif text-3xl font-bold text-[#1F2A44]">Profile &amp; Settings</h1>
      </div>

      <form onSubmit={handleSave} className="surface-card max-w-xl space-y-4 rounded-3xl p-6">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">Email</label>
          <Input value={user?.email || ''} disabled />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">Full Name</label>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">Phone (Optional)</label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </form>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="surface-card rounded-2xl p-5">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#1F2A44]">
            <Bookmark className="h-4 w-4 text-[#3457C9]" />
            Saved Bookmarks ({bookmarksQuery.data?.length ?? 0})
          </h2>
          <ul className="mt-3 space-y-2 text-xs text-[#5B6578]">
            {(bookmarksQuery.data ?? []).slice(0, 6).map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2">
                <Link
                  to={`/reader/${b.book_id}?page=${b.page_number}`}
                  className="font-medium text-[#3457C9] hover:underline"
                >
                  {b.book_title} — {b.label}
                </Link>
                <span>p. {b.page_number}</span>
              </li>
            ))}
            {(bookmarksQuery.data?.length ?? 0) === 0 && <li>No bookmarks saved yet.</li>}
          </ul>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#1F2A44]">
            <Download className="h-4 w-4 text-[#3457C9]" />
            Recent Downloads ({downloadsQuery.data?.length ?? 0})
          </h2>
          <ul className="mt-3 space-y-2 text-xs text-[#5B6578]">
            {(downloadsQuery.data ?? []).slice(0, 6).map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-[#1F2A44]">{d.book_title}</span>
                <span>{new Date(d.downloaded_at).toLocaleDateString('en-IN')}</span>
              </li>
            ))}
            {(downloadsQuery.data?.length ?? 0) === 0 && <li>No downloads recorded yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
