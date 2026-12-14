import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, FlaskConical } from 'lucide-react';
import { labApi } from '@/services/endpoints';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { LaboratoryPanel } from '@/components/dashboard/OperationalPanels2';

export function LaboratoryDashboard() {
  const testsQuery = useQuery({ queryKey: ['lab-tests'], queryFn: () => labApi.listTests({ per_page: 100 }) });
  const tests = testsQuery.data?.data || [];
  const pending = tests.filter((t) => t.status !== 'COMPLETED').length;
  const completed = tests.filter((t) => t.status === 'COMPLETED').length;

  return (
    <AppShell title="Laboratory Operations">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Total Lab Orders" value={tests.length} icon={FlaskConical} accent="cyan" />
          <StatCard title="Pending Queue" value={pending} icon={Clock} accent="amber" />
          <StatCard title="Completed Reports" value={completed} icon={CheckCircle2} accent="emerald" />
        </div>
        <LaboratoryPanel canProcess />
      </div>
    </AppShell>
  );
}

export function LaboratoryTestsPage() {
  return (
    <AppShell title="Test Orders & Result Entry">
      <LaboratoryPanel canProcess />
    </AppShell>
  );
}

export function LaboratoryReportsPage() {
  return (
    <AppShell title="Completed Laboratory Reports">
      <LaboratoryPanel canProcess />
    </AppShell>
  );
}
