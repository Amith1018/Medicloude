import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, CalendarClock, Check, Plus, Stethoscope, UserPlus, XCircle } from 'lucide-react';
import { appointmentApi, authApi, bedApi, doctorApi, patientApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { DataTable } from '@/components/tables/DataTable';
import { LoadingSkeleton } from '@/components/common/StateViews';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { formatCurrency } from '@/utils/cn';

export function PatientsPanel({ canCreate = false, canEditClinical = false }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    password: '',
    gender: 'Male',
    blood_group: 'O+',
    address: '',
    allergies: '',
  });

  const patientsQuery = useQuery({
    queryKey: ['patients'],
    queryFn: () => patientApi.list({ per_page: 100 }),
  });

  const detailQuery = useQuery({
    queryKey: ['patient-detail', selectedPatientId],
    queryFn: () => patientApi.detail(selectedPatientId),
    enabled: Boolean(selectedPatientId),
  });

  const createMut = useMutation({
    mutationFn: (payload) => patientApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['patients'] });
      setOpenCreate(false);
      setForm({ full_name: '', phone: '', email: '', password: '', gender: 'Male', blood_group: 'O+', address: '', allergies: '' });
      toast({ title: 'Patient registered successfully', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Registration failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  const cols = [
    { header: 'MRN', accessor: 'mrn', render: (r) => <span className="font-mono text-xs font-semibold whitespace-nowrap">{r.mrn}</span> },
    { header: 'Patient Name', accessor: 'full_name', render: (r) => <span className="font-medium">{r.full_name}</span> },
    { header: 'Phone', accessor: 'phone' },
    { header: 'Gender / Blood', render: (r) => `${r.gender || '—'} • ${r.blood_group || '—'}` },
    ...(canEditClinical ? [{ header: 'Allergies', accessor: 'allergies', render: (r) => r.allergies || 'None' }] : []),
    {
      header: 'Actions',
      render: (r) => (
        <Button size="sm" variant="outline" onClick={() => setSelectedPatientId(r.id)}>
          View Profile
        </Button>
      ),
    },
  ];

  const detail = detailQuery.data?.data;

  return (
    <div className="space-y-4">
      {patientsQuery.isLoading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          columns={cols}
          data={patientsQuery.data?.data || []}
          searchPlaceholder="Search patients by name, MRN, or phone..."
          actions={
            canCreate && (
              <Button onClick={() => setOpenCreate(true)}>
                <UserPlus className="h-4 w-4" /> Register Patient
              </Button>
            )
          }
        />
      )}

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent title="Register Hospital Patient">
          <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Full Name</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email (optional portal login)</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Portal Password (optional)</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Gender</Label>
                <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </Select>
              </div>
              <div>
                <Label>Blood Group</Label>
                <Select value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })}>
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((b) => <option key={b}>{b}</option>)}
                </Select>
              </div>
            </div>
            <div><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createMut.isPending}>Register Patient</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedPatientId)} onOpenChange={(o) => !o && setSelectedPatientId(null)}>
        <DialogContent title={detail ? `${detail.full_name} (${detail.mrn})` : 'Patient Record'} className="max-w-2xl">
          {detailQuery.isLoading ? (
            <LoadingSkeleton rows={2} />
          ) : detail ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-muted/40">
                <div><p className="text-xs text-muted-foreground">Phone</p><p className="font-medium">{detail.phone}</p></div>
                <div><p className="text-xs text-muted-foreground">Blood Group</p><p className="font-medium">{detail.blood_group || '—'}</p></div>
                <div><p className="text-xs text-muted-foreground">Gender</p><p className="font-medium">{detail.gender || '—'}</p></div>
              </div>
              {detail.allergies && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs">
                  <span className="font-semibold">Allergies:</span> {detail.allergies}
                </div>
              )}
              {detail.appointments && (
                <div>
                  <h4 className="font-semibold text-xs uppercase text-muted-foreground mb-2">Recent Consultations & Visits</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto mc-scrollbar">
                    {detail.appointments.map((a) => (
                      <div key={a.id} className="p-2.5 rounded-lg border border-border text-xs">
                        <div className="flex justify-between">
                          <span className="font-semibold">{a.appointment_date} • {a.doctor_name}</span>
                          <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
                        </div>
                        {a.consultation && (
                          <p className="mt-1 text-muted-foreground">
                            Dx: <span className="text-foreground font-medium">{a.consultation.diagnosis}</span> — {a.consultation.clinical_notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AppointmentsPanel({ canBook = false, canConsult = false, canCheckIn = false, isPatient = false }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openBook, setOpenBook] = useState(false);
  const [consultAppt, setConsultAppt] = useState(null);
  const [bookForm, setBookForm] = useState({
    hospital_id: '',
    patient_id: '',
    doctor_id: '',
    appointment_date: new Date().toISOString().slice(0, 10),
    start_time: '10:00',
    end_time: '10:30',
    reason: '',
  });
  const [slotAvailable, setSlotAvailable] = useState(null);
  const [consForm, setConsForm] = useState({
    chief_complaint: '',
    clinical_notes: '',
    diagnosis: '',
    vitals_bp: '',
    complete_appointment: true,
  });

  const apptsQuery = useQuery({ queryKey: ['appointments'], queryFn: () => appointmentApi.list({ per_page: 100 }) });
  const hospitalsQuery = useQuery({
    queryKey: ['booking-hospitals'],
    queryFn: () => authApi.publicHospitals(),
    enabled: canBook && isPatient,
  });
  const doctorsQuery = useQuery({
    queryKey: ['doctors', isPatient ? bookForm.hospital_id : 'current'],
    queryFn: () =>
      doctorApi.list(
        isPatient && bookForm.hospital_id
          ? { per_page: 100, target_hospital_id: Number(bookForm.hospital_id) }
          : { per_page: 100 }
      ),
    enabled: canBook && (!isPatient || Boolean(bookForm.hospital_id)),
  });
  const patientsQuery = useQuery({ queryKey: ['patients-for-book'], queryFn: () => patientApi.list({ per_page: 100 }), enabled: canBook && !isPatient });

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

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => appointmentApi.updateStatus(id, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      toast({ title: 'Appointment updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  const consultMut = useMutation({
    mutationFn: ({ id, payload }) => appointmentApi.saveConsultation(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] });
      setConsultAppt(null);
      toast({ title: 'Consultation notes saved', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed to save consultation', description: extractErrorMessage(err), variant: 'error' }),
  });

  const checkAvailability = async () => {
    if (!bookForm.doctor_id || !bookForm.appointment_date || (isPatient && !bookForm.hospital_id)) return;
    try {
      const res = await appointmentApi.availability({
        ...(isPatient ? { target_hospital_id: Number(bookForm.hospital_id) } : {}),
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

  const cols = [
    { header: 'Date & Time', render: (r) => <span className="font-medium whitespace-nowrap">{r.appointment_date} • {r.start_time}–{r.end_time}</span> },
    ...(isPatient
      ? [{ header: 'Hospital', accessor: 'hospital_name', render: (r) => <span className="font-medium">{r.hospital_name || '—'}</span> }]
      : [{ header: 'Patient', accessor: 'patient_name', render: (r) => <div><p className="font-medium">{r.patient_name}</p><p className="text-xs text-muted-foreground">{r.patient_mrn}</p></div> }]),
    { header: 'Doctor', accessor: 'doctor_name' },
    { header: 'Reason', accessor: 'reason' },
    { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
    {
      header: 'Actions',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {canCheckIn && r.status === 'SCHEDULED' && (
            <Button size="sm" variant="outline" onClick={() => statusMut.mutate({ id: r.id, status: 'CHECKED_IN' })}>
              <Check className="h-3.5 w-3.5" /> Check In
            </Button>
          )}
          {canConsult && r.status !== 'CANCELLED' && (
            <Button
              size="sm"
              onClick={() => {
                setConsultAppt(r);
                setConsForm({
                  chief_complaint: r.consultation?.chief_complaint || '',
                  clinical_notes: r.consultation?.clinical_notes || '',
                  diagnosis: r.consultation?.diagnosis || '',
                  vitals_bp: r.consultation?.vitals?.bp || '',
                  complete_appointment: true,
                });
              }}
            >
              <Stethoscope className="h-3.5 w-3.5" /> Consult
            </Button>
          )}
          {r.status !== 'COMPLETED' && r.status !== 'CANCELLED' && (
            <Button size="sm" variant="ghost" className="text-red-600" onClick={() => statusMut.mutate({ id: r.id, status: 'CANCELLED' })}>
              <XCircle className="h-3.5 w-3.5" /> Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {apptsQuery.isLoading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          columns={cols}
          data={apptsQuery.data?.data || []}
          filterKey="status"
          filterOptions={[
            { label: 'Scheduled', value: 'SCHEDULED' },
            { label: 'Checked In', value: 'CHECKED_IN' },
            { label: 'Completed', value: 'COMPLETED' },
            { label: 'Cancelled', value: 'CANCELLED' },
          ]}
          actions={
            canBook && (
              <Button onClick={() => setOpenBook(true)}>
                <CalendarClock className="h-4 w-4" /> Book Appointment
              </Button>
            )
          }
        />
      )}

      <Dialog open={openBook} onOpenChange={setOpenBook}>
        <DialogContent title="Book Appointment">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              bookMut.mutate({
                ...(isPatient ? { hospital_id: Number(bookForm.hospital_id) } : {}),
                patient_id: isPatient ? 0 : Number(bookForm.patient_id),
                doctor_id: Number(bookForm.doctor_id),
                appointment_date: bookForm.appointment_date,
                start_time: bookForm.start_time,
                end_time: bookForm.end_time,
                reason: bookForm.reason,
              });
            }}
            className="space-y-3"
          >
            {isPatient ? (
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
                  {(hospitalsQuery.data?.data || []).map((h) => (
                    <option key={h.id} value={h.id}>{h.name} ({h.city})</option>
                  ))}
                </Select>
              </div>
            ) : (
              <div>
                <Label>Patient</Label>
                <Select value={bookForm.patient_id} onChange={(e) => setBookForm({ ...bookForm, patient_id: e.target.value })} required>
                  <option value="">Select patient...</option>
                  {(patientsQuery.data?.data || []).map((p) => (
                    <option key={p.id} value={p.id}>{p.full_name} ({p.mrn})</option>
                  ))}
                </Select>
              </div>
            )}
            <div>
              <Label>Doctor</Label>
              <Select
                value={bookForm.doctor_id}
                onChange={(e) => {
                  setBookForm({ ...bookForm, doctor_id: e.target.value });
                  setSlotAvailable(null);
                }}
                disabled={isPatient && !bookForm.hospital_id}
                required
              >
                <option value="">{isPatient && !bookForm.hospital_id ? 'Select a hospital first...' : 'Select doctor...'}</option>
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

      <Dialog open={Boolean(consultAppt)} onOpenChange={(o) => !o && setConsultAppt(null)}>
        <DialogContent title={`Clinical Consultation — ${consultAppt?.patient_name}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              consultMut.mutate({
                id: consultAppt.id,
                payload: {
                  chief_complaint: consForm.chief_complaint,
                  clinical_notes: consForm.clinical_notes,
                  diagnosis: consForm.diagnosis,
                  vitals: consForm.vitals_bp ? { bp: consForm.vitals_bp } : {},
                  complete_appointment: consForm.complete_appointment,
                },
              });
            }}
            className="space-y-3"
          >
            <div><Label>Chief Complaint</Label><Input value={consForm.chief_complaint} onChange={(e) => setConsForm({ ...consForm, chief_complaint: e.target.value })} required /></div>
            <div><Label>Vitals (BP / Pulse)</Label><Input value={consForm.vitals_bp} onChange={(e) => setConsForm({ ...consForm, vitals_bp: e.target.value })} placeholder="120/80 mmHg" /></div>
            <div><Label>Diagnosis</Label><Input value={consForm.diagnosis} onChange={(e) => setConsForm({ ...consForm, diagnosis: e.target.value })} required /></div>
            <div><Label>Confidential Clinical Notes</Label><Textarea value={consForm.clinical_notes} onChange={(e) => setConsForm({ ...consForm, clinical_notes: e.target.value })} required /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setConsultAppt(null)}>Cancel</Button>
              <Button type="submit" disabled={consultMut.isPending}>Save & Complete Consultation</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function BedsAdmissionsPanel({ canCreateBed = false }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openBed, setOpenBed] = useState(false);
  const [openAdmit, setOpenAdmit] = useState(false);
  const [bedForm, setBedForm] = useState({ ward_name: '', bed_number: '', bed_type: 'GENERAL', daily_rate: 1800 });
  const [admitForm, setAdmitForm] = useState({ patient_id: '', bed_id: '', admission_reason: '' });

  const bedsQuery = useQuery({ queryKey: ['beds'], queryFn: () => bedApi.list({ per_page: 100 }) });
  const admissionsQuery = useQuery({ queryKey: ['admissions'], queryFn: () => bedApi.admissions({ per_page: 100 }) });
  const patientsQuery = useQuery({ queryKey: ['patients-for-admit'], queryFn: () => patientApi.list({ per_page: 100 }) });

  const createBedMut = useMutation({
    mutationFn: (p) => bedApi.create(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['beds'] });
      setOpenBed(false);
      toast({ title: 'Bed added', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const admitMut = useMutation({
    mutationFn: (p) => bedApi.admit(p),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['beds'] });
      qc.invalidateQueries({ queryKey: ['admissions'] });
      setOpenAdmit(false);
      toast({ title: 'Patient admitted', variant: 'success' });
    },
    onError: (e) => toast({ title: 'Admission failed', description: extractErrorMessage(e), variant: 'error' }),
  });

  const dischargeMut = useMutation({
    mutationFn: (id) => bedApi.discharge(id, 'Discharged in stable condition'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['beds'] });
      qc.invalidateQueries({ queryKey: ['admissions'] });
      toast({ title: 'Patient discharged & bed released', variant: 'success' });
    },
  });

  const beds = bedsQuery.data?.data || [];
  const availableBeds = beds.filter((b) => b.status === 'AVAILABLE');

  return (
    <div className="space-y-6">
      <DataTable
        columns={[
          { header: 'Bed #', accessor: 'bed_number', render: (r) => <span className="font-mono font-semibold">{r.bed_number}</span> },
          { header: 'Ward', accessor: 'ward_name' },
          { header: 'Type', accessor: 'bed_type', render: (r) => <Badge variant="secondary">{r.bed_type}</Badge> },
          { header: 'Daily Rate', render: (r) => formatCurrency(r.daily_rate) },
          { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
        ]}
        data={beds}
        filterKey="status"
        filterOptions={[
          { label: 'Available', value: 'AVAILABLE' },
          { label: 'Occupied', value: 'OCCUPIED' },
          { label: 'Maintenance', value: 'MAINTENANCE' },
        ]}
        actions={
          <div className="flex gap-2">
            <Button variant="navy" onClick={() => setOpenAdmit(true)}><BedDouble className="h-4 w-4" /> Admit Patient</Button>
            {canCreateBed && <Button onClick={() => setOpenBed(true)}><Plus className="h-4 w-4" /> Add Bed</Button>}
          </div>
        }
      />

      <div>
        <h3 className="text-base font-semibold mb-3">Admissions & Discharges</h3>
        <DataTable
          columns={[
            { header: 'Patient', accessor: 'patient_name' },
            { header: 'Bed', render: (r) => `${r.bed_number} (${r.ward_name})` },
            { header: 'Reason', accessor: 'admission_reason' },
            { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
            {
              header: 'Action',
              render: (r) =>
                r.status === 'ADMITTED' && (
                  <Button size="sm" variant="outline" onClick={() => dischargeMut.mutate(r.id)}>
                    Discharge
                  </Button>
                ),
            },
          ]}
          data={admissionsQuery.data?.data || []}
        />
      </div>

      <Dialog open={openBed} onOpenChange={setOpenBed}>
        <DialogContent title="Add Hospital Bed">
          <form onSubmit={(e) => { e.preventDefault(); createBedMut.mutate({ ...bedForm, daily_rate: Number(bedForm.daily_rate) }); }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Ward Name</Label><Input value={bedForm.ward_name} onChange={(e) => setBedForm({ ...bedForm, ward_name: e.target.value })} required /></div>
              <div><Label>Bed Number</Label><Input value={bedForm.bed_number} onChange={(e) => setBedForm({ ...bedForm, bed_number: e.target.value })} required /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Bed Type</Label>
                <Select value={bedForm.bed_type} onChange={(e) => setBedForm({ ...bedForm, bed_type: e.target.value })}>
                  <option value="GENERAL">GENERAL</option>
                  <option value="ICU">ICU</option>
                  <option value="PRIVATE">PRIVATE</option>
                  <option value="EMERGENCY">EMERGENCY</option>
                </Select>
              </div>
              <div><Label>Daily Rate (INR)</Label><Input type="number" value={bedForm.daily_rate} onChange={(e) => setBedForm({ ...bedForm, daily_rate: e.target.value })} required /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenBed(false)}>Cancel</Button>
              <Button type="submit">Save Bed</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openAdmit} onOpenChange={setOpenAdmit}>
        <DialogContent title="Admit Patient to Bed">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              admitMut.mutate({
                patient_id: Number(admitForm.patient_id),
                bed_id: Number(admitForm.bed_id),
                admission_reason: admitForm.admission_reason,
              });
            }}
            className="space-y-3"
          >
            <div>
              <Label>Patient</Label>
              <Select value={admitForm.patient_id} onChange={(e) => setAdmitForm({ ...admitForm, patient_id: e.target.value })} required>
                <option value="">Select patient...</option>
                {(patientsQuery.data?.data || []).map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.mrn})</option>)}
              </Select>
            </div>
            <div>
              <Label>Available Bed</Label>
              <Select value={admitForm.bed_id} onChange={(e) => setAdmitForm({ ...admitForm, bed_id: e.target.value })} required>
                <option value="">Select available bed...</option>
                {availableBeds.map((b) => <option key={b.id} value={b.id}>{b.bed_number} — {b.ward_name} ({b.bed_type})</option>)}
              </Select>
            </div>
            <div><Label>Admission Reason</Label><Input value={admitForm.admission_reason} onChange={(e) => setAdmitForm({ ...admitForm, admission_reason: e.target.value })} required /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpenAdmit(false)}>Cancel</Button>
              <Button type="submit">Confirm Admission</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
