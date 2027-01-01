import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';

const EXPLORE_LINKS = [
  { label: 'Explore Books', to: '/books' },
  { label: 'About 9X Shelf', to: '/about' },
  { label: 'Contact & Support', to: '/contact' },
];

const LEGAL_LINKS = [
  { label: 'Refund Policy', to: '/refund-policy' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Digital Content Policy', to: '/digital-content-policy' },
  { label: 'Copyright Policy', to: '/copyright-policy' },
];

export function Footer() {
  return (
    <footer className="w-full border-t border-[#E6E8EF] bg-[#EEF4FF]">
      <div className="page-shell py-10 pb-24 md:py-14 md:pb-12">
        <div className="grid gap-8 sm:gap-10 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
          <div className="min-w-0">
            <Link to="/" className="inline-block">
              <BrandLogo variant="full" />
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#5B6578]">
              Discover. Read. Grow. A digital e-book marketplace by Quantum9X for students,
              graduates, freshers, and self-learners across India.
            </p>
            <div className="mt-4">
              <a
                href="mailto:support@quantum9x.com"
                className="inline-flex min-h-[36px] items-center gap-2 break-all text-sm font-semibold text-[#3457C9] hover:underline"
              >
                <Mail className="h-4 w-4 shrink-0" />
                support@quantum9x.com
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 md:contents">
            <div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[#3457C9]">
                Marketplace
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                {EXPLORE_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="inline-block py-0.5 font-medium text-[#5B6578] transition-colors hover:text-[#3457C9]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-[0.16em] text-[#3457C9]">
                Policies
              </h3>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                {LEGAL_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="inline-block py-0.5 font-medium text-[#5B6578] transition-colors hover:text-[#3457C9]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#DCE5FA] pt-6 text-xs text-[#5B6578] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} 9X Shelf by Quantum9X. All rights reserved.</p>
          <p>Original digital editions · India</p>
        </div>
      </div>
    </footer>
  );
}
