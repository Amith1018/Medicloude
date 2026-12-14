import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BedDouble,
  Building2,
  CalendarClock,
  ClipboardList,
  FlaskConical,
  Receipt,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useReducedMotionPref } from '@/components/auth/motionUtils';
import { cn } from '@/utils/cn';

const DASHBOARD_TABS = [
  {
    id: 'hospital-admin',
    label: 'Hospital Admin Dashboard',
    shortLabel: 'Hospital Admin',
    icon: Building2,
    headline: 'Hospital Operations & Resource Overview',
    subtitle: 'Centralized view of departments, staff invitations, inpatient beds, and hospital performance.',
    metrics: [
      { label: 'Active Departments', value: '12 Units (Demo)' },
      { label: 'Bed Occupancy', value: '74% Capacity (Demo)' },
      { label: 'Staff Onboarding', value: 'Single-Use Invites' },
    ],
    rows: [
      { left: 'Cardiology Department', middle: 'Morning & Evening Rounds', right: 'Operational' },
      { left: 'Diagnostic Laboratory', middle: 'Sample & Report Queue', right: 'Synced' },
      { left: 'Pharmacy Inventory', middle: 'Batch & Reorder Alerts', right: 'Monitored' },
    ],
  },
  {
    id: 'doctor',
    label: 'Doctor Dashboard',
    shortLabel: 'Doctor',
    icon: Stethoscope,
    headline: 'Clinical Schedule & Consultation Workspace',
    subtitle: 'Manage daily patient queues, confidential consultation notes, prescriptions, and lab orders.',
    metrics: [
      { label: 'Scheduled Visits', value: '14 Slots (Demo)' },
      { label: 'Consultation Notes', value: 'Role-Restricted' },
      { label: 'E-Prescriptions', value: 'Linked to Pharmacy' },
    ],
    rows: [
      { left: '09:30 AM – Follow-up Review', middle: 'Vitals & History Ready', right: 'In Queue' },
      { left: '10:00 AM – Cardiology Consult', middle: 'Lab Order Requested', right: 'Active' },
      { left: '10:30 AM – Wellness Check', middle: 'Slot Confirmed', right: 'Scheduled' },
    ],
  },
  {
    id: 'receptionist',
    label: 'Receptionist Dashboard',
    shortLabel: 'Receptionist',
    icon: CalendarClock,
    headline: 'Front Desk Check-In & Bed Coordination',
    subtitle: 'Verify doctor slot availability, check in arriving patients, and coordinate ward admissions.',
    metrics: [
      { label: 'Slot Conflict Guard', value: 'Atomic Locking' },
      { label: 'Available ICU / Ward', value: '8 Beds Open (Demo)' },
      { label: 'Front Desk Billing', value: 'Instant Invoices' },
    ],
    rows: [
      { left: 'Outpatient Check-In Desk', middle: 'Doctor Availability Verified', right: 'Ready' },
      { left: 'Ward A – Bed Assignment', middle: 'Admission Workflow', right: 'Available' },
      { left: 'Appointment Rescheduling', middle: 'Calendar Synced', right: 'Zero Conflict' },
    ],
  },
  {
    id: 'patient',
    label: 'Patient Dashboard',
    shortLabel: 'Patient',
    icon: Users,
    headline: 'Personal Health & Multi-Hospital Portal',
    subtitle: 'Choose any active hospital when booking appointments and view prescriptions, lab reports, and bills.',
    metrics: [
      { label: 'Upcoming Visits', value: '2 Booked (Demo)' },
      { label: 'Diagnostic Reports', value: 'Encrypted Downloads' },
      { label: 'Prescriptions & Bills', value: 'Unified History' },
    ],
    rows: [
      { left: 'Select Active Hospital', middle: 'Browse Available Doctors', right: 'Book Slot' },
      { left: 'Released Lab Reports', middle: 'Structured Results View', right: 'Available' },
      { left: 'Billing & Payment Receipts', middle: 'Itemized Statement', right: 'Recorded' },
    ],
  },
];

export default function DashboardPreviewSection() {
  const reducedMotion = useReducedMotionPref();
  const [activeTabId, setActiveTabId] = useState(DASHBOARD_TABS[0].id);

  const activeTab = DASHBOARD_TABS.find((t) => t.id === activeTabId) || DASHBOARD_TABS[0];
  const ActiveIcon = activeTab.icon;

  return (
    <section
      id="preview"
      className="py-16 sm:py-24 bg-gradient-to-b from-white via-blue-50/45 to-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="text-center max-w-2xl mx-auto space-y-3"
        >
          <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-bold uppercase tracking-wider text-blue-700">
            Product Showcase
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Interactive Role Dashboard Previews
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Explore how each MediCloude workspace adapts to its clinical or operational role. All preview metrics below use clearly labeled sample demonstration data.
          </p>
        </motion.div>

        {/* Tab Selector */}
        <div
          role="tablist"
          aria-label="Dashboard role previews"
          className="flex flex-wrap items-center justify-center gap-2.5"
        >
          {DASHBOARD_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveTabId(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600',
                  selected
                    ? 'mc-royal-btn shadow-lg'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-700'
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Showcase Card */}
        <div className="max-w-5xl mx-auto rounded-[32px] border border-blue-100 bg-white shadow-[0_28px_72px_-20px_rgba(8,28,84,0.22)] overflow-hidden">
          {/* Mock Window Chrome */}
          <div className="bg-slate-50 border-b border-slate-200/80 px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              </div>
              <span className="text-xs font-semibold text-slate-700">
                MediCloude Workspace Preview
              </span>
            </div>
            <span className="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-700">
              Demonstration Data • Sample Preview
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab.id}
              role="tabpanel"
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
              transition={{ duration: reducedMotion ? 0 : 0.25 }}
              className="p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white flex items-center justify-center shrink-0 shadow-md">
                    <ActiveIcon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-slate-900">
                      {activeTab.headline}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">{activeTab.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Activity className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  <span>{activeTab.shortLabel} View</span>
                </div>
              </div>

              {/* 3 Metrics */}
              <div className="grid sm:grid-cols-3 gap-4">
                {activeTab.metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-50/70 to-white p-4"
                  >
                    <p className="text-xs font-medium text-slate-500">{m.label}</p>
                    <p className="text-base sm:text-lg font-bold text-slate-900 mt-1">{m.value}</p>
                  </div>
                ))}
              </div>

              {/* Sample Operational Rows */}
              <div className="rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
                {activeTab.rows.map((row) => (
                  <div
                    key={row.left}
                    className="px-4 py-3.5 bg-white flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <span className="font-semibold text-slate-900 inline-flex items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                      {row.left}
                    </span>
                    <span className="text-slate-600">{row.middle}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold">
                      {row.right}
                    </span>
                  </div>
                ))}
              </div>

              {/* Quick Module Icons Legend */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px] text-slate-500">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1">
                    <BedDouble className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" /> Beds &amp; Wards
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FlaskConical className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" /> Diagnostics
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Receipt className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" /> Billing
                  </span>
                </div>
                <span>Static demonstration layout — live workspaces require authenticated sign-in.</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
