import React from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  Database,
  FileCheck2,
  KeyRound,
  Lock,
  Network,
  Shield,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const SECURITY_CONTROLS = [
  {
    title: 'Role-based access control',
    desc: 'Every API request is authorized against the user’s verified clinical or administrative role.',
    icon: ShieldCheck,
  },
  {
    title: 'Secure authentication',
    desc: 'Argon2id password hashing, rotating JWTs, and single-use expiring OTP verification.',
    icon: KeyRound,
  },
  {
    title: 'Hospital-level data isolation',
    desc: 'Strict tenant boundaries prevent cross-hospital data exposure across all endpoints.',
    icon: Database,
  },
  {
    title: 'Protected patient information',
    desc: 'Confidential clinical notes and cross-hospital summaries require explicit patient consent.',
    icon: Lock,
  },
  {
    title: 'Secure API communication',
    desc: 'CSRF protection, strict CORS origins, and scoped rate throttling safeguard endpoints.',
    icon: Network,
  },
  {
    title: 'Audit logging',
    desc: 'Immutable operational audit trails record authentication and sensitive clinical actions.',
    icon: FileCheck2,
  },
  {
    title: 'Controlled staff invitations',
    desc: 'Privileged roles are assigned exclusively via expiring single-use admin invitations.',
    icon: UserCheck,
  },
];

export default function SecuritySection() {
  const reducedMotion = useReducedMotionPref();

  return (
    <section id="about" className="py-16 sm:py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* LEFT: Security Architecture Illustration */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-5"
        >
          <div className="relative rounded-[32px] mc-royal-panel-bg text-white p-7 sm:p-9 shadow-[0_28px_70px_-16px_rgba(8,28,84,0.52)] overflow-hidden">
            {/* Soft Background Spheres */}
            <div
              className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 mc-sphere-3d opacity-70"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-10 -left-10 w-28 h-28 mc-sphere-3d opacity-60"
              aria-hidden="true"
            />

            <div className="relative z-10 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold uppercase tracking-wider text-blue-50">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Zero-Trust Architecture
              </div>

              {/* Central Shield Visual */}
              <div className="rounded-3xl border border-white/20 bg-white/10 backdrop-blur-md p-6 flex flex-col items-center text-center space-y-4">
                <motion.div
                  animate={reducedMotion ? undefined : { scale: [1, 1.04, 1] }}
                  transition={reducedMotion ? undefined : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-20 w-20 rounded-3xl bg-white text-blue-700 flex items-center justify-center shadow-[0_18px_38px_-10px_rgba(4,16,56,0.5)]"
                >
                  <ShieldCheck className="h-10 w-10" aria-hidden="true" />
                </motion.div>
                <div className="space-y-1">
                  <p className="text-base font-bold text-white">Multi-Tenant Security Guard</p>
                  <p className="text-xs text-blue-100/90 leading-relaxed">
                    Every session verifies token integrity, active hospital membership, and role permissions before returning records.
                  </p>
                </div>
              </div>

              {/* Verification Layers */}
              <div className="space-y-2.5 text-xs">
                {[
                  { label: 'JWT + Active Session Revocation', status: 'Enforced' },
                  { label: 'Argon2id Credential Hashing', status: 'Active' },
                  { label: 'Hospital Tenant Boundary Check', status: 'Isolated' },
                ].map((layer) => (
                  <div
                    key={layer.label}
                    className="flex items-center justify-between rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5"
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-white">
                      <Activity className="h-3.5 w-3.5 text-sky-200" aria-hidden="true" />
                      {layer.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/35 text-emerald-100 text-[10px] font-bold">
                      {layer.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* RIGHT: Security Controls List */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, x: 20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="space-y-3">
            <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
              Security &amp; Reliability
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Security at the Core of Connected Healthcare
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Built from the ground up with defensive authentication, tenant isolation, and traceable operations across every hospital workspace.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            {SECURITY_CONTROLS.map((ctrl) => {
              const Icon = ctrl.icon;
              return (
                <div
                  key={ctrl.title}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 hover:border-blue-200 hover:bg-blue-50/35 transition-colors flex items-start gap-3"
                >
                  <div className="h-9 w-9 rounded-xl bg-blue-600/10 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{ctrl.title}</span>
                      <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{ctrl.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
