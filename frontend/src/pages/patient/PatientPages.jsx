import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarClock,
  CalendarPlus,
  ClipboardList,
  CreditCard,
  Droplets,
  FlaskConical,
  HeartPulse,
  Receipt,
  Scale,
  Search,
  ShieldCheck,
  Stethoscope,
  Thermometer,
} from 'lucide-react';
import heroHospitalImg from '@/assets/hero-hospital.jpg';
import { appointmentApi, authApi, billingApi, doctorApi, labApi, patientApi, pharmacyApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { AppointmentsPanel } from '@/components/dashboard/OperationalPanels';
import { BillingPanel, LaboratoryPanel, PharmacyPanel } from '@/components/dashboard/OperationalPanels2';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { Badge, statusVariant } from '@/components/ui/badge';

export function PatientDashboard() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [openBook, setOpenBook] = useState(false);
  const [openDoctors, setOpenDoctors] = useState(false);
  const [selectedDocHospital, setSelectedDocHospital] = useState('');
  const [slotAvailable, setSlotAvailable] = useState(null);
  const [bookForm, setBookForm] = useState({
    hospital_id: '',
    doctor_id: '',
    appointment_date: new Date().toISOString().slice(0, 10),
    start_time: '10:00',
    end_time: '10:30',
    reason: '',
  });

  const apptsQuery = useQuery({ queryKey: ['appointments'], queryFn: () => appointmentApi.list({ per_page: 20 }) });
  const rxQuery = useQuery({ queryKey: ['prescriptions'], queryFn: () => pharmacyApi.listPrescriptions({ per_page: 20 }) });
  const labQuery = useQuery({ queryKey: ['lab-tests'], queryFn: () => labApi.listTests({ per_page: 20 }) });
  const invQuery = useQuery({ queryKey: ['invoices'], queryFn: () => billingApi.listInvoices({ per_page: 20 }) });
  const hospitalsQuery = useQuery({ queryKey: ['booking-hospitals'], queryFn: () => authApi.publicHospitals() });

  const activeHospitalIdForDocs = openBook ? bookForm.hospital_id : selectedDocHospital;
  const doctorsQuery = useQuery({
    queryKey: ['patient-find-doctors', activeHospitalIdForDocs],
    queryFn: () => doctorApi.list({ per_page: 50, target_hospital_id: Number(activeHospitalIdForDocs) }),
    enabled: Boolean(activeHospitalIdForDocs),
  });

  const bookMut = useMutation({
    mutationFn: (payload) => appointmentApi.book(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      setOpenBook(false);
      setSlotAvailable(null);
      toast({ title: 'Appointment booked', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Booking failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  const checkAvailability = async () => {
    if (!bookForm.hospital_id || !bookForm.doctor_id || !bookForm.appointment_date) return;
    try {
      const res = await appointmentApi.availability({
        target_hospital_id: Number(bookForm.hospital_id),
        doctor_id: bookForm.doctor_id,
        date: bookForm.appointment_date,
        start_time: bookForm.start_time,
        end_time: bookForm.end_time,
      });
      setSlotAvailable(res.data.available);
    } catch (err) {
      toast({ title: 'Check failed', description: extractErrorMessage(err), variant: 'error' });
    }
  };

  const appts = apptsQuery.data?.data || [];
  const prescriptions = rxQuery.data?.data || [];
  const labTests = labQuery.data?.data || [];
  const invoices = invQuery.data?.data || [];
  const hospitals = hospitalsQuery.data?.data || [];

  const upcomingAppt = appts.find((a) => ['SCHEDULED', 'CHECKED_IN', 'RESCHEDULED'].includes(a.status));
  const latestVitals = appts.find((a) => a.consultation?.vitals)?.consultation?.vitals || {};

  return (
    <AppShell title="My Health Portal">
      <div className="grid xl:grid-cols-12 gap-5">
        {/* Left/Center Main Column */}
        <div className="xl:col-span-8 space-y-5">
          {/* Hero Banner */}
          <div className="relative rounded-3xl mc-glass overflow-hidden border border-cyan-400/20 p-6 sm:p-7">
            <div className="grid md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-7 space-y-3 z-10">
                <h2 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
                  Your Health,{' '}
                  <span className="bg-gradient-to-r from-cyan-400 to-teal-300 bg-clip-text text-transparent">
                    Our Priority
                  </span>
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-md">
                  Book appointments across any hospital, view lab reports, manage prescriptions and billing — all in one secure portal.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Button onClick={() => setOpenBook(true)}>
                    Book Appointment <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" onClick={() => {
                    if (!selectedDocHospital && hospitals[0]) setSelectedDocHospital(String(hospitals[0].id));
                    setOpenDoctors(true);
                  }}>
                    <Search className="h-4 w-4" /> Find Doctors
                  </Button>
                </div>
              </div>
              <div className="md:col-span-5">
                <div className="rounded-2xl overflow-hidden border border-white/10 shadow-xl h-36 sm:h-44">
                  <img src={heroHospitalImg} alt="MediCloude Hospital" className="w-full h-full object-cover" />
                </div>
              </div>
            </div>
          </div>

          {/* 4 Colorful KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <StatCard
              title="My Appointments"
              value={appts.length}
              subtitle="Total bookings"
              icon={CalendarClock}
              accent="cyan"
              onClick={() => navigate('/patient/appointments')}
            />
            <StatCard
              title="Prescriptions"
              value={prescriptions.length}
              subtitle="Active prescriptions"
              icon={ClipboardList}
              accent="violet"
              onClick={() => navigate('/patient/prescriptions')}
            />
            <StatCard
              title="Lab Reports"
              value={labTests.length}
              subtitle="Reports available"
              icon={FlaskConical}
              accent="amber"
              onClick={() => navigate('/patient/reports')}
            />
            <StatCard
              title="Billing & Receipts"
              value={invoices.length}
              subtitle="Total invoices"
              icon={CreditCard}
              accent="emerald"
              onClick={() => navigate('/patient/billing')}
            />
          </div>

          {/* Bento Cards: Recent Appointments + Prescriptions + Lab Reports */}
          <div className="grid md:grid-cols-12 gap-4">
            <Card className="md:col-span-6 flex flex-col">
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <CalendarClock className="h-4 w-4 text-cyan-400" /> Recent Appointments
                </CardTitle>
                <Link to="/patient/appointments" className="text-xs text-cyan-400 hover:underline flex items-center gap-1">
                  View All <ArrowRight className="h-3 w-3" />
                </Link>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-center">
                {appts.length === 0 ? (
                  <div className="text-center py-6 space-y-3">
                    <div className="h-12 w-12 rounded-2xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center mx-auto">
                      <CalendarPlus className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">No appointments yet</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Book your first appointment to get started.</p>
                    </div>
                    <Button size="sm" onClick={() => setOpenBook(true)}>
                      <CalendarPlus className="h-3.5 w-3.5" /> Book Appointment
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {appts.slice(0, 3).map((a) => (
                      <div key={a.id} className="p-3 rounded-xl bg-muted/30 border border-border/60 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{a.doctor_name}</p>
                          <p className="text-muted-foreground truncate">{a.hospital_name || 'Hospital'} • {a.appointment_date} {a.start_time}</p>
                        </div>
                        <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="md:col-span-6 space-y-4">
              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <ClipboardList className="h-4 w-4 text-violet-400" /> Prescriptions
                  </CardTitle>
                  <Link to="/patient/prescriptions" className="text-xs text-cyan-400 hover:underline flex items-center gap-1">
                    View All <ArrowRight className="h-3 w-3" />
                  </Link>
                </CardHeader>
                <CardContent>
                  {prescriptions.length === 0 ? (
                    <div className="text-center py-3 text-xs text-muted-foreground">
                      <p className="font-medium text-foreground">No prescriptions found</p>
                      <p className="mt-0.5">Your prescribed medicines will appear here.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {prescriptions.slice(0, 2).map((rx) => (
                        <div key={rx.id} className="p-2.5 rounded-xl bg-muted/30 border border-border/60 flex items-center justify-between text-xs">
                          <span className="font-medium truncate">RX-{rx.id}: {rx.diagnosis || 'Medication'}</span>
                          <Badge variant={statusVariant(rx.status)}>{rx.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <FlaskConical className="h-4 w-4 text-teal-400" /> Lab Reports
                  </CardTitle>
                  <Link to="/patient/reports" className="text-xs text-cyan-400 hover:underline flex items-center gap-1">
                    View All <ArrowRight className="h-3 w-3" />
                  </Link>
                </CardHeader>
                <CardContent>
                  {labTests.length === 0 ? (
                    <div className="text-center py-3 text-xs text-muted-foreground">
                      <p className="font-medium text-foreground">No lab reports yet</p>
                      <p className="mt-0.5">Your diagnostic test reports will appear here.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {labTests.slice(0, 2).map((t) => (
                        <div key={t.id} className="p-2.5 rounded-xl bg-muted/30 border border-border/60 flex items-center justify-between text-xs">
                          <span className="font-medium truncate">{t.test_name}</span>
                          <Badge variant={statusVariant(t.status)}>{t.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Bottom Wellness Banner */}
          <div className="rounded-2xl mc-glass p-4 sm:p-5 bg-gradient-to-r from-cyan-500/10 via-transparent to-violet-500/15 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-11 w-11 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold">Stay Safe & Healthy</p>
                <p className="text-xs text-muted-foreground">
                  Get timely checkups, follow your prescriptions, and keep your diagnostic reports organized.
                </p>
              </div>
            </div>
            <Activity className="h-7 w-7 text-violet-400 hidden sm:block shrink-0" />
          </div>
        </div>

        {/* Right Rail */}
        <div className="xl:col-span-4 space-y-5">
          {/* Upcoming Appointment Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <CalendarClock className="h-4 w-4 text-cyan-400" /> Upcoming Appointment
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingAppt ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 text-xs space-y-1">
                    <p className="font-semibold text-sm">{upcomingAppt.doctor_name}</p>
                    <p className="text-cyan-400 font-medium">{upcomingAppt.hospital_name}</p>
                    <p className="text-muted-foreground">{upcomingAppt.appointment_date} • {upcomingAppt.start_time}–{upcomingAppt.end_time}</p>
                  </div>
                  <Button className="w-full" size="sm" onClick={() => setOpenBook(true)}>
                    <CalendarPlus className="h-4 w-4" /> Book Another
                  </Button>
                </div>
              ) : (
                <div className="text-center py-4 space-y-3">
                  <div className="h-12 w-12 rounded-2xl bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto">
                    <CalendarClock className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">No upcoming appointment</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Book an appointment with our specialists.</p>
                  </div>
                  <Button className="w-full" onClick={() => setOpenBook(true)}>
                    <CalendarPlus className="h-4 w-4" /> Book Appointment
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Your Health Summary (Vitals) */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <HeartPulse className="h-4 w-4 text-emerald-400" /> Your Health Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Heart Rate', val: latestVitals.pulse ? `${latestVitals.pulse} bpm` : '-- bpm', icon: HeartPulse, color: 'text-rose-400' },
                  { label: 'Temperature', val: latestVitals.temp || '-- °C', icon: Thermometer, color: 'text-emerald-400' },
                  { label: 'SpO₂', val: latestVitals.spo2 || '-- %', icon: Droplets, color: 'text-amber-400' },
                  { label: 'BP / BMI', val: latestVitals.bp || '--', icon: Scale, color: 'text-violet-400' },
                ].map((v) => (
                  <div key={v.label} className="p-3 rounded-xl bg-muted/35 border border-border/60 text-center space-y-1">
                    <v.icon className={`h-4 w-4 mx-auto ${v.color}`} />
                    <p className="text-sm font-bold">{v.val}</p>
                    <p className="text-[11px] text-muted-foreground">{v.label}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Hospital Services Quick Actions */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Stethoscope className="h-4 w-4 text-cyan-400" /> Hospital Services
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setOpenBook(true)}
                  className="p-3 rounded-xl bg-muted/35 hover:bg-cyan-500/15 border border-border/60 text-center space-y-1.5 transition-colors"
                >
                  <CalendarPlus className="h-4 w-4 mx-auto text-cyan-400" />
                  <p className="text-xs font-medium">Book Visit</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedDocHospital && hospitals[0]) setSelectedDocHospital(String(hospitals[0].id));
                    setOpenDoctors(true);
                  }}
                  className="p-3 rounded-xl bg-muted/35 hover:bg-violet-500/15 border border-border/60 text-center space-y-1.5 transition-colors"
                >
                  <Stethoscope className="h-4 w-4 mx-auto text-violet-400" />
                  <p className="text-xs font-medium">Find Doctors</p>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/patient/reports')}
                  className="p-3 rounded-xl bg-muted/35 hover:bg-teal-500/15 border border-border/60 text-center space-y-1.5 transition-colors"
                >
                  <FlaskConical className="h-4 w-4 mx-auto text-teal-400" />
                  <p className="text-xs font-medium">Lab Reports</p>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/patient/billing')}
                  className="p-3 rounded-xl bg-muted/35 hover:bg-emerald-500/15 border border-border/60 text-center space-y-1.5 transition-colors"
                >
                  <Receipt className="h-4 w-4 mx-auto text-emerald-400" />
                  <p className="text-xs font-medium">Billing</p>
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Book Appointment Modal (Hospital selected at booking time) */}
      <Dialog open={openBook} onOpenChange={setOpenBook}>
        <DialogContent title="Book Appointment">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              bookMut.mutate({
                hospital_id: Number(bookForm.hospital_id),
                patient_id: 0,
                doctor_id: Number(bookForm.doctor_id),
                appointment_date: bookForm.appointment_date,
                start_time: bookForm.start_time,
                end_time: bookForm.end_time,
                reason: bookForm.reason,
              });
            }}
            className="space-y-3"
          >
            <div>
              <Label>Hospital</Label>
              <Select
                value={bookForm.hospital_id}
                onChange={(e) => {
                  setBookForm({ ...bookForm, hospital_id: e.target.value, doctor_id: '' });
                  setSlotAvailable(null);
                }}
                required
              >
                <option value="">Select hospital...</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Doctor</Label>
              <Select
                value={bookForm.doctor_id}
                onChange={(e) => {
                  setBookForm({ ...bookForm, doctor_id: e.target.value });
                  setSlotAvailable(null);
                }}
                disabled={!bookForm.hospital_id}
                required
              >
                <option value="">{!bookForm.hospital_id ? 'Select a hospital first...' : 'Select doctor...'}</option>
                {(doctorsQuery.data?.data || []).map((d) => (
                  <option key={d.id} value={d.id}>{d.full_name} — {d.specialization}</option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div><Label>Date</Label><Input type="date" value={bookForm.appointment_date} onChange={(e) => setBookForm({ ...bookForm, appointment_date: e.target.value })} required /></div>
              <div><Label>Start</Label><Input type="time" value={bookForm.start_time} onChange={(e) => setBookForm({ ...bookForm, start_time: e.target.value })} required /></div>
              <div><Label>End</Label><Input type="time" value={bookForm.end_time} onChange={(e) => setBookForm({ ...bookForm, end_time: e.target.value })} required /></div>
            </div>
            <div className="flex items-center justify-between">
              <Button type="button" size="sm" variant="outline" onClick={checkAvailability}>Check Slot Availability</Button>
              {slotAvailable !== null && (
                <Badge variant={slotAvailable ? 'success' : 'destructive'}>
                  {slotAvailable ? 'Slot Available' : 'Slot Already Booked'}
                </Badge>
              )}
            </div>
            <div><Label>Visit Reason</Label><Input value={bookForm.reason} onChange={(e) => setBookForm({ ...bookForm, reason: e.target.value })} placeholder="Consultation reason" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenBook(false)}>Cancel</Button>
              <Button type="submit" disabled={bookMut.isPending}>Confirm Booking</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Find Doctors Directory Modal */}
      <Dialog open={openDoctors} onOpenChange={setOpenDoctors}>
        <DialogContent title="Find Specialists Across Hospitals" className="max-w-xl">
          <div className="space-y-4">
            <div>
              <Label>Filter by Hospital</Label>
              <Select value={selectedDocHospital} onChange={(e) => setSelectedDocHospital(e.target.value)}>
                <option value="">Choose a hospital...</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
                ))}
              </Select>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto mc-scrollbar">
              {(doctorsQuery.data?.data || []).length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">Select a hospital above to browse available doctors.</p>
              ) : (
                (doctorsQuery.data?.data || []).map((d) => (
                  <div key={d.id} className="p-3 rounded-xl border border-border/60 bg-muted/30 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{d.full_name}</p>
                      <p className="text-xs text-muted-foreground">{d.specialization} • {d.department_name || 'General'}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        setBookForm((prev) => ({ ...prev, hospital_id: String(selectedDocHospital), doctor_id: String(d.id) }));
                        setOpenDoctors(false);
                        setOpenBook(true);
                      }}
                    >
                      Book
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

export function PatientAppointmentsPage() {
  return (
    <AppShell title="My Appointments">
      <AppointmentsPanel canBook isPatient />
    </AppShell>
  );
}

export function PatientPrescriptionsPage() {
  return (
    <AppShell title="My Prescriptions">
      <PharmacyPanel showInventory={false} />
    </AppShell>
  );
}

export function PatientReportsPage() {
  return (
    <AppShell title="My Laboratory Reports">
      <LaboratoryPanel />
    </AppShell>
  );
}

export function PatientBillingPage() {
  return (
    <AppShell title="My Billing & Receipts">
      <BillingPanel />
    </AppShell>
  );
}

export function PatientProfilePage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const meQuery = useQuery({ queryKey: ['patient-me'], queryFn: () => patientApi.me() });
  const hospitalsQuery = useQuery({ queryKey: ['public-hospitals'], queryFn: () => authApi.publicHospitals() });
  const [selectedHospId, setSelectedHospId] = useState('');
  const [form, setForm] = useState(null);

  const profile = form || meQuery.data?.data;

  const updateMut = useMutation({
    mutationFn: (p) => patientApi.updateMe(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-me'] });
      toast({ title: 'Profile updated', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Update failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const linkMut = useMutation({
    mutationFn: (hid) => patientApi.linkHospital(hid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patient-me'] });
      qc.invalidateQueries({ queryKey: ['auth-me'] });
      toast({ title: 'Linked to hospital successfully', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Link failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  return (
    <AppShell title="My Profile">
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Personal Details (MRN: {profile?.mrn})</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={(e) => { e.preventDefault(); updateMut.mutate(profile); }} className="space-y-3">
              <div><Label>Full Name</Label><Input value={profile?.full_name || ''} onChange={(e) => setForm({ ...profile, full_name: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={profile?.phone || ''} onChange={(e) => setForm({ ...profile, phone: e.target.value })} /></div>
              <div><Label>Blood Group</Label><Input value={profile?.blood_group || ''} onChange={(e) => setForm({ ...profile, blood_group: e.target.value })} /></div>
              <div><Label>Address</Label><Input value={profile?.address || ''} onChange={(e) => setForm({ ...profile, address: e.target.value })} /></div>
              <Button type="submit" disabled={updateMut.isPending}>Update Profile</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4 text-cyan-400" /> Visited Hospitals</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {(meQuery.data?.data?.hospitals || []).length === 0 ? (
                <p className="text-xs text-muted-foreground">Hospitals appear here automatically once you book an appointment.</p>
              ) : (
                (meQuery.data?.data?.hospitals || []).map((h) => (
                  <div key={h.id} className="p-3 rounded-xl border border-border/60 flex items-center justify-between text-sm">
                    <span>{h.hospital_name}</span>
                    <Badge variant="success">{h.status}</Badge>
                  </div>
                ))
              )}
            </div>
            <div className="pt-3 border-t border-border/60 flex gap-2">
              <Select value={selectedHospId} onChange={(e) => setSelectedHospId(e.target.value)}>
                <option value="">Connect another hospital...</option>
                {(hospitalsQuery.data?.data || []).map((h) => (
                  <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
                ))}
              </Select>
              <Button onClick={() => selectedHospId && linkMut.mutate(Number(selectedHospId))} disabled={!selectedHospId}>
                Connect
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
