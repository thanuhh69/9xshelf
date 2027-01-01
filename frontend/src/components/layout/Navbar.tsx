import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import { SearchShelfOverlay } from '@/components/layout/SearchShelfOverlay';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore Books', to: '/books' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <header
        className={cn(
          'sticky top-0 z-50 w-full transition-shadow duration-200',
          scrolled
            ? 'border-b border-[#E6E8EF] bg-white shadow-sm'
            : 'border-b border-[#E6E8EF]/80 bg-[#FFFDF8]',
        )}
      >
        <div className="page-shell flex h-[60px] items-center justify-between gap-2 sm:h-16 sm:gap-3 md:h-[72px]">
          <Link
            to="/"
            className="min-w-0 shrink rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3457C9]"
            aria-label="9X Shelf by Quantum9X Home"
          >
            <BrandLogo variant="full" />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-[#EEF4FF] text-[#3457C9]'
                      : 'text-[#5B6578] hover:bg-[#EEF4FF]/60 hover:text-[#1F2A44]',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            {user && (
              <NavLink
                to="/dashboard/library"
                className={({ isActive }) =>
                  cn(
                    'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                    isActive
                      ? 'bg-[#EEF4FF] text-[#3457C9]'
                      : 'text-[#5B6578] hover:bg-[#EEF4FF]/60 hover:text-[#1F2A44]',
                  )
                }
              >
                <BookMarked className="h-4 w-4 text-[#3457C9]" />
                My Library
              </NavLink>
            )}
          </nav>

          {/* Desktop Search + Actions */}
          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-11 w-52 items-center justify-between gap-2 rounded-xl border border-[#E6E8EF] bg-white px-3.5 text-sm text-[#5B6578] shadow-sm transition-all hover:border-[#3457C9]/60 hover:text-[#1F2A44] xl:w-72"
              aria-label="Search books on 9X Shelf"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="h-4 w-4 shrink-0 text-[#3457C9]" />
                <span className="truncate">Search books...</span>
              </span>
              <kbd className="shrink-0 whitespace-nowrap rounded-md border border-[#E6E8EF] bg-[#FFFDF8] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B6578]">
                Ctrl K
              </kbd>
            </button>

            <Button asChild variant="ghost" size="icon" aria-label="Wishlist">
              <Link to={user ? '/dashboard/wishlist' : '/login?next=/dashboard/wishlist'}>
                <Heart className="h-[18px] w-[18px] text-[#1F2A44]" />
              </Link>
            </Button>

            {user ? (
              <>
                <Button asChild size="sm" variant="secondary">
                  <Link to="/dashboard">
                    <LayoutDashboard className="h-4 w-4 text-[#3457C9]" />
                    <span className="max-w-[120px] truncate">{user.full_name || 'Dashboard'}</span>
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={handleLogout}
                  aria-label="Sign Out"
                  title="Sign Out"
                >
                  <LogOut className="h-4 w-4 text-[#5B6578]" />
                </Button>
              </>
            ) : (
              <Button asChild size="sm">
                <Link to="/login">
                  <User className="h-4 w-4" />
                  Sign In
                </Link>
              </Button>
            )}

            {/* Tablet Menu Trigger (768px - 1023px where primary nav links collapse) */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5 text-[#1F2A44]" /> : <Menu className="h-5 w-5 text-[#1F2A44]" />}
            </Button>
          </div>

          {/* Mobile Compact Header Controls */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 md:hidden">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => setSearchOpen(true)}
              aria-label="Open book search"
            >
              <Search className="h-5 w-5 text-[#3457C9]" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5 text-[#1F2A44]" /> : <Menu className="h-5 w-5 text-[#1F2A44]" />}
            </Button>
          </div>
        </div>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="max-h-[calc(100dvh-60px)] overflow-y-auto border-t border-[#E6E8EF] bg-white shadow-card lg:hidden"
            >
              <div className="page-shell flex flex-col gap-1.5 py-4 pb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setSearchOpen(true);
                  }}
                  className="mb-1 flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3.5 text-left text-sm text-[#5B6578]"
                >
                  <Search className="h-4 w-4 shrink-0 text-[#3457C9]" />
                  <span>Search books, topics, authors...</span>
                </button>

                {NAV_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'min-h-[44px] flex items-center rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                        isActive
                          ? 'bg-[#EEF4FF] text-[#3457C9]'
                          : 'text-[#5B6578] hover:bg-[#EEF4FF]/60 hover:text-[#1F2A44]',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}

                {user ? (
                  <>
                    <NavLink
                      to="/dashboard"
                      className="min-h-[44px] flex items-center rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F2A44] hover:bg-[#EEF4FF]/60"
                    >
                      Dashboard
                    </NavLink>
                    <NavLink
                      to="/dashboard/library"
                      className="min-h-[44px] flex items-center rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F2A44] hover:bg-[#EEF4FF]/60"
                    >
                      My Library
                    </NavLink>
                    <NavLink
                      to="/dashboard/orders"
                      className="min-h-[44px] flex items-center rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F2A44] hover:bg-[#EEF4FF]/60"
                    >
                      My Orders &amp; UPI Status
                    </NavLink>
                    <NavLink
                      to="/dashboard/wishlist"
                      className="min-h-[44px] flex items-center rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1F2A44] hover:bg-[#EEF4FF]/60"
                    >
                      Wishlist
                    </NavLink>
                    <div className="mt-2 border-t border-[#E6E8EF] pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        onClick={handleLogout}
                        className="w-full"
                      >
                        <LogOut className="h-4 w-4 shrink-0" />
                        <span className="truncate">Sign Out ({user.email})</span>
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="mt-2 grid grid-cols-1 gap-2.5 border-t border-[#E6E8EF] pt-3 min-[360px]:grid-cols-2">
                    <Button asChild variant="secondary">
                      <Link to="/login">Sign In</Link>
                    </Button>
                    <Button asChild>
                      <Link to="/signup">Create Account</Link>
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <SearchShelfOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
