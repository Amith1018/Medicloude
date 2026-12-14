import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, CalendarClock, FileText, Layers, MapPin } from 'lucide-react';
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const PLATFORM_PILLARS = [
  {
    title: 'Hospital Management',
    highlight: 'Multi-Tenant Architecture',
    desc: 'Unify departments, wards, staff roles, and hospital settings with clean tenant boundaries.',
    icon: Building2,
  },
  {
    title: 'Patient Records',
    highlight: 'Unified Clinical Profiles',
    desc: 'Organize demographics, allergies, consultations, prescriptions, and lab reports securely.',
    icon: FileText,
  },
  {
    title: 'Appointment Scheduling',
    highlight: 'Conflict-Free Booking',
    desc: 'Coordinate doctor schedules and patient bookings without double-booked time slots.',
    icon: CalendarClock,
  },
  {
    title: 'Integrated Operations',
    highlight: 'End-to-End Continuity',
    desc: 'Connect front desk, clinicians, diagnostic labs, pharmacy inventory, and billing seamlessly.',
    icon: Layers,
  },
];

function AnimatedCount({ target }) {
  const reducedMotion = useReducedMotionPref();
  const [count, setCount] = useState(reducedMotion ? target : 0);

  useEffect(() => {
    if (reducedMotion || target <= 0) {
      setCount(target);
      return undefined;
    }
    let frame;
    const duration = 650;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      setCount(Math.max(1, Math.round(progress * target)));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, reducedMotion]);

  return <span>{count}</span>;
}

export default function PlatformStatsSection({ hospitals = [] }) {
  const reducedMotion = useReducedMotionPref();

  return (
    <section className="relative bg-white py-14 sm:py-16 border-b border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PLATFORM_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                whileHover={reducedMotion ? undefined : { y: -4 }}
                className="rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white to-sky-50/45 p-6 shadow-[0_14px_34px_-18px_rgba(15,47,135,0.18)] transition-shadow hover:shadow-[0_20px_42px_-16px_rgba(37,99,235,0.22)]"
              >
                <div className="h-11 w-11 rounded-2xl bg-blue-600/10 border border-blue-200 text-blue-700 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  {pillar.highlight}
                </p>
                <h2 className="text-base font-bold text-slate-900 mt-1">{pillar.title}</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                  {pillar.desc}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Verified Live Hospital Directory Strip (only when real backend hospitals are returned) */}
        {hospitals.length > 0 && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4 }}
            className="rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-50/90 via-white to-sky-50/90 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
          >
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Connected Hospitals (<AnimatedCount target={hospitals.length} />)
              </div>
              <p className="text-sm text-slate-600">
                Active healthcare facilities available for patient appointment booking on MediCloude.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {hospitals.slice(0, 6).map((h) => (
                <div
                  key={h.id}
                  className="inline-flex items-center gap-2 rounded-2xl bg-white border border-blue-100 px-3.5 py-2 shadow-sm text-xs"
                >
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-mono font-semibold text-[10px]">
                    {h.code}
                  </span>
                  <span className="font-semibold text-slate-900">{h.name}</span>
                  {(h.city || h.state) && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-slate-500">
                      <MapPin className="h-3 w-3 text-blue-500" aria-hidden="true" />
                      {[h.city, h.state].filter(Boolean).join(', ')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
