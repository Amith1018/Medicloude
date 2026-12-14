import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, DollarSign, Receipt } from 'lucide-react';
import { opsApi } from '@/services/endpoints';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { BillingPanel } from '@/components/dashboard/OperationalPanels2';
import { formatCurrency } from '@/utils/cn';

export function AccountantDashboard() {
  const analyticsQuery = useQuery({ queryKey: ['hospital-analytics'], queryFn: () => opsApi.hospitalAnalytics() });
  const s = analyticsQuery.data?.data?.summary || {};

  return (
    <AppShell title="Finance & Revenue Management">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Total Billed" value={formatCurrency(s.total_billed)} icon={Receipt} accent="cyan" />
          <StatCard title="Total Collected" value={formatCurrency(s.total_collected)} icon={DollarSign} accent="emerald" />
          <StatCard title="Outstanding Balance" value={formatCurrency(s.outstanding_balance)} icon={CreditCard} accent="amber" />
        </div>
        <BillingPanel canCreateInvoice canRecordPayment />
      </div>
    </AppShell>
  );
}

export function AccountantInvoicesPage() {
  return (
    <AppShell title="Patient Invoices">
      <BillingPanel canCreateInvoice canRecordPayment />
    </AppShell>
  );
}

export function AccountantPaymentsPage() {
  return (
    <AppShell title="Payments & Receipts">
      <BillingPanel canRecordPayment />
    </AppShell>
  );
}
