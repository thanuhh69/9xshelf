import { Outlet } from 'react-router-dom';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';

export function MainLayout() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[#FFFDF8] text-[#1F2A44]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:rounded-xl focus:bg-[#F2B84B] focus:px-4 py-2 focus:text-sm focus:font-semibold focus:text-[#1F2A44]"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content" className="w-full flex-1">
        <Outlet />
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
