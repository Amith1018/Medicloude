import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, HeartPulse, Lock, ShieldCheck } from 'lucide-react';
import MediCloudeLogo from './MediCloudeLogo';
import { PanelSpheres, ViewportSpheres } from './FloatingSpheres';
import { useReducedMotionPref } from './motionUtils';

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1024;
  });

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return isDesktop;
}

function getPanelCopy(pathname) {
  if (pathname === '/register') {
    return {
      eyebrow: 'Patient Onboarding',
      title: 'HELLO, FRIEND!',
      subtitle: 'Start your journey towards smarter healthcare.',
      ctaLabel: 'Sign In',
      ctaTo: '/login',
      helperText: 'Already have a MediCloude workspace?',
    };
  }
  if (pathname === '/forgot-password') {
    return {
      eyebrow: 'Account Recovery',
      title: 'RESTORE ACCESS',
      subtitle: 'Verify your email with a single-use security code.',
      ctaLabel: 'Back to Sign In',
      ctaTo: '/login',
      helperText: 'Remembered your credentials?',
    };
  }
  if (pathname === '/verify-otp') {
    return {
      eyebrow: 'Security Verification',
      title: 'VERIFY IDENTITY',
      subtitle: 'Time-limited OTP verification keeps patient data protected.',
      ctaLabel: 'Back to Sign In',
      ctaTo: '/login',
      helperText: 'Need to return to login?',
    };
  }
  if (pathname === '/reset-password') {
    return {
      eyebrow: 'Credential Update',
      title: 'RESET PASSWORD',
      subtitle: 'Create a strong 12+ character password to protect your account.',
      ctaLabel: 'Back to Sign In',
      ctaTo: '/login',
      helperText: 'Ready to sign in instead?',
    };
  }
  if (pathname === '/accept-invitation') {
    return {
      eyebrow: 'Hospital Staff Portal',
      title: 'JOIN YOUR TEAM',
      subtitle: 'Activate your verified role and hospital membership.',
      ctaLabel: 'Patient Sign Up',
      ctaTo: '/register',
      helperText: 'Looking to register as a patient?',
    };
  }
  return {
    eyebrow: 'Clinical Workspace',
    title: 'WELCOME BACK!',
    subtitle: 'Your healthcare workspace is waiting for you.',
    ctaLabel: 'Create an Account',
    ctaTo: '/register',
    helperText: 'New to MediCloude healthcare?',
  };
}

function HealthcarePulseAccent({ reducedMotion }) {
  return (
    <div className="w-full max-w-[235px] rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md px-3.5 py-2.5 shadow-inner">
      <div className="flex items-center justify-between text-[11px] text-blue-100 mb-1">
        <span className="inline-flex items-center gap-1.5 font-medium text-white">
          <HeartPulse className="h-3.5 w-3.5 text-blue-200" aria-hidden="true" />
          Connected Hospital Core
        </span>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
          SECURE
        </span>
      </div>
      <svg viewBox="0 0 220 32" className="w-full h-7 overflow-visible" fill="none" aria-hidden="true">
        <path
          d="M0 18 H38 L46 18 L52 9 L58 26 L65 4 L73 29 L80 18 H128 L135 12 L141 22 L148 18 H220"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
        />
        <motion.path
          d="M0 18 H38 L46 18 L52 9 L58 26 L65 4 L73 29 L80 18 H128 L135 12 L141 22 L148 18 H220"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: reducedMotion ? 1 : 0.3, pathOffset: 0 }}
          animate={reducedMotion ? undefined : { pathLength: [0.35, 0.85, 0.35], pathOffset: [0, 0.45, 1] }}
          transition={reducedMotion ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>
    </div>
  );
}

