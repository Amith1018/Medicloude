import React from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  CalendarCheck2,
  FlaskConical,
  Pill,
  Receipt,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const FEATURES = [
  {
    title: 'Hospital Management',
    icon: Building2,
    bullets: ['Centralized hospital administration.', 'Department and staff management.'],
  },
  {
    title: 'Patient Management',
    icon: Users,
    bullets: ['Patient registration and profiles.', 'Secure patient information.'],
  },
  {
    title: 'Appointment Management',
    icon: CalendarCheck2,
    bullets: ['Doctor availability.', 'Appointment booking and scheduling.'],
  },
  {
    title: 'Doctor Management',
    icon: Stethoscope,
    bullets: ['Doctor profiles and schedules.', 'Consultation workflow.'],
  },
  {
    title: 'Laboratory Management',
    icon: FlaskConical,
    bullets: ['Test requests.', 'Laboratory results and reports.'],
  },
  {
    title: 'Pharmacy Management',
    icon: Pill,
    bullets: ['Medicine inventory.', 'Prescription-based dispensing.'],
  },
  {
    title: 'Billing and Payments',
    icon: Receipt,
    bullets: ['Invoice management.', 'Payment tracking and receipts.'],
  },
  {
    title: 'Analytics Dashboard',
    icon: BarChart3,
    bullets: ['Operational insights.', 'Hospital performance reports.'],
  },
];

export default function FeaturesSection() {
  const reducedMotion = useReducedMotionPref();

  return (
    <section id="features" className="py-16 sm:py-24 bg-gradient-to-b from-white via-sky-50/45 to-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="text-center max-w-2xl mx-auto space-y-3"
        >
          <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
            Platform Capabilities
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Everything Your Hospital Needs. One Platform.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Purpose-built clinical and operational modules that work together in real time across every department.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.article
                key={feature.title}
                initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: index * 0.05 }}
                whileHover={reducedMotion ? undefined : { y: -5 }}
                className="group rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_14px_34px_-18px_rgba(15,47,135,0.14)] hover:border-blue-300 hover:shadow-[0_24px_48px_-18px_rgba(37,99,235,0.25)] transition-all"
              >
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(37,99,235,0.55)] group-hover:scale-105 transition-transform mb-5">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2.5">{feature.title}</h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600">
                  {feature.bullets.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
