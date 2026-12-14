import React from 'react';
import { AppShell } from '@/components/layout/AppShell';
import {
  AppointmentsPanel,
  BedsAdmissionsPanel,
  PatientsPanel,
} from '@/components/dashboard/OperationalPanels';
import {
  BillingPanel,
  LaboratoryPanel,
  PharmacyPanel,
} from '@/components/dashboard/OperationalPanels2';

export function HospitalPatientsPage() {
  return (
    <AppShell title="Hospital Patients">
      <PatientsPanel canCreate canEditClinical />
    </AppShell>
  );
}

export function HospitalAppointmentsPage() {
  return (
    <AppShell title="Appointments">
      <AppointmentsPanel canBook canCheckIn />
    </AppShell>
  );
}

export function HospitalBedsPage() {
  return (
    <AppShell title="Beds & Admissions">
      <BedsAdmissionsPanel canCreateBed />
    </AppShell>
  );
}

export function HospitalLaboratoryPage() {
  return (
    <AppShell title="Laboratory Management">
      <LaboratoryPanel canOrder canProcess />
    </AppShell>
  );
}

export function HospitalPharmacyPage() {
  return (
    <AppShell title="Pharmacy Overview">
      <PharmacyPanel canManageStock />
    </AppShell>
  );
}

export function HospitalBillingPage() {
  return (
    <AppShell title="Billing & Revenue Overview">
      <BillingPanel canCreateInvoice canRecordPayment />
    </AppShell>
  );
}
