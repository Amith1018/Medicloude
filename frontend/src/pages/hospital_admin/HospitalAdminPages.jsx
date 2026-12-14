import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble, Building2, CheckCircle2, Copy, DollarSign, Eye, EyeOff, Plus, Stethoscope, UserPlus, Users } from 'lucide-react';
import { departmentApi, doctorApi, hospitalApi, opsApi, userApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { evaluatePassword } from '@/utils/passwordSecurity';
import PasswordStrengthAssistant from '@/components/auth/PasswordStrengthAssistant';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { ErrorState, LoadingSkeleton } from '@/components/common/StateViews';
import { BedOccupancyChart, DepartmentWorkloadChart } from '@/components/dashboard/AnalyticsCharts';
import { DataTable } from '@/components/tables/DataTable';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { formatCurrency, formatDateTime } from '@/utils/cn';

export function HospitalAdminDashboard() {
  const analyticsQuery = useQuery({
    queryKey: ['hospital-analytics'],
    queryFn: () => opsApi.hospitalAnalytics(),
  });

  if (analyticsQuery.isLoading) {
    return (
      <AppShell title="Hospital Operations Dashboard">
        <LoadingSkeleton />
      </AppShell>
    );
  }
  if (analyticsQuery.isError) {
    return (
      <AppShell title="Hospital Operations Dashboard">
        <ErrorState message={extractErrorMessage(analyticsQuery.error)} onRetry={analyticsQuery.refetch} />
      </AppShell>
    );
  }

  const s = analyticsQuery.data?.data?.summary || {};
  const depts = analyticsQuery.data?.data?.department_breakdown || [];
  const maintenanceBeds = Math.max((s.beds_total || 0) - (s.beds_available || 0) - (s.beds_occupied || 0), 0);

  return (
    <AppShell title="Hospital Operations Dashboard">
      <div className="space-y-6">
        <div className="rounded-3xl mc-glass p-6 bg-gradient-to-r from-teal-500/15 via-navy-900/30 to-violet-500/15 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">Hospital Command Center</p>
            <h2 className="text-2xl font-bold mt-1">Real-Time Clinical & Operational Telemetry</h2>
            <p className="text-xs text-muted-foreground mt-1">Staffing, bed capacity, department throughput, and revenue collection across your hospital.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Doctors & Staff" value={s.total_staff ?? 0} subtitle={`${s.total_doctors ?? 0} physicians`} icon={Stethoscope} accent="cyan" />
          <StatCard title="Registered Patients" value={s.total_patients ?? 0} subtitle={`${s.appointments_total ?? 0} appointments`} icon={Users} accent="violet" />
          <StatCard title="Available Beds" value={`${s.beds_available ?? 0} / ${s.beds_total ?? 0}`} subtitle={`${s.active_admissions ?? 0} admitted`} icon={BedDouble} accent="amber" />
          <StatCard title="Collected Revenue" value={formatCurrency(s.total_collected)} subtitle={`Due: ${formatCurrency(s.outstanding_balance)}`} icon={DollarSign} accent="emerald" />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <DepartmentWorkloadChart data={depts} />
          </div>
          <BedOccupancyChart available={s.beds_available} occupied={s.beds_occupied} maintenance={maintenanceBeds} />
        </div>
      </div>
    </AppShell>
  );
}

const INITIAL_ADD_STAFF = {
  full_name: '',
  email: '',
  phone: '',
  role: 'DOCTOR',
  department_id: '',
  password: '',
  specialization: '',
  license_number: '',
  qualification: '',
  experience_years: '0',
  consultation_fee: '500',
};

export function HospitalStaffPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openAdd, setOpenAdd] = useState(false);
  const [openInvite, setOpenInvite] = useState(false);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [latestToken, setLatestToken] = useState(null);
  const [addForm, setAddForm] = useState(INITIAL_ADD_STAFF);
  const [form, setForm] = useState({
    email: '',
    full_name: '',
    role: 'DOCTOR',
    department_id: '',
    specialization: '',
  });

  const usersQuery = useQuery({
    queryKey: ['hospital-users'],
    queryFn: () => userApi.list({ per_page: 100, exclude_role: 'PATIENT' }),
  });
  const doctorsQuery = useQuery({ queryKey: ['hospital-doctors'], queryFn: () => doctorApi.list({ per_page: 100 }) });
  const deptsQuery = useQuery({ queryKey: ['hospital-depts'], queryFn: () => departmentApi.list({ per_page: 100 }) });
  const invitesQuery = useQuery({ queryKey: ['hospital-invitations'], queryFn: () => userApi.invitations({ per_page: 50 }) });

  const addPersonalInfo = useMemo(
    () => ({ fullName: addForm.full_name, email: addForm.email, phone: addForm.phone }),
    [addForm.full_name, addForm.email, addForm.phone]
  );
  const addPasswordEval = useMemo(
    () => evaluatePassword(addForm.password, addPersonalInfo),
    [addForm.password, addPersonalInfo]
  );

  const createStaffMut = useMutation({
    mutationFn: (payload) => userApi.createStaff(payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['hospital-users'] });
      qc.invalidateQueries({ queryKey: ['hospital-doctors'] });
      qc.invalidateQueries({ queryKey: ['hospital-analytics'] });
      setOpenAdd(false);
      setAddForm(INITIAL_ADD_STAFF);
      setShowAddPassword(false);
      toast({
        title: 'Staff member added',
        description: `${res.data?.full_name || 'Staff'} (${(res.data?.role || '').replace(/_/g, ' ')}) can now sign in.`,
        variant: 'success',
      });
    },
    onError: (err) => toast({ title: 'Unable to add staff member', description: extractErrorMessage(err), variant: 'error' }),
  });

  const inviteMut = useMutation({
    mutationFn: (payload) => userApi.invite(payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['hospital-invitations'] });
      setOpenInvite(false);
      setLatestToken(res.data);
      toast({ title: 'Staff invitation sent', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Invitation failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  const toggleStatusMut = useMutation({
    mutationFn: ({ id, status }) => userApi.updateStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hospital-users'] });
      toast({ title: 'Staff membership updated', variant: 'success' });
    },
  });

  const departments = deptsQuery.data?.data || [];

  const staffCols = [
    { header: 'Name', accessor: 'full_name', render: (r) => <span className="font-medium">{r.full_name}</span> },
    { header: 'Email', accessor: 'email' },
    { header: 'Role', accessor: 'role', render: (r) => <Badge variant="info">{r.role}</Badge> },
    { header: 'Membership', render: (r) => <Badge variant={r.membership_active ? 'success' : 'destructive'}>{r.membership_active ? 'ACTIVE' : 'SUSPENDED'}</Badge> },
    {
      header: 'Action',
      render: (r) =>
        r.role !== 'HOSPITAL_ADMIN' ? (
          <Button
            size="sm"
            variant={r.membership_active ? 'outline' : 'default'}
            onClick={() => toggleStatusMut.mutate({ id: r.id, status: r.membership_active ? 'SUSPENDED' : 'ACTIVE' })}
          >
            {r.membership_active ? 'Suspend' : 'Reactivate'}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">Admin</span>
        ),
    },
  ];

  const doctorCols = [
    { header: 'Doctor', accessor: 'full_name', render: (r) => <span className="font-medium">{r.full_name}</span> },
    { header: 'Department', accessor: 'department_name' },
    { header: 'Specialization', accessor: 'specialization' },
    { header: 'License', accessor: 'license_number', render: (r) => <span className="font-mono text-xs">{r.license_number}</span> },
    { header: 'Fee', render: (r) => formatCurrency(r.consultation_fee) },
    { header: 'Availability', render: (r) => <Badge variant={r.is_available ? 'success' : 'warning'}>{r.is_available ? 'Available' : 'Unavailable'}</Badge> },
  ];

  const inviteUrl = latestToken?.dev_invitation_token
    ? `${window.location.origin}/accept-invitation?token=${latestToken.dev_invitation_token}`
    : '';

  return (
    <AppShell title="Doctors & Staff Management">
      <div className="space-y-6">
        {latestToken?.dev_invitation_token && (
          <div className="p-4 rounded-xl border border-teal-300 bg-teal-50 dark:bg-teal-950/40 text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-teal-800 dark:text-teal-200 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" /> Single-use invitation generated for {latestToken.email} ({latestToken.role})
              </p>
              <p className="mt-1 font-mono break-all">Invite Link: {inviteUrl}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(inviteUrl);
                  toast({ title: 'Invitation link copied', variant: 'success' });
                }}
              >
                <Copy className="h-3.5 w-3.5" /> Copy Link
              </Button>
              <Button size="sm" variant="outline" onClick={() => setLatestToken(null)}>Close</Button>
            </div>
          </div>
        )}

        <DataTable
          columns={staffCols}
          data={usersQuery.data?.data || []}
          searchPlaceholder="Search doctors & staff by name or email..."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => setOpenAdd(true)}>
                <Plus className="h-4 w-4" /> Add Doctor / Staff
              </Button>
              <Button variant="outline" onClick={() => setOpenInvite(true)}>
                <UserPlus className="h-4 w-4" /> Invite via Email
              </Button>
            </div>
          }
        />

        <div>
          <h2 className="text-base font-semibold mb-3">Registered Physicians</h2>
          <DataTable columns={doctorCols} data={doctorsQuery.data?.data || []} searchPlaceholder="Search doctors..." />
        </div>

        <div>
          <h2 className="text-base font-semibold mb-3">Recent Invitations</h2>
          <DataTable
            columns={[
              { header: 'Name', accessor: 'full_name' },
              { header: 'Email', accessor: 'email' },
              { header: 'Role', accessor: 'role', render: (r) => <Badge variant="secondary">{r.role}</Badge> },
              { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
              { header: 'Expires', render: (r) => formatDateTime(r.expires_at) },
            ]}
            data={invitesQuery.data?.data || []}
          />
        </div>
      </div>

      {/* Direct Add Staff Member Modal (Doctors & All Staff Roles Except Patient) */}
      <Dialog open={openAdd} onOpenChange={setOpenAdd}>
        <DialogContent
          title="Add Doctor or Hospital Staff"
          description="Create an active hospital staff account (Doctor, Receptionist, Lab Technician, Pharmacist, or Accountant)."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createStaffMut.mutate({
                full_name: addForm.full_name,
                email: addForm.email,
                phone: addForm.phone || undefined,
                role: addForm.role,
                password: addForm.password,
                department_id: addForm.department_id ? Number(addForm.department_id) : null,
                ...(addForm.role === 'DOCTOR'
                  ? {
                      specialization: addForm.specialization || undefined,
                      license_number: addForm.license_number || undefined,
                      qualification: addForm.qualification || undefined,
                      experience_years: Number(addForm.experience_years || 0),
                      consultation_fee: Number(addForm.consultation_fee || 500),
                    }
                  : {}),
              });
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="add-staff-name">Full Name</Label>
                <Input
                  id="add-staff-name"
                  value={addForm.full_name}
                  onChange={(e) => setAddForm({ ...addForm, full_name: e.target.value })}
                  placeholder="Dr. Aarav Verma"
                  required
                />
              </div>
              <div>
                <Label htmlFor="add-staff-phone">Mobile Number</Label>
                <Input
                  id="add-staff-phone"
                  type="tel"
                  value={addForm.phone}
                  onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="add-staff-email">Work Email</Label>
              <Input
                id="add-staff-email"
                type="email"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                placeholder="staff@hospital.org"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="add-staff-role">Staff Role</Label>
                <Select
                  id="add-staff-role"
                  value={addForm.role}
                  onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                >
                  <option value="DOCTOR">Doctor</option>
                  <option value="RECEPTIONIST">Receptionist</option>
                  <option value="LAB_TECHNICIAN">Lab Technician</option>
                  <option value="PHARMACIST">Pharmacist</option>
                  <option value="ACCOUNTANT">Accountant</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="add-staff-dept">Department</Label>
                <Select
                  id="add-staff-dept"
                  value={addForm.department_id}
                  onChange={(e) => setAddForm({ ...addForm, department_id: e.target.value })}
                >
                  <option value="">Optional</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </div>
            </div>

            {addForm.role === 'DOCTOR' && (
              <div className="rounded-xl border border-border p-3 space-y-3 bg-muted/30">
                <p className="text-xs font-semibold text-teal-600 dark:text-teal-400">Physician Profile Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="add-doc-spec">Specialization</Label>
                    <Input
                      id="add-doc-spec"
                      value={addForm.specialization}
                      onChange={(e) => setAddForm({ ...addForm, specialization: e.target.value })}
                      placeholder="Cardiology"
                    />
                  </div>
                  <div>
                    <Label htmlFor="add-doc-license">License Number</Label>
                    <Input
                      id="add-doc-license"
                      value={addForm.license_number}
                      onChange={(e) => setAddForm({ ...addForm, license_number: e.target.value })}
                      placeholder="MMC-2026-..."
                    />
                  </div>
                  <div>
                    <Label htmlFor="add-doc-qual">Qualification</Label>
                    <Input
                      id="add-doc-qual"
                      value={addForm.qualification}
                      onChange={(e) => setAddForm({ ...addForm, qualification: e.target.value })}
                      placeholder="MBBS, MD"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="add-doc-exp">Exp (Yrs)</Label>
                      <Input
                        id="add-doc-exp"
                        type="number"
                        min="0"
                        value={addForm.experience_years}
                        onChange={(e) => setAddForm({ ...addForm, experience_years: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="add-doc-fee">Fee</Label>
                      <Input
                        id="add-doc-fee"
                        type="number"
                        min="0"
                        value={addForm.consultation_fee}
                        onChange={(e) => setAddForm({ ...addForm, consultation_fee: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="add-staff-password">Initial Password (min 12 chars)</Label>
              <div className="relative">
                <Input
                  id="add-staff-password"
                  type={showAddPassword ? 'text' : 'password'}
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  placeholder="Create or generate strong password"
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowAddPassword((p) => !p)}
                  aria-label={showAddPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showAddPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <PasswordStrengthAssistant
                password={addForm.password}
                personalInfo={addPersonalInfo}
                onGeneratePassword={(pwd) => setAddForm((prev) => ({ ...prev, password: pwd }))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={() => setOpenAdd(false)}>Cancel</Button>
              <Button
                type="submit"
                disabled={createStaffMut.isPending || !addPasswordEval.isValid || !addForm.full_name.trim() || !addForm.email.trim()}
              >
                {createStaffMut.isPending ? 'Adding Staff...' : 'Add Staff Member'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={openInvite} onOpenChange={setOpenInvite}>
        <DialogContent title="Invite Hospital Staff" description="Send an expiring single-use onboarding invitation.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              inviteMut.mutate({
                ...form,
                department_id: form.department_id ? Number(form.department_id) : null,
              });
            }}
            className="space-y-3"
          >
            <div><Label>Full Name</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></div>
            <div><Label>Work Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Role</Label>
                <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="DOCTOR">Doctor</option>
                  <option value="RECEPTIONIST">Receptionist</option>
                  <option value="LAB_TECHNICIAN">Lab Technician</option>
                  <option value="PHARMACIST">Pharmacist</option>
                  <option value="ACCOUNTANT">Accountant</option>
                </Select>
              </div>
              <div>
                <Label>Department</Label>
                <Select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>
                  <option value="">Optional</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </div>
            </div>
            {form.role === 'DOCTOR' && (
              <div><Label>Specialization</Label><Input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder="Cardiology" /></div>
            )}
            <div className="flex justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={() => setOpenInvite(false)}>Cancel</Button>
              <Button type="submit" disabled={inviteMut.isPending}>
                {inviteMut.isPending ? 'Sending...' : 'Send Invitation'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

export function HospitalDepartmentsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', head_doctor_name: '', floor: '', description: '' });

  const deptsQuery = useQuery({ queryKey: ['departments'], queryFn: () => departmentApi.list({ per_page: 100 }) });

  const createMut = useMutation({
    mutationFn: (payload) => departmentApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      setOpen(false);
      setForm({ code: '', name: '', head_doctor_name: '', floor: '', description: '' });
      toast({ title: 'Department created', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  const cols = [
    { header: 'Code', accessor: 'code', render: (r) => <span className="font-mono font-semibold text-xs">{r.code}</span> },
    { header: 'Department', accessor: 'name', render: (r) => <span className="font-medium">{r.name}</span> },
    { header: 'Head Doctor', accessor: 'head_doctor_name' },
    { header: 'Floor', accessor: 'floor' },
    { header: 'Status', render: (r) => <Badge variant={r.is_active ? 'success' : 'secondary'}>{r.is_active ? 'ACTIVE' : 'INACTIVE'}</Badge> },
  ];

  return (
    <AppShell title="Hospital Departments">
      {deptsQuery.isLoading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          columns={cols}
          data={deptsQuery.data?.data || []}
          actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add Department</Button>}
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add Department">
          <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(form); }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="PED" required /></div>
              <div><Label>Floor</Label><Input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} placeholder="2nd Floor" /></div>
            </div>
            <div><Label>Department Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div><Label>Department Head</Label><Input value={form.head_doctor_name} onChange={(e) => setForm({ ...form, head_doctor_name: e.target.value })} /></div>
            <div><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={createMut.isPending}>Save Department</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

export function HospitalSettingsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const hospQuery = useQuery({ queryKey: ['current-hospital'], queryFn: () => hospitalApi.current() });
  const [form, setForm] = useState(null);

  const hospital = form || hospQuery.data?.data;

  const updateMut = useMutation({
    mutationFn: (payload) => hospitalApi.updateSettings(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['current-hospital'] });
      toast({ title: 'Hospital profile updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  if (hospQuery.isLoading) return <AppShell title="Hospital Profile & Settings"><LoadingSkeleton /></AppShell>;

  return (
    <AppShell title="Hospital Profile & Settings">
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4 text-teal-600" /> {hospital?.name}</CardTitle>
          <CardDescription>Tenant Code: {hospital?.code} • Plan: {hospital?.subscription_plan}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate(hospital);
            }}
            className="space-y-3"
          >
            <div><Label>Hospital Name</Label><Input value={hospital?.name || ''} onChange={(e) => setForm({ ...hospital, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input value={hospital?.email || ''} onChange={(e) => setForm({ ...hospital, email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={hospital?.phone || ''} onChange={(e) => setForm({ ...hospital, phone: e.target.value })} /></div>
            </div>
            <div><Label>Address</Label><Input value={hospital?.address || ''} onChange={(e) => setForm({ ...hospital, address: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>City</Label><Input value={hospital?.city || ''} onChange={(e) => setForm({ ...hospital, city: e.target.value })} /></div>
              <div><Label>State</Label><Input value={hospital?.state || ''} onChange={(e) => setForm({ ...hospital, state: e.target.value })} /></div>
            </div>
            <Button type="submit" disabled={updateMut.isPending}>Save Changes</Button>
          </form>
        </CardContent>
      </Card>
    </AppShell>
  );
}

export function HospitalAuditLogsPage() {
  const logsQuery = useQuery({ queryKey: ['hospital-audit-logs'], queryFn: () => opsApi.auditLogs({ per_page: 100 }) });
  return (
    <AppShell title="Hospital Audit Logs">
      {logsQuery.isLoading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          columns={[
            { header: 'Timestamp', render: (r) => <span className="text-xs">{formatDateTime(r.created_at)}</span> },
            { header: 'Actor', accessor: 'actor_name' },
            { header: 'Role', accessor: 'actor_role', render: (r) => <Badge variant="secondary">{r.actor_role}</Badge> },
            { header: 'Action', accessor: 'action', render: (r) => <span className="font-mono text-xs">{r.action}</span> },
            { header: 'Resource', render: (r) => `${r.resource_type} #${r.resource_id || '-'}` },
            { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
          ]}
          data={logsQuery.data?.data || []}
        />
      )}
    </AppShell>
  );
}
