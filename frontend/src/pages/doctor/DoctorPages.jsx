import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ClipboardList, FlaskConical, Stethoscope, Users } from 'lucide-react';
import { appointmentApi, doctorApi, labApi, patientApi, pharmacyApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { LoadingSkeleton } from '@/components/common/StateViews';
import { AppointmentsPanel, PatientsPanel } from '@/components/dashboard/OperationalPanels';
import { LaboratoryPanel, PharmacyPanel } from '@/components/dashboard/OperationalPanels2';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function DoctorDashboard() {
  const apptsQuery = useQuery({ queryKey: ['appointments'], queryFn: () => appointmentApi.list({ per_page: 50 }) });
  const rxQuery = useQuery({ queryKey: ['prescriptions'], queryFn: () => pharmacyApi.listPrescriptions({ per_page: 50 }) });
  const labQuery = useQuery({ queryKey: ['lab-tests'], queryFn: () => labApi.listTests({ per_page: 50 }) });
  const patQuery = useQuery({ queryKey: ['patients'], queryFn: () => patientApi.list({ per_page: 50 }) });

  const appts = apptsQuery.data?.data || [];
  const upcoming = appts.filter((a) => ['SCHEDULED', 'CHECKED_IN', 'RESCHEDULED'].includes(a.status));

  return (
    <AppShell title="Physician Clinical Workspace">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Assigned Appointments" value={appts.length} subtitle={`${upcoming.length} upcoming`} icon={CalendarClock} accent="cyan" />
          <StatCard title="Hospital Patients" value={patQuery.data?.data?.length ?? 0} subtitle="Authorized records" icon={Users} accent="violet" />
          <StatCard title="Prescriptions Issued" value={rxQuery.data?.data?.length ?? 0} subtitle="Active & dispensed" icon={ClipboardList} accent="amber" />
          <StatCard title="Lab Orders" value={labQuery.data?.data?.length ?? 0} subtitle="Diagnostic tracking" icon={FlaskConical} accent="emerald" />
        </div>

        <Card>
          <CardHeader><CardTitle>Upcoming Consultations</CardTitle></CardHeader>
          <CardContent>
            {apptsQuery.isLoading ? <LoadingSkeleton rows={3} /> : <AppointmentsPanel canConsult />}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export function DoctorAppointmentsPage() {
  return (
    <AppShell title="My Appointments & Consultations">
      <AppointmentsPanel canConsult />
    </AppShell>
  );
}

export function DoctorPatientsPage() {
  return (
    <AppShell title="Patient Records & Medical History">
      <PatientsPanel canEditClinical />
    </AppShell>
  );
}

export function DoctorPrescriptionsPage() {
  return (
    <AppShell title="Prescriptions">
      <PharmacyPanel canCreateRx />
    </AppShell>
  );
}

export function DoctorLaboratoryPage() {
  return (
    <AppShell title="Laboratory Test Requests">
      <LaboratoryPanel canOrder />
    </AppShell>
  );
}

export function DoctorSchedulePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [slotForm, setSlotForm] = useState({ day_of_week: 0, start_time: '09:00', end_time: '13:00', slot_duration_minutes: 30 });

  const docsQuery = useQuery({ queryKey: ['doctors'], queryFn: () => doctorApi.list({ per_page: 50 }) });
  const myDoc = (docsQuery.data?.data || []).find((d) => d.user_id === user?.id);

  const schedQuery = useQuery({
    queryKey: ['doc-schedules', myDoc?.id],
    queryFn: () => doctorApi.schedules(myDoc.id),
    enabled: Boolean(myDoc?.id),
  });

  const addMut = useMutation({
    mutationFn: (p) => doctorApi.addSchedule(myDoc.id, p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doc-schedules', myDoc?.id] });
      toast({ title: 'Schedule slot added', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  return (
    <AppShell title="My Availability Schedule">
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Stethoscope className="h-4 w-4 text-teal-600" /> Weekly Consultation Slots</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(schedQuery.data?.data || []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No schedule slots configured yet.</p>
            ) : (
              (schedQuery.data?.data || []).map((s) => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-xl border border-border text-sm">
                  <span className="font-medium">{DAYS[s.day_of_week]}</span>
                  <span>{s.start_time} – {s.end_time}</span>
                  <Badge variant="info">{s.slot_duration_minutes}m slots</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {myDoc && (
          <Card>
            <CardHeader><CardTitle>Add Availability Slot</CardTitle></CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addMut.mutate({ ...slotForm, day_of_week: Number(slotForm.day_of_week), slot_duration_minutes: Number(slotForm.slot_duration_minutes) });
                }}
                className="space-y-3"
              >
                <div>
                  <Label>Day of Week</Label>
                  <Select value={slotForm.day_of_week} onChange={(e) => setSlotForm({ ...slotForm, day_of_week: e.target.value })}>
                    {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Start Time</Label><Input type="time" value={slotForm.start_time} onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })} /></div>
                  <div><Label>End Time</Label><Input type="time" value={slotForm.end_time} onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })} /></div>
                </div>
                <Button type="submit" disabled={addMut.isPending}>Add Schedule Slot</Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
