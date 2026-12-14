import React from 'react';
import { motion } from 'framer-motion';
import { Building2, HeartHandshake, Stethoscope, UserCheck } from 'lucide-react';
import { useReducedMotionPref } from '@/components/auth/motionUtils';

const STEPS = [
  {
    num: '01',
    title: 'Register Your Hospital',
    desc: 'Set up your hospital tenant workspace with verified registration details, wards, and departments.',
    icon: Building2,
  },
  {
    num: '02',
    title: 'Configure Your Healthcare Team',
    desc: 'Issue single-use encrypted invitations so doctors, receptionists, lab technicians, pharmacists, and accountants activate securely.',
    icon: UserCheck,
  },
  {
    num: '03',
    title: 'Manage Hospital Operations',
    desc: 'Coordinate doctor schedules, consultations, inpatient beds, diagnostics, pharmacy stock, and billing in one place.',
    icon: Stethoscope,
  },
  {
    num: '04',
    title: 'Connect with Patients',
    desc: 'Empower patients to register, book appointments across active hospitals, and review reports and receipts.',
    icon: HeartHandshake,
  },
];

export default function HowItWorksSection() {
  const reducedMotion = useReducedMotionPref();

  return (
    <section id="how-it-works" className="py-16 sm:py-24 bg-gradient-to-b from-sky-50/60 via-white to-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="text-center max-w-2xl mx-auto space-y-3"
        >
          <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
            How It Works
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            From Onboarding to Connected Patient Care
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            A structured four-step workflow designed to launch your digital hospital operations smoothly.
          </p>
        </motion.div>

        {/* Desktop Horizontal Timeline + Mobile Vertical Timeline */}
        <div className="relative">
          {/* Desktop Connecting Line */}
          <div
            className="hidden lg:block absolute top-11 left-[12%] right-[12%] h-1 rounded-full bg-blue-100 overflow-hidden"
            aria-hidden="true"
          >
            <motion.div
              initial={reducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'left center' }}
              className="h-full w-full bg-gradient-to-r from-blue-500 via-blue-600 to-sky-500"
            />
          </div>

          {/* Mobile Vertical Connecting Line */}
          <div
            className="lg:hidden absolute top-6 bottom-6 left-7 w-0.5 bg-gradient-to-b from-blue-600 via-blue-400 to-sky-300"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 lg:gap-5 relative z-10">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={step.num}
                  initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  className="flex lg:flex-col items-start lg:items-center lg:text-center gap-4 lg:gap-5"
                >
                  {/* Step Badge & Icon */}
                  <div className="relative shrink-0">
                    <div className="h-14 w-14 lg:h-[88px] lg:w-[88px] rounded-2xl lg:rounded-3xl bg-white border-2 border-blue-200 shadow-[0_14px_30px_-12px_rgba(37,99,235,0.28)] flex items-center justify-center">
                      <Icon className="h-6 w-6 lg:h-8 lg:w-8 text-blue-700" aria-hidden="true" />
                    </div>
                    <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-blue-600 text-white font-mono text-[11px] font-bold shadow-md">
                      {step.num}
                    </span>
                  </div>

                  {/* Step Card */}
                  <div className="flex-1 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_28px_-16px_rgba(15,47,135,0.12)]">
                    <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                      {step.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
