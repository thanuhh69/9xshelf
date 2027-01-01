import { NavLink, useLocation } from 'react-router-dom';
import { BookMarked, Compass, Home, LayoutDashboard, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

/**
 * Dedicated Mobile Bottom Navigation bar (< md).
 * Automatically hides on Book Details (which owns the sticky Buy Now bar) and PDF Reader.
 */
export function MobileBottomNav() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (pathname.startsWith('/books/') || pathname.startsWith('/reader/')) {
    return null;
  }

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/books', label: 'Explore', icon: Compass, end: false },
    {
      to: user ? '/dashboard/library' : '/login?next=/dashboard/library',
      label: 'Library',
      icon: BookMarked,
      end: false,
    },
    {
      to: user ? '/dashboard' : '/login',
      label: user ? 'Account' : 'Sign In',
      icon: user ? LayoutDashboard : User,
      end: true,
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#E6E8EF] bg-white shadow-[0_-2px_10px_rgba(31,42,68,0.05)] md:hidden"
    >
      <div className="grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] min-[360px]:text-[11px] font-semibold transition-colors',
                  isActive ? 'text-[#3457C9]' : 'text-[#5B6578] hover:text-[#1F2A44]',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                      isActive && 'bg-[#EEF4FF]',
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