export default function AuthLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotionPref();
  const isDesktop = useIsDesktop();

  const isRegister = location.pathname === '/register';
  const panelCopy = getPanelCopy(location.pathname);

  const panelTransition = reducedMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 165, damping: 24, mass: 0.92 };

  return (
    <div className="min-h-screen mc-royal-auth-bg relative flex flex-col justify-between overflow-x-hidden px-3 py-5 sm:px-6 sm:py-8">
      {/* Floating Glossy 3D Blue Spheres */}
      <ViewportSpheres />

      {/* Top Navigation Bar */}
      <header className="relative z-10 max-w-[1100px] w-full mx-auto flex items-center justify-between gap-4 pb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-blue-100 hover:text-white transition-colors px-3.5 py-1.5 rounded-full border border-white/20 bg-white/10 backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Platform Home
        </Link>

        <div className="hidden sm:inline-flex items-center gap-2 text-[11px] font-medium text-blue-100/90 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/10 backdrop-blur-md">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-200" aria-hidden="true" />
          <span>MediCloude • Intelligent Hospital Operations Platform</span>
        </div>
      </header>

      {/* Centered Large Rounded White Authentication Card */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 20, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-[1100px] w-full mx-auto my-auto rounded-[28px] sm:rounded-[34px] bg-white shadow-[0_32px_90px_-14px_rgba(3,12,48,0.72)] ring-1 ring-white/50 overflow-hidden"
      >
        <div className="relative flex flex-col lg:block lg:min-h-[650px]">
          {/* DESKTOP: Morphing Curved Royal Blue Welcome Panel */}
          {isDesktop && (
            <motion.aside
              aria-label="MediCloude Welcome Panel"
              initial={false}
              animate={{
                left: isRegister ? '56%' : '0%',
                borderTopLeftRadius: isRegister ? 148 : 34,
                borderBottomLeftRadius: isRegister ? 112 : 34,
                borderTopRightRadius: isRegister ? 34 : 148,
                borderBottomRightRadius: isRegister ? 34 : 112,
              }}
              transition={panelTransition}
              className="flex absolute top-0 bottom-0 w-[44%] z-20 mc-royal-panel-bg text-white flex-col justify-between p-9 xl:p-10 overflow-hidden shadow-[0_18px_50px_-12px_rgba(8,28,84,0.55)]"
            >
              <PanelSpheres />

              {/* Glass Highlight Rim */}
              <div
                className="pointer-events-none absolute inset-0 border border-white/20"
                style={{ borderRadius: 'inherit' }}
                aria-hidden="true"
              />

              {/* Top Brand */}
              <div className="relative z-10">
                <Link
                  to="/"
                  className="inline-block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl"
                >
                  <MediCloudeLogo variant="light" />
                </Link>
              </div>

              {/* Center Welcome Copy & Switch Action */}
              <div className="relative z-10 my-auto py-6">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={location.pathname}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, x: isRegister ? 20 : -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reducedMotion ? { opacity: 1 } : { opacity: 0, x: isRegister ? -20 : 20 }}
                    transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-5"
                  >
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold uppercase tracking-wider text-blue-50 backdrop-blur-md">
                      {panelCopy.eyebrow}
                    </span>

                    <div className="space-y-2.5">
                      <h2 className="text-3xl xl:text-[2.2rem] font-extrabold tracking-tight leading-tight text-white">
                        {panelCopy.title}
                      </h2>
                      <p className="text-sm xl:text-base text-blue-100/95 leading-relaxed max-w-xs">
                        {panelCopy.subtitle}
                      </p>
                    </div>

                    <HealthcarePulseAccent reducedMotion={reducedMotion} />

                    <div className="pt-2 space-y-2">
                      <p className="text-xs text-blue-100/85">{panelCopy.helperText}</p>
                      <motion.button
                        type="button"
                        whileHover={reducedMotion ? undefined : { scale: 1.03, y: -1 }}
                        whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                        onClick={() => navigate(panelCopy.ctaTo)}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border-2 border-white/80 bg-white/10 hover:bg-white hover:text-blue-700 text-white text-sm font-semibold backdrop-blur-md transition-colors shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <span>{panelCopy.ctaLabel}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </motion.button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Bottom Security Footer */}
              <div className="relative z-10 flex items-center justify-between text-[11px] text-blue-100/85 border-t border-white/15 pt-4">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Tenant-Isolated Vault
                </span>
                <span>Argon2id • Rotating JWT</span>
              </div>
            </motion.aside>
          )}

          {/* MOBILE & TABLET: Curved Blue Header Banner */}
          {!isDesktop && (
            <div className="relative mc-royal-panel-bg text-white px-6 pt-6 pb-11 overflow-hidden">
              <PanelSpheres />
              <div className="relative z-10 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <MediCloudeLogo variant="light" compact />
                  {(location.pathname === '/login' || location.pathname === '/register') && (
                    <button
                      type="button"
                      onClick={() => navigate(panelCopy.ctaTo)}
                      className="px-3.5 py-1.5 rounded-full border border-white/60 bg-white/15 text-xs font-semibold text-white hover:bg-white hover:text-blue-700 transition-colors shrink-0"
                    >
                      {panelCopy.ctaLabel}
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                    {panelCopy.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-100/90">{panelCopy.subtitle}</p>
                </div>
              </div>

              {/* Organic Curved Wave Divider */}
              <svg
                viewBox="0 0 1440 90"
                preserveAspectRatio="none"
                className="absolute bottom-0 left-0 w-full h-7 text-white fill-current pointer-events-none"
                aria-hidden="true"
              >
                <path d="M0,32 C360,92 1080,-10 1440,48 L1440,90 L0,90 Z" />
              </svg>
            </div>
          )}

          {/* FORM PANEL CONTAINER */}
          <motion.main
            initial={false}
            animate={{
              marginLeft: isDesktop ? (isRegister ? '0%' : '44%') : '0%',
            }}
            transition={panelTransition}
            className="w-full lg:w-[56%] bg-white text-slate-900 flex flex-col justify-center px-5 py-7 sm:px-9 sm:py-8 lg:px-11 lg:py-8 min-h-[520px] lg:min-h-[650px] relative z-10"
          >
            <div className="w-full max-w-[490px] mx-auto">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={location.pathname}
                  initial={
                    reducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, x: isRegister ? -24 : 24 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  exit={
                    reducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, x: isRegister ? 24 : -24 }
                  }
                  transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Outlet />
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.main>
        </div>
      </motion.div>

      {/* Footer */}
      <footer className="relative z-10 pt-4 text-center text-[11px] text-blue-100/80">
        © {new Date().getFullYear()} MediCloude – Intelligent Hospital Operations Platform • Smarter Healthcare. Connected Care.
      </footer>
    </div>
  );
}
