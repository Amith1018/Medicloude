import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

import LandingPage from '@/pages/LandingPage';
import AuthLayout from '@/components/auth/AuthLayout';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPatientPage from '@/pages/auth/RegisterPatientPage';
import VerifyOtpPage from '@/pages/auth/VerifyOtpPage';
import AcceptInvitationPage from '@/pages/auth/AcceptInvitationPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';

import {
  SuperAdminAuditLogsPage,
  SuperAdminDashboard,
  SuperAdminHospitalsPage,
  SuperAdminSettingsPage,
  SuperAdminUsersPage,
} from '@/pages/super_admin/SuperAdminPages';
import {
  HospitalAdminDashboard,
  HospitalAuditLogsPage,
  HospitalDepartmentsPage,
  HospitalSettingsPage,
  HospitalStaffPage,
} from '@/pages/hospital_admin/HospitalAdminPages';
import {
  HospitalAppointmentsPage,
  HospitalBedsPage,
  HospitalBillingPage,
  HospitalLaboratoryPage,
  HospitalPatientsPage,
  HospitalPharmacyPage,
} from '@/pages/hospital_admin/HospitalModules';
import {
  DoctorAppointmentsPage,
  DoctorDashboard,
  DoctorLaboratoryPage,
  DoctorPatientsPage,
  DoctorPrescriptionsPage,
  DoctorSchedulePage,
} from '@/pages/doctor/DoctorPages';
import {
  ReceptionistAppointmentsPage,
  ReceptionistBedsPage,
  ReceptionistBillingPage,
  ReceptionistDashboard,
  ReceptionistDoctorsPage,
  ReceptionistPatientsPage,
} from '@/pages/receptionist/ReceptionistPages';
import {
  LaboratoryDashboard,
  LaboratoryReportsPage,
  LaboratoryTestsPage,
} from '@/pages/laboratory/LaboratoryPages';
import {
  PharmacistDashboard,
  PharmacistHistoryPage,
  PharmacistInventoryPage,
  PharmacistPrescriptionsPage,
} from '@/pages/pharmacist/PharmacistPages';
import {
  AccountantDashboard,
  AccountantInvoicesPage,
  AccountantPaymentsPage,
} from '@/pages/accountant/AccountantPages';
import {
  PatientAppointmentsPage,
  PatientBillingPage,
  PatientDashboard,
  PatientPrescriptionsPage,
  PatientProfilePage,
  PatientReportsPage,
} from '@/pages/patient/PatientPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPatientPage />} />
        <Route path="/verify-otp" element={<VerifyOtpPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Super Admin */}
      <Route path="/super-admin" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><SuperAdminDashboard /></ProtectedRoute>} />
      <Route path="/super-admin/hospitals" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><SuperAdminHospitalsPage /></ProtectedRoute>} />
      <Route path="/super-admin/users" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><SuperAdminUsersPage /></ProtectedRoute>} />
      <Route path="/super-admin/audit-logs" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><SuperAdminAuditLogsPage /></ProtectedRoute>} />
      <Route path="/super-admin/settings" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><SuperAdminSettingsPage /></ProtectedRoute>} />

      {/* Hospital Admin */}
      <Route path="/hospital-admin" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalAdminDashboard /></ProtectedRoute>} />
      <Route path="/hospital-admin/staff" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalStaffPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/departments" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalDepartmentsPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/patients" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalPatientsPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/appointments" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalAppointmentsPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/beds" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalBedsPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/laboratory" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalLaboratoryPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/pharmacy" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalPharmacyPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/billing" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalBillingPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/audit-logs" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalAuditLogsPage /></ProtectedRoute>} />
      <Route path="/hospital-admin/settings" element={<ProtectedRoute allowedRoles={['HOSPITAL_ADMIN']}><HospitalSettingsPage /></ProtectedRoute>} />

      {/* Doctor */}
      <Route path="/doctor" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorDashboard /></ProtectedRoute>} />
      <Route path="/doctor/appointments" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorAppointmentsPage /></ProtectedRoute>} />
      <Route path="/doctor/patients" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorPatientsPage /></ProtectedRoute>} />
      <Route path="/doctor/prescriptions" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorPrescriptionsPage /></ProtectedRoute>} />
      <Route path="/doctor/laboratory" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorLaboratoryPage /></ProtectedRoute>} />
      <Route path="/doctor/schedule" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorSchedulePage /></ProtectedRoute>} />

      {/* Receptionist */}
      <Route path="/receptionist" element={<ProtectedRoute allowedRoles={['RECEPTIONIST']}><ReceptionistDashboard /></ProtectedRoute>} />
      <Route path="/receptionist/patients" element={<ProtectedRoute allowedRoles={['RECEPTIONIST']}><ReceptionistPatientsPage /></ProtectedRoute>} />
      <Route path="/receptionist/appointments" element={<ProtectedRoute allowedRoles={['RECEPTIONIST']}><ReceptionistAppointmentsPage /></ProtectedRoute>} />
      <Route path="/receptionist/doctors" element={<ProtectedRoute allowedRoles={['RECEPTIONIST']}><ReceptionistDoctorsPage /></ProtectedRoute>} />
      <Route path="/receptionist/beds" element={<ProtectedRoute allowedRoles={['RECEPTIONIST']}><ReceptionistBedsPage /></ProtectedRoute>} />
      <Route path="/receptionist/billing" element={<ProtectedRoute allowedRoles={['RECEPTIONIST']}><ReceptionistBillingPage /></ProtectedRoute>} />

      {/* Lab Technician */}
      <Route path="/laboratory" element={<ProtectedRoute allowedRoles={['LAB_TECHNICIAN']}><LaboratoryDashboard /></ProtectedRoute>} />
      <Route path="/laboratory/tests" element={<ProtectedRoute allowedRoles={['LAB_TECHNICIAN']}><LaboratoryTestsPage /></ProtectedRoute>} />
      <Route path="/laboratory/reports" element={<ProtectedRoute allowedRoles={['LAB_TECHNICIAN']}><LaboratoryReportsPage /></ProtectedRoute>} />

      {/* Pharmacist */}
      <Route path="/pharmacist" element={<ProtectedRoute allowedRoles={['PHARMACIST']}><PharmacistDashboard /></ProtectedRoute>} />
      <Route path="/pharmacist/prescriptions" element={<ProtectedRoute allowedRoles={['PHARMACIST']}><PharmacistPrescriptionsPage /></ProtectedRoute>} />
      <Route path="/pharmacist/inventory" element={<ProtectedRoute allowedRoles={['PHARMACIST']}><PharmacistInventoryPage /></ProtectedRoute>} />
      <Route path="/pharmacist/history" element={<ProtectedRoute allowedRoles={['PHARMACIST']}><PharmacistHistoryPage /></ProtectedRoute>} />

      {/* Accountant */}
      <Route path="/accountant" element={<ProtectedRoute allowedRoles={['ACCOUNTANT']}><AccountantDashboard /></ProtectedRoute>} />
      <Route path="/accountant/invoices" element={<ProtectedRoute allowedRoles={['ACCOUNTANT']}><AccountantInvoicesPage /></ProtectedRoute>} />
      <Route path="/accountant/payments" element={<ProtectedRoute allowedRoles={['ACCOUNTANT']}><AccountantPaymentsPage /></ProtectedRoute>} />

      {/* Patient */}
      <Route path="/patient" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientDashboard /></ProtectedRoute>} />
      <Route path="/patient/appointments" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientAppointmentsPage /></ProtectedRoute>} />
      <Route path="/patient/prescriptions" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientPrescriptionsPage /></ProtectedRoute>} />
      <Route path="/patient/reports" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientReportsPage /></ProtectedRoute>} />
      <Route path="/patient/billing" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientBillingPage /></ProtectedRoute>} />
      <Route path="/patient/profile" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientProfilePage /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
