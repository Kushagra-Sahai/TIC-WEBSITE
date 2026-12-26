import React, { useState, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, Phone } from 'lucide-react';
import { COMPANY } from '../../data/company';
import { cn, formatPhoneHref } from '../../lib/utils';
import { TicLogo } from '../shared/TicLogo';

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  const solidHeader = !isHome || scrolled || drawerOpen;

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 h-16 lg:h-[72px] transition-colors duration-200',
          solidHeader
            ? 'bg-[#0B1D35] border-b border-white/10 shadow-sm'
            : 'bg-gradient-to-b from-[#0B1D35]/85 to-transparent'
        )}
      >
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-5 sm:px-6 lg:px-8">
          {/* Zone 1: Official circular seal + single-line brand wordmark */}
          <Link
            to="/"
            className="inline-flex items-center gap-3 font-display text-lg sm:text-xl lg:text-[22px] font-semibold tracking-[0.06em] text-white whitespace-nowrap shrink-0 focus-visible:outline-[#C8A65D]"
          >
            <TicLogo className="h-10 w-10 lg:h-11 lg:w-11" variant="badge" />
            <span>TRAVEL INFO CENTRE</span>
          </Link>

          {/* Zone 2: 5 single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7"
          >
            {COMPANY.primaryNav.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  cn(
                    'relative py-1 text-sm font-medium tracking-wide whitespace-nowrap shrink-0 transition-colors',
                    isActive
                      ? 'text-[#C8A65D]'
                      : 'text-white/90 hover:text-[#C8A65D]'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {item.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#C8A65D]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: 1 primary action (desktop) + mobile menu toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/booking"
              className="hidden lg:inline-flex items-center justify-center rounded-sm bg-[#C8A65D] px-5 py-2.5 text-sm font-semibold tracking-wide text-[#0B1D35] hover:bg-[#E2CB96] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Book Now
            </Link>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="inline-flex lg:hidden h-11 w-11 items-center justify-center rounded-sm text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              {drawerOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0B1D35]/60 lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Mobile navigation drawer"
        className={cn(
          'fixed right-0 top-16 bottom-0 z-30 w-full max-w-sm overflow-y-auto bg-[#0B1D35] border-l border-white/10 px-6 py-8 transition-transform duration-200 lg:hidden',
          drawerOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        )}
      >
        <div className="space-y-6">
          <div className="space-y-1">
            {[
              { label: 'Home', path: '/' },
              ...COMPANY.primaryNav,
              { label: 'Car Rentals', path: '/car-rentals' },
              { label: 'Spiritual Tourism', path: '/spiritual-tourism' },
              { label: 'Corporate Travel', path: '/corporate-travel' },
              { label: 'Hotel Enquiries', path: '/hotel-enquiries' },
              { label: 'Travel Blog', path: '/blog' },
              { label: 'Gallery', path: '/gallery' },
              { label: 'Contact Us', path: '/contact' },
            ].map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between border-b border-white/10 py-3.5 text-base font-medium transition-colors',
                    isActive ? 'text-[#C8A65D]' : 'text-white hover:text-[#C8A65D]'
                  )
                }
              >
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>

          <Link
            to="/booking"
            className="flex w-full items-center justify-center rounded-sm bg-[#C8A65D] px-6 py-3.5 text-sm font-semibold text-[#0B1D35] hover:bg-[#E2CB96] transition-colors min-h-[48px]"
          >
            Book Your Ride
          </Link>

          <div className="pt-2 border-t border-white/10 space-y-2 text-sm text-white/80">
            <p className="text-xs font-medium tracking-wide text-[#C8A65D]">
              Direct Varanasi Desk
            </p>
            <a
              href={formatPhoneHref(COMPANY.primaryMobile)}
              className="flex items-center gap-2 py-1 text-white tabular-nums hover:text-[#C8A65D]"
            >
              <Phone className="h-4 w-4 text-[#C8A65D]" />
              {COMPANY.primaryMobile}
            </a>
            <a
              href={formatPhoneHref(COMPANY.landline)}
              className="block py-0.5 text-white/80 tabular-nums hover:text-[#C8A65D]"
            >
              {COMPANY.landline}
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
