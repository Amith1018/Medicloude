import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  Pill,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useReducedMotionPref } from '@/components/auth/motionUtils';
import { cn } from '@/utils/cn';

const ROLE_SOLUTIONS = [
  {
    id: 'SUPER_ADMIN',
    title: 'Super Admin',
    icon: ShieldCheck,
    summary: 'Govern multi-hospital onboarding, subscriptions, and platform-wide audit telemetry.',
    benefits: [
      'Onboard and verify hospital tenants cleanly',
      'Manage platform settings and subscription tiers',
      'Review cross-platform operational audit logs',
    ],
  },
  {
    id: 'HOSPITAL_ADMIN',
    title: 'Hospital Admin',
    icon: Building2,
    summary: 'Orchestrate departments, invite staff securely, and oversee hospital capacity.',
    benefits: [
      'Issue single-use role invitations for hospital staff',
      'Configure departments, beds, and hospital profiles',
      'Monitor live hospital operational analytics',
    ],
  },
  {
    id: 'DOCTOR',
    title: 'Doctors',
    icon: Stethoscope,
    summary: 'Conduct confidential consultations, write digital prescriptions, and order lab tests.',
    benefits: [
      'View daily appointment queues and patient history',
      'Document clinical findings and diagnoses securely',
      'Send medication orders directly to pharmacy',
    ],
  },
  {
    id: 'RECEPTIONIST',
    title: 'Receptionists',
    icon: CalendarClock,
    summary: 'Manage front-desk check-ins, conflict-free scheduling, and ward bed assignments.',
    benefits: [
      'Register walk-in patients and verify profiles',
      'Book and reschedule appointments by doctor availability',
      'Coordinate inpatient bed admissions and discharges',
    ],
  },
  {
    id: 'LAB_TECHNICIAN',
    title: 'Laboratory Technicians',
    icon: FlaskConical,
    summary: 'Track diagnostic test queues, sample collection, and encrypted report delivery.',
    benefits: [
      'Update sample status from collection to completion',
      'Record structured diagnostic findings & abnormal flags',
      'Publish verified lab reports to doctors and patients',
    ],
  },
  {
    id: 'PHARMACIST',
    title: 'Pharmacists',
    icon: Pill,
    summary: 'Verify active prescriptions, dispense medication safely, and track stock levels.',
    benefits: [
      'Review doctor-issued prescriptions accurately',
      'Deduct batch stock atomically upon dispensing',
      'Monitor low-stock and expiry alerts proactively',
    ],
  },
  {
    id: 'ACCOUNTANT',
    title: 'Accountants',
    icon: CreditCard,
    summary: 'Generate itemized hospital invoices, record payments, and issue receipts.',
    benefits: [
      'Build transparent consultation, lab, and bed bills',
      'Track partial or full payment settlements',
      'Maintain clean financial audit trails per hospital',
    ],
  },
  {
    id: 'PATIENT',
    title: 'Patients',
    icon: Users,
    summary: 'Book appointments across active hospitals and access prescriptions, reports, and bills.',
    benefits: [
      'Self-register securely with email OTP verification',
      'Choose any active hospital when scheduling visits',
      'View prescriptions, lab results, and payment receipts',
    ],
  },
];

export default function SolutionsSection() {
  const reducedMotion = useReducedMotionPref();
  const [selectedId, setSelectedId] = useState('HOSPITAL_ADMIN');
  const activeRole = ROLE_SOLUTIONS.find((r) => r.id === selectedId) || ROLE_SOLUTIONS[0];
  const ActiveIcon = activeRole.icon;

  return (
    <section id="solutions" className="py-16 sm:py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="text-center max-w-2xl mx-auto space-y-3"
        >
          <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
            Role-Based Solutions
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Designed for Every Healthcare Professional
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Dedicated portals give each healthcare persona the exact tools they need without clutter or unauthorized access.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Role Cards Grid */}
          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-4">
            {ROLE_SOLUTIONS.map((role, index) => {
              const Icon = role.icon;
              const isSelected = role.id === selectedId;
              return (
                <motion.button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedId(role.id)}
                  onMouseEnter={() => setSelectedId(role.id)}
                  initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.35, delay: index * 0.04 }}
                  whileHover={reducedMotion ? undefined : { y: -3 }}
                  className={cn(
                    'text-left rounded-3xl border p-5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 shadow-[0_18px_38px_-16px_rgba(37,99,235,0.28)]'
                      : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50/60'
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={cn(
                        'h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors',
                        isSelected
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-blue-50 text-blue-700 border border-blue-100'
                      )}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h3 className="text-sm font-bold text-slate-900">{role.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{role.summary}</p>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Focused Role Benefits Panel */}
          <motion.aside
            key={activeRole.id}
            initial={reducedMotion ? false : { opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
            aria-live="polite"
            className="lg:col-span-4 rounded-3xl mc-royal-panel-bg text-white p-7 shadow-[0_24px_60px_-16px_rgba(8,28,84,0.5)] lg:sticky lg:top-24 space-y-5 overflow-hidden relative"
          >
            <div className="flex items-center gap-3 relative z-10">
              <div className="h-12 w-12 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center">
                <ActiveIcon className="h-6 w-6 text-white" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-100">
                  Focused Workspace
                </p>
                <h3 className="text-xl font-extrabold text-white">{activeRole.title}</h3>
              </div>
            </div>

            <p className="text-sm text-blue-100/95 leading-relaxed relative z-10">
              {activeRole.summary}
            </p>

            <div className="space-y-2.5 pt-2 border-t border-white/15 relative z-10">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-100">
                Key Platform Benefits
              </p>
              <ul className="space-y-2.5">
                {activeRole.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2.5 text-xs sm:text-sm text-white">
                    <CheckCircle2 className="h-4 w-4 text-sky-200 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.aside>
        </div>
      </div>
    </section>
  );
}
