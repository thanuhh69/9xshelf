import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { HomePage } from '@/pages/HomePage';
import { ExplorePage } from '@/pages/ExplorePage';
import { BookDetailPage } from '@/pages/BookDetailPage';
import { AboutPage } from '@/pages/AboutPage';
import { ContactPage } from '@/pages/ContactPage';
import { LegalPage } from '@/pages/LegalPage';
import { AuthPage } from '@/pages/AuthPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { Skeleton } from '@/components/ui/skeleton';

const CheckoutPage = lazy(() =>
  import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const ReaderPage = lazy(() =>
  import('@/pages/ReaderPage').then((m) => ({ default: m.ReaderPage })),
);
const AdminPage = lazy(() =>
  import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);
const DashboardLayout = lazy(() =>
  import('@/pages/DashboardPages').then((m) => ({ default: m.DashboardLayout })),
);
const DashboardOverviewPage = lazy(() =>
  import('@/pages/DashboardPages').then((m) => ({ default: m.DashboardOverviewPage })),
);
const DashboardLibraryPage = lazy(() =>
  import('@/pages/DashboardPages').then((m) => ({ default: m.DashboardLibraryPage })),
);
const DashboardOrdersPage = lazy(() =>
  import('@/pages/DashboardPages').then((m) => ({ default: m.DashboardOrdersPage })),
);
const DashboardPaymentsPage = lazy(() =>
  import('@/pages/DashboardPages').then((m) => ({ default: m.DashboardPaymentsPage })),
);
const DashboardWishlistPage = lazy(() =>
  import('@/pages/DashboardPages').then((m) => ({ default: m.DashboardWishlistPage })),
);
const DashboardProfilePage = lazy(() =>
  import('@/pages/DashboardPages').then((m) => ({ default: m.DashboardProfilePage })),
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="page-shell py-12 space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-72 w-full rounded-3xl" />
    </div>
  );
}

export function AppRouter() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<MainLayout />}>
            {/* Public Storefront */}
            <Route path="/" element={<HomePage />} />
            <Route path="/books" element={<ExplorePage />} />
            <Route path="/books/:slug" element={<BookDetailPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<LegalPage docKey="privacy" />} />
            <Route path="/terms" element={<LegalPage docKey="terms" />} />
            <Route path="/refund-policy" element={<LegalPage docKey="refund" />} />
            <Route path="/digital-content-policy" element={<LegalPage docKey="digital-content" />} />
            <Route path="/copyright-policy" element={<LegalPage docKey="copyright" />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />

            {/* Authenticated Customer Checkout & Reader */}
            <Route
              path="/checkout/:orderId"
              element={
                <ProtectedRoute>
                  <CheckoutPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reader/:bookId"
              element={
                <ProtectedRoute>
                  <ReaderPage />
                </ProtectedRoute>
              }
            />

            {/* Authenticated Customer Dashboard */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardOverviewPage />} />
              <Route path="library" element={<DashboardLibraryPage />} />
              <Route path="orders" element={<DashboardOrdersPage />} />
              <Route path="payments" element={<DashboardPaymentsPage />} />
              <Route path="wishlist" element={<DashboardWishlistPage />} />
              <Route path="profile" element={<DashboardProfilePage />} />
            </Route>

            {/* Separate Hidden Admin Route (own Firebase Admin Sign-In + server-side role verification) */}
            <Route path="/admin" element={<AdminPage />} />

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}
