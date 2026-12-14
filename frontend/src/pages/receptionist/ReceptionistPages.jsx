import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, CalendarClock, Stethoscope, Users } from 'lucide-react';
import { doctorApi, opsApi } from '@/services/endpoints';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { DataTable } from '@/components/tables/DataTable';
import { Badge } from '@/components/ui/badge';
import { AppointmentsPanel, BedsAdmissionsPanel, PatientsPanel } from '@/components/dashboard/OperationalPanels';
import { BillingPanel } from '@/components/dashboard/OperationalPanels2';
import { formatCurrency } from '@/utils/cn';

export function ReceptionistDashboard() {
  const analyticsQuery = useQuery({ queryKey: ['hospital-analytics'], queryFn: () => opsApi.hospitalAnalytics() });
  const s = analyticsQuery.data?.data?.summary || {};

  return (
    <AppShell title="Front Desk & Reception">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Registered Patients" value={s.total_patients ?? 0} icon={Users} accent="cyan" />
          <StatCard title="Scheduled Visits" value={s.appointments_scheduled ?? 0} icon={CalendarClock} accent="violet" />
          <StatCard title="Available Beds" value={s.beds_available ?? 0} icon={BedDouble} accent="amber" />
          <StatCard title="Active Doctors" value={s.total_doctors ?? 0} icon={Stethoscope} accent="emerald" />
        </div>
        <AppointmentsPanel canBook canCheckIn />
      </div>
    </AppShell>
  );
}

export function ReceptionistPatientsPage() {
  return (
    <AppShell title="Patient Registration & Search">
      <PatientsPanel canCreate />
    </AppShell>
  );
}

export function ReceptionistAppointmentsPage() {
  return (
    <AppShell title="Appointment Booking & Check-In">
      <AppointmentsPanel canBook canCheckIn />
    </AppShell>
  );
}

export function ReceptionistDoctorsPage() {
  const docsQuery = useQuery({ queryKey: ['doctors'], queryFn: () => doctorApi.list({ per_page: 100 }) });
  return (
    <AppShell title="Doctor Availability">
      <DataTable
        columns={[
          { header: 'Doctor', accessor: 'full_name', render: (r) => <span className="font-medium">{r.full_name}</span> },
          { header: 'Department', accessor: 'department_name' },
          { header: 'Specialization', accessor: 'specialization' },
          { header: 'Consultation Fee', render: (r) => formatCurrency(r.consultation_fee) },
          { header: 'Status', render: (r) => <Badge variant={r.is_available ? 'success' : 'warning'}>{r.is_available ? 'Available' : 'Unavailable'}</Badge> },
        ]}
        data={docsQuery.data?.data || []}
      />
    </AppShell>
  );
}

export function ReceptionistBedsPage() {
  return (
    <AppShell title="Admissions & Bed Assignment">
      <BedsAdmissionsPanel />
    </AppShell>
  );
}

export function ReceptionistBillingPage() {
  return (
    <AppShell title="Front Desk Billing">
      <BillingPanel canCreateInvoice canRecordPayment />
    </AppShell>
  );
}
