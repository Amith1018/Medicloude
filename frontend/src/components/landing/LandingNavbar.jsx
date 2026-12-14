import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';
import MediCloudeLogo from '@/components/auth/MediCloudeLogo';
import { useReducedMotionPref } from '@/components/auth/motionUtils';
import { ROLE_HOME_ROUTES, useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'Solutions', href: '#solutions' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About Us', href: '#about' },
  { label: 'Contact', href: '#contact' },
];

export default function LandingNavbar() {
  const { isAuthenticated, activeRole } = useAuth();
  const reducedMotion = useReducedMotionPref();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNavClick = (e, href) => {
    e.preventDefault();
    setMobileOpen(false);
    const id = href.replace('#', '');
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={cn(
        'fixed top-0 inset-x-0 z-50 transition-all duration-300',
        scrolled
          ? 'bg-white/95 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_10px_32px_-12px_rgba(8,28,84,0.18)]'
          : 'bg-transparent border-b border-white/10'
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        {/* Left: MediCloude Logo & Brand */}
        <a
          href="#home"
          onClick={(e) => handleNavClick(e, '#home')}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
        >
          <MediCloudeLogo variant={scrolled ? 'dark' : 'light'} compact />
        </a>

        {/* Center: Smooth-Scroll Navigation */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              className={cn(
                'text-sm font-medium transition-colors rounded-md px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                scrolled
                  ? 'text-slate-600 hover:text-blue-700'
                  : 'text-blue-100 hover:text-white'
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Auth CTAs */}
        <div className="hidden lg:flex items-center gap-3">
          {isAuthenticated ? (
            <Link
              to={ROLE_HOME_ROUTES[activeRole] || '/login'}
              className="mc-royal-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm"
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cn(
                  'px-4 py-2 rounded-full text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  scrolled
                    ? 'text-slate-700 hover:text-blue-700 hover:bg-blue-50'
                    : 'text-white hover:bg-white/15 border border-white/25'
                )}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={cn(
                  'inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold transition-all shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                  scrolled
                    ? 'mc-royal-btn'
                    : 'bg-white text-blue-700 hover:bg-blue-50'
                )}
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Hamburger Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-landing-menu"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className={cn(
            'lg:hidden p-2 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
            scrolled ? 'text-slate-800 hover:bg-slate-100' : 'text-white hover:bg-white/15'
          )}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-landing-menu"
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: reducedMotion ? 0 : 0.22 }}
            className="lg:hidden bg-white border-b border-slate-200 shadow-2xl px-4 py-5 space-y-4"
          >
            <nav aria-label="Mobile Navigation" className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
              {isAuthenticated ? (
                <Link
                  to={ROLE_HOME_ROUTES[activeRole] || '/login'}
                  onClick={() => setMobileOpen(false)}
                  className="mc-royal-btn w-full h-11 rounded-xl inline-flex items-center justify-center gap-2 text-sm"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-semibold text-sm inline-flex items-center justify-center hover:bg-slate-100 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="mc-royal-btn w-full h-11 rounded-xl inline-flex items-center justify-center gap-2 text-sm"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
