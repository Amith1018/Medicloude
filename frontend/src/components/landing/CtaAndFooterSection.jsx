import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Building2, KeyRound, MailCheck, ShieldCheck, UserPlus } from 'lucide-react';
import MediCloudeLogo from '@/components/auth/MediCloudeLogo';
import { useReducedMotionPref } from '@/components/auth/motionUtils';
import { Dialog, DialogContent } from '@/components/ui/dialog';

export default function CtaAndFooterSection() {
  const reducedMotion = useReducedMotionPref();
  const [modalType, setModalType] = useState(null); // 'contact' | 'privacy' | 'terms' | null

  const scrollToSection = (e, id) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <>
      {/* CALL TO ACTION SECTION */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 bg-white">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.45 }}
          className="max-w-7xl mx-auto rounded-[34px] mc-royal-panel-bg text-white p-8 sm:p-14 relative overflow-hidden shadow-[0_30px_80px_-18px_rgba(8,28,84,0.58)]"
        >
          {/* Floating Glossy Spheres */}
          <motion.div
            aria-hidden="true"
            animate={reducedMotion ? undefined : { y: [0, 12, 0] }}
            transition={reducedMotion ? undefined : { duration: 10, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 mc-sphere-3d opacity-80"
          />
          <motion.div
            aria-hidden="true"
            animate={reducedMotion ? undefined : { y: [0, -10, 0] }}
            transition={reducedMotion ? undefined : { duration: 9, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -bottom-14 -left-10 w-36 h-36 mc-sphere-3d opacity-75"
          />

          <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-blue-50">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Smarter Healthcare. Connected Care.
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight leading-tight text-white">
              Ready to Build a Smarter Healthcare Experience?
            </h2>
            <p className="text-sm sm:text-base text-blue-100/95 max-w-2xl mx-auto leading-relaxed">
              Bring your hospital operations, healthcare teams and patient services together with MediCloude.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <Link
                to="/register"
                className="px-7 py-3.5 rounded-full bg-white text-blue-700 hover:bg-blue-50 font-semibold text-sm shadow-[0_16px_36px_-10px_rgba(4,16,56,0.55)] inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => setModalType('contact')}
                className="px-7 py-3.5 rounded-full border-2 border-white/80 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm backdrop-blur-md inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Contact Us</span>
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* FOOTER */}
      <footer id="contact" className="bg-slate-950 text-slate-300 pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-8">
            {/* Brand & Overview */}
            <div className="lg:col-span-4 space-y-4">
              <MediCloudeLogo variant="light" />
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
                MediCloude – Intelligent Hospital Operations Platform uniting multi-hospital administration, clinical care, diagnostics, pharmacy, billing, and patient access.
              </p>
            </div>

            {/* Platform Links */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Platform</h3>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li>
                  <a href="#home" onClick={(e) => scrollToSection(e, 'home')} className="hover:text-white transition-colors">
                    Platform Overview
                  </a>
                </li>
                <li>
                  <a href="#features" onClick={(e) => scrollToSection(e, 'features')} className="hover:text-white transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#solutions" onClick={(e) => scrollToSection(e, 'solutions')} className="hover:text-white transition-colors">
                    Solutions
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" onClick={(e) => scrollToSection(e, 'how-it-works')} className="hover:text-white transition-colors">
                    How It Works
                  </a>
                </li>
              </ul>
            </div>

            {/* Access & Onboarding */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Access &amp; Onboarding</h3>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li>
                  <Link to="/login" className="hover:text-white transition-colors">
                    Sign In to Workspace
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-white transition-colors">
                    Patient Registration
                  </Link>
                </li>
                <li>
                  <Link to="/accept-invitation" className="hover:text-white transition-colors">
                    Accept Staff Invitation
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className="hover:text-white transition-colors">
                    Account Recovery
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact & Legal */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">Contact &amp; Legal</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                For hospital tenant onboarding or staff access, connect with your Hospital Administrator or use the platform onboarding options.
              </p>
              <div className="flex flex-wrap gap-3 text-xs pt-1">
                <button
                  type="button"
                  onClick={() => setModalType('contact')}
                  className="text-sky-400 hover:text-sky-300 font-semibold transition-colors"
                >
                  Onboarding Guidance
                </button>
                <button
                  type="button"
                  onClick={() => setModalType('privacy')}
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setModalType('terms')}
                  className="text-slate-300 hover:text-white transition-colors"
                >
                  Terms and Conditions
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-800/90 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <p>© {new Date().getFullYear()} MediCloude – Intelligent Hospital Operations Platform. All rights reserved.</p>
            <p className="text-slate-500">Smarter Healthcare. Connected Care.</p>
          </div>
        </div>
      </footer>

      {/* INFO / LEGAL / CONTACT DIALOG */}
      <Dialog open={Boolean(modalType)} onOpenChange={(open) => !open && setModalType(null)}>
        <DialogContent
          className="bg-white text-slate-900 border-slate-200"
          title={
            modalType === 'contact'
              ? 'Connect with MediCloude'
              : modalType === 'privacy'
              ? 'MediCloude Privacy Policy'
              : 'MediCloude Terms and Conditions'
          }
          description={
            modalType === 'contact'
              ? 'Choose the appropriate onboarding or workspace access path.'
              : 'Platform data handling and acceptable workspace usage summary.'
          }
        >
          {modalType === 'contact' && (
            <div className="space-y-3 text-xs sm:text-sm text-slate-600">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start gap-3">
                <UserPlus className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Patients</p>
                  <p className="mt-0.5">
                    Create a patient account directly and verify your email via 6-digit OTP to schedule appointments across active hospitals.
                  </p>
                  <Link
                    to="/register"
                    onClick={() => setModalType(null)}
                    className="inline-block mt-1.5 text-blue-600 font-semibold hover:underline"
                  >
                    Go to Patient Registration →
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start gap-3">
                <KeyRound className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Doctors &amp; Hospital Staff</p>
                  <p className="mt-0.5">
                    Staff accounts are provisioned by your Hospital Admin via a single-use expiring invitation link.
                  </p>
                  <Link
                    to="/accept-invitation"
                    onClick={() => setModalType(null)}
                    className="inline-block mt-1.5 text-blue-600 font-semibold hover:underline"
                  >
                    Accept Staff Invitation →
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start gap-3">
                <Building2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Hospital Administrators</p>
                  <p className="mt-0.5">
                    Sign in to your authorized workspace to manage departments, beds, staff invitations, and settings.
                  </p>
                  <Link
                    to="/login"
                    onClick={() => setModalType(null)}
                    className="inline-block mt-1.5 text-blue-600 font-semibold hover:underline"
                  >
                    Sign In to Workspace →
                  </Link>
                </div>
              </div>
            </div>
          )}

          {modalType === 'privacy' && (
            <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p className="flex items-start gap-2">
                <MailCheck className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  MediCloude enforces strict hospital-level tenant isolation. Clinical consultations, prescriptions, and laboratory records are scoped to authorized roles and active memberships.
                </span>
              </p>
              <p>
                Cross-hospital patient record summaries are only accessible after explicit patient consent. Passwords are hashed using Argon2id and never stored or logged in plaintext.
              </p>
            </div>
          )}

          {modalType === 'terms' && (
            <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p>
                Access to MediCloude clinical and administrative portals is restricted to authorized individuals operating within their assigned role boundaries.
              </p>
              <p>
                All staff invitations and one-time verification codes are single-use and time-limited. Actions performed inside hospital workspaces are recorded in immutable audit logs.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
