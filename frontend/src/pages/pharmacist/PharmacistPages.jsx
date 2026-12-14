import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ClipboardList, Pill } from 'lucide-react';
import { pharmacyApi } from '@/services/endpoints';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { DataTable } from '@/components/tables/DataTable';
import { PharmacyPanel } from '@/components/dashboard/OperationalPanels2';
import { formatDateTime } from '@/utils/cn';

export function PharmacistDashboard() {
  const medsQuery = useQuery({ queryKey: ['medicines'], queryFn: () => pharmacyApi.listMedicines({ per_page: 100 }) });
  const rxQuery = useQuery({ queryKey: ['prescriptions'], queryFn: () => pharmacyApi.listPrescriptions({ per_page: 100 }) });

  const meds = medsQuery.data?.data || [];
  const lowStock = meds.filter((m) => m.is_low_stock).length;
  const pendingRx = (rxQuery.data?.data || []).filter((r) => r.status !== 'DISPENSED').length;

  return (
    <AppShell title="Pharmacy & Inventory Desk">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Medicine SKUs" value={meds.length} icon={Pill} accent="cyan" />
          <StatCard title="Low Stock Alerts" value={lowStock} icon={AlertTriangle} accent="rose" />
          <StatCard title="Pending Prescriptions" value={pendingRx} icon={ClipboardList} accent="violet" />
        </div>
        <PharmacyPanel canManageStock canDispense />
      </div>
    </AppShell>
  );
}

export function PharmacistPrescriptionsPage() {
  return (
    <AppShell title="Dispense Prescriptions">
      <PharmacyPanel canDispense />
    </AppShell>
  );
}

export function PharmacistInventoryPage() {
  return (
    <AppShell title="Medicine Inventory & Expiry">
      <PharmacyPanel canManageStock />
    </AppShell>
  );
}

export function PharmacistHistoryPage() {
  const histQuery = useQuery({ queryKey: ['dispensing-records'], queryFn: () => pharmacyApi.dispensingRecords({ per_page: 100 }) });
  return (
    <AppShell title="Dispensing Audit History">
      <DataTable
        columns={[
          { header: 'Record ID', render: (r) => `#${r.id}` },
          { header: 'Prescription', render: (r) => `RX-${r.prescription_id}` },
          { header: 'Quantity Dispensed', accessor: 'quantity_dispensed' },
          { header: 'Notes', accessor: 'notes' },
          { header: 'Dispensed At', render: (r) => formatDateTime(r.created_at) },
        ]}
        data={histQuery.data?.data || []}
      />
    </AppShell>
  );
}
