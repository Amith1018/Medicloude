import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  HeartPulse,
  Sparkles,
  Stethoscope,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const HERO_SPHERES = [
  { className: 'w-44 h-44 -top-10 -left-10 opacity-75', y: [0, 16, 0], x: [0, 8, 0], duration: 13 },
  { className: 'w-28 h-28 top-24 right-[6%] opacity-80', y: [0, -14, 0], x: [0, -10, 0], duration: 11 },
  { className: 'w-20 h-20 bottom-28 left-[8%] opacity-70', y: [0, -12, 0], x: [0, 10, 0], duration: 10 },
  { className: 'w-52 h-52 -bottom-16 right-[-3rem] opacity-75', y: [0, 14, 0], x: [0, -8, 0], duration: 15 },
];

const DEMO_BARS = [42, 64, 58, 79, 72, 91, 86];

export default function HeroSection({ hospitalsCount = 0 }) {
  const reducedMotion = useReducedMotionPref();

  const scrollToFeatures = () => {
    const el = document.getElementById('features');
    if (el) {
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="home"
      className="relative mc-royal-auth-bg text-white pt-28 pb-24 sm:pt-32 sm:pb-32 overflow-hidden"
    >
      {/* Floating Glossy 3D Blue Spheres */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {HERO_SPHERES.map((s, idx) => (
          <motion.div
            key={idx}
            className={`absolute mc-sphere-3d ${s.className}`}
            animate={reducedMotion ? undefined : { y: s.y, x: s.x }}
            transition={
              reducedMotion
                ? undefined
                : { duration: s.duration, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }
            }
          >
            <span className="absolute top-[14%] left-[18%] w-[28%] h-[18%] rounded-full bg-white/65 blur-[1px] -rotate-12" />
          </motion.div>
        ))}
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
        {/* LEFT SIDE: Copy & Actions */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-[11px] font-bold tracking-[0.14em] uppercase text-blue-50">
            <Sparkles className="h-3.5 w-3.5 text-sky-200" aria-hidden="true" />
            INTELLIGENT HOSPITAL MANAGEMENT
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight leading-[1.09] text-white">
            Transform Healthcare Management with One Intelligent Platform.
          </h1>

          <p className="text-base sm:text-lg text-blue-100/95 max-w-xl leading-relaxed">
            Connect hospitals, doctors, healthcare teams and patients through one secure, intelligent
            and integrated healthcare management platform.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <motion.button
              type="button"
              whileHover={reducedMotion ? undefined : { y: -2 }}
              whileTap={reducedMotion ? undefined : { scale: 0.98 }}
              onClick={scrollToFeatures}
              className="px-6 py-3.5 rounded-full bg-white text-blue-700 hover:bg-blue-50 font-semibold text-sm shadow-[0_16px_36px_-10px_rgba(4,16,56,0.55)] inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Explore Platform</span>
              <Activity className="h-4 w-4" aria-hidden="true" />
            </motion.button>

            <motion.div
              whileHover={reducedMotion ? undefined : { y: -2 }}
              whileTap={reducedMotion ? undefined : { scale: 0.98 }}
            >
              <Link
                to="/register"
                className="px-6 py-3.5 rounded-full border-2 border-white/75 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm backdrop-blur-md inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-blue-100/90">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4 text-sky-200 shrink-0" aria-hidden="true" />
              One platform. Connected healthcare. Better experiences.
            </span>
            {hospitalsCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-semibold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                {hospitalsCount} Active Hospital{hospitalsCount > 1 ? 's' : ''} Online
              </span>
            )}
          </div>
        </motion.div>

        {/* RIGHT SIDE: 3D Floating Healthcare Dashboard Illustration */}
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 relative"
        >
          {/* Ambient Blue Glow */}
          <div
            className="pointer-events-none absolute -inset-6 rounded-[40px] bg-sky-400/25 blur-3xl"
            aria-hidden="true"
          />

          <motion.div
            animate={reducedMotion ? undefined : { y: [0, -8, 0] }}
            transition={
              reducedMotion ? undefined : { duration: 7, repeat: Infinity, ease: 'easeInOut' }
            }
            className="relative rounded-[28px] bg-white/95 backdrop-blur-xl text-slate-900 p-4 sm:p-5 shadow-[0_32px_80px_-16px_rgba(4,16,56,0.65)] ring-1 ring-white/60"
          >
            {/* Top Window Bar */}
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                  <HeartPulse className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-none">
                    MediCloude Operations Hub
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Interactive Product Illustration (Sample Data)
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-semibold text-blue-700">
                Demo View
              </span>
            </div>

            {/* Dashboard Grid Preview */}
            <div className="grid grid-cols-12 gap-3 pt-4">
              {/* Appointment Statistics */}
              <div className="col-span-12 sm:col-span-7 rounded-2xl bg-slate-50 border border-slate-100 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <CalendarCheck2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    Appointment Statistics
                  </span>
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Slot Synced
                  </span>
                </div>

                {/* Bar Chart Visual */}
                <div className="flex items-end gap-1.5 h-20 pt-2" aria-hidden="true">
                  {DEMO_BARS.map((height, i) => (
                    <motion.div
                      key={i}
                      initial={reducedMotion ? false : { height: 0 }}
                      animate={{ height: `${height}%` }}
                      transition={{ duration: 0.6, delay: 0.15 + i * 0.05 }}
                      className="flex-1 rounded-t-md bg-gradient-to-t from-blue-600 to-sky-400"
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Mon – Sun Schedule Flow</span>
                  <span className="font-semibold text-blue-700">Zero Double-Booking</span>
                </div>
              </div>

              {/* Doctor Availability */}
              <div className="col-span-12 sm:col-span-5 rounded-2xl bg-blue-50/75 border border-blue-100 p-3.5 space-y-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Stethoscope className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  Doctor Availability
                </span>
                <div className="space-y-2 text-[11px]">
                  {[
                    { dept: 'Cardiology', status: 'Available', dot: 'bg-emerald-500' },
                    { dept: 'General Med', status: 'In Clinic', dot: 'bg-blue-500' },
                    { dept: 'Orthopedics', status: 'Slots Open', dot: 'bg-emerald-500' },
                  ].map((doc) => (
                    <div
                      key={doc.dept}
                      className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 border border-blue-100/80"
                    >
                      <span className="font-medium text-slate-700">{doc.dept}</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                        <span className={`h-1.5 w-1.5 rounded-full ${doc.dot}`} />
                        {doc.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Patient Overview */}
              <div className="col-span-12 sm:col-span-6 rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Users className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    Patient Overview
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">Sample</span>
                </div>
                <div className="space-y-1.5 text-[11px] text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Outpatient Check-In</span>
                    <span className="font-semibold text-slate-900">Active Queue</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Lab &amp; Prescriptions</span>
                    <span className="font-semibold text-blue-700">Unified Profile</span>
                  </div>
                </div>
              </div>

              {/* Hospital Analytics */}
              <div className="col-span-12 sm:col-span-6 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white p-3.5 shadow-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <TrendingUp className="h-3.5 w-3.5 text-sky-200" aria-hidden="true" />
                    Hospital Analytics
                  </span>
                  <span className="text-[10px] text-blue-100">Live Sync</span>
                </div>
                <p className="text-xs text-blue-100 leading-relaxed">
                  Unified admissions, diagnostic turnaround &amp; billing status in one view.
                </p>
              </div>
            </div>
          </motion.div>

          {/* Floating Mini Medical Card Accent (Desktop/Tablet) */}
          <motion.div
            animate={reducedMotion ? undefined : { y: [0, 8, 0] }}
            transition={
              reducedMotion ? undefined : { duration: 5.5, repeat: Infinity, ease: 'easeInOut' }
            }
            className="hidden sm:flex items-center gap-2.5 absolute -bottom-5 -left-5 rounded-2xl bg-white text-slate-900 px-4 py-2.5 shadow-[0_18px_40px_-10px_rgba(8,28,84,0.45)] border border-blue-100"
          >
            <div className="h-8 w-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="text-xs">
              <p className="font-bold text-slate-900 leading-tight">8 Role Portals</p>
              <p className="text-[10px] text-slate-500">Strict Tenant Isolation</p>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Organic Curved White Wave Divider into Content */}
      <svg
        viewBox="0 0 1440 96"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-full h-12 sm:h-16 text-white fill-current pointer-events-none"
        aria-hidden="true"
      >
        <path d="M0,36 C360,96 1080,0 1440,56 L1440,96 L0,96 Z" />
      </svg>
    </section>
  );
}
