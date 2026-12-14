import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Building2, CheckCircle2, Plus, Settings, ShieldAlert, Users } from 'lucide-react';
import { hospitalApi, opsApi, userApi } from '@/services/endpoints';
import { extractErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { AppShell } from '@/components/layout/AppShell';
import { StatCard } from '@/components/common/StatCard';
import { ConfirmDialog, ErrorState, LoadingSkeleton } from '@/components/common/StateViews';
import { PlatformHospitalChart } from '@/components/dashboard/AnalyticsCharts';
import { DataTable } from '@/components/tables/DataTable';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { formatDateTime } from '@/utils/cn';

export function SuperAdminDashboard() {
  const analyticsQuery = useQuery({
    queryKey: ['platform-analytics'],
    queryFn: () => opsApi.platformAnalytics(),
  });

  if (analyticsQuery.isLoading) {
    return (
      <AppShell title="Platform Control Center">
        <LoadingSkeleton />
      </AppShell>
    );
  }
  if (analyticsQuery.isError) {
    return (
      <AppShell title="Platform Control Center">
        <ErrorState message={extractErrorMessage(analyticsQuery.error)} onRetry={analyticsQuery.refetch} />
      </AppShell>
    );
  }

  const summary = analyticsQuery.data?.data?.summary || {};
  const hospitals = analyticsQuery.data?.data?.hospitals || [];

  return (
    <AppShell title="Platform Control Center">
      <div className="space-y-6">
        <div className="rounded-3xl mc-glass p-6 bg-gradient-to-r from-cyan-500/15 via-navy-900/30 to-violet-500/15 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">Multi-Tenant SaaS Governance</p>
            <h2 className="text-2xl font-bold mt-1">Platform Operations Overview</h2>
            <p className="text-xs text-muted-foreground mt-1">Monitor registered hospital tenants, active users, subscriptions, and compliance telemetry.</p>
          </div>
          <Badge variant="info">AWS ap-south-1 • Zero Clinical Access</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Registered Hospitals" value={summary.total_hospitals ?? 0} subtitle={`${summary.active_hospitals ?? 0} active`} icon={Building2} accent="cyan" />
          <StatCard title="Total Platform Users" value={summary.total_users ?? 0} subtitle="Across all tenants" icon={Users} accent="violet" />
          <StatCard title="Active Doctors" value={summary.total_doctors ?? 0} subtitle="Verified physicians" icon={Activity} accent="emerald" />
          <StatCard title="Suspended Tenants" value={summary.suspended_hospitals ?? 0} subtitle={`${summary.total_appointments ?? 0} total bookings`} icon={ShieldAlert} accent="amber" />
        </div>

        <PlatformHospitalChart hospitals={hospitals} />

        <Card>
          <CardHeader>
            <CardTitle>Tenant Isolation Notice</CardTitle>
            <CardDescription>
              Super Admin access is restricted to platform governance, hospital onboarding, subscriptions, and system audit telemetry. Confidential clinical records remain isolated per hospital.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </AppShell>
  );
}

export function SuperAdminHospitalsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [createdInvite, setCreatedInvite] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    registration_number: '',
    subscription_plan: 'ENTERPRISE',
    admin_name: '',
    admin_email: '',
  });

  const hospitalsQuery = useQuery({
    queryKey: ['super-hospitals'],
    queryFn: () => hospitalApi.list({ per_page: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => hospitalApi.register(payload),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['super-hospitals'] });
      qc.invalidateQueries({ queryKey: ['platform-analytics'] });
      setOpenCreate(false);
      setCreatedInvite(res.data?.admin_invitation || null);
      toast({ title: 'Hospital registered', description: 'Hospital and admin invitation created.', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Registration failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => hospitalApi.updateStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-hospitals'] });
      setConfirmTarget(null);
      toast({ title: 'Hospital status updated', variant: 'success' });
    },
    onError: (err) => toast({ title: 'Update failed', description: extractErrorMessage(err), variant: 'error' }),
  });

  const subMutation = useMutation({
    mutationFn: ({ id, plan }) => hospitalApi.updateSubscription(id, { subscription_plan: plan, subscription_status: 'ACTIVE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-hospitals'] });
      toast({ title: 'Subscription plan updated', variant: 'success' });
    },
  });

  const hospitals = hospitalsQuery.data?.data || [];

  const columns = [
    { header: 'Code', accessor: 'code', render: (r) => <span className="font-mono font-semibold text-xs">{r.code}</span> },
    {
      header: 'Hospital',
      accessor: 'name',
      render: (r) => (
        <div>
          <p className="font-medium text-foreground">{r.name}</p>
          <p className="text-xs text-muted-foreground">{r.city}, {r.state}</p>
        </div>
      ),
    },
    {
      header: 'Plan',
      accessor: 'subscription_plan',
      render: (r) => (
        <Select
          value={r.subscription_plan}
          onChange={(e) => subMutation.mutate({ id: r.id, plan: e.target.value })}
          className="h-8 w-32 text-xs"
          aria-label={`Subscription plan for ${r.name}`}
        >
          <option value="STARTER">STARTER</option>
          <option value="GROWTH">GROWTH</option>
          <option value="ENTERPRISE">ENTERPRISE</option>
        </Select>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge>,
    },
    {
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          {r.status !== 'ACTIVE' ? (
            <Button size="sm" onClick={() => setConfirmTarget({ id: r.id, name: r.name, nextStatus: 'ACTIVE' })}>
              Activate
            </Button>
          ) : (
            <Button size="sm" variant="destructive" onClick={() => setConfirmTarget({ id: r.id, name: r.name, nextStatus: 'SUSPENDED' })}>
              Suspend
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <AppShell title="Hospitals & Tenants">
      {createdInvite?.dev_invitation_token && (
        <div className="mb-4 p-4 rounded-xl border border-teal-300 bg-teal-50 dark:bg-teal-950/40 text-xs flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-teal-800 dark:text-teal-200 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> Hospital Admin Invitation Issued for {createdInvite.email}
            </p>
            <p className="mt-1 font-mono text-foreground break-all">Token: {createdInvite.dev_invitation_token}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setCreatedInvite(null)}>Dismiss</Button>
        </div>
      )}

      {hospitalsQuery.isLoading ? (
        <LoadingSkeleton />
      ) : (
        <DataTable
          columns={columns}
          data={hospitals}
          searchPlaceholder="Search hospitals by name, code, or city..."
          filterKey="status"
          filterOptions={[
            { label: 'Active', value: 'ACTIVE' },
            { label: 'Pending', value: 'PENDING' },
            { label: 'Suspended', value: 'SUSPENDED' },
          ]}
          actions={
            <Button onClick={() => setOpenCreate(true)}>
              <Plus className="h-4 w-4" /> Register Hospital
            </Button>
          }
        />
      )}

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent title="Register New Hospital Tenant" description="Creates a hospital tenant and invites its Hospital Admin.">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Hospital Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="APOL-DEL" required /></div>
              <div><Label>Registration No.</Label><Input value={form.registration_number} onChange={(e) => setForm({ ...form, registration_number: e.target.value })} placeholder="REG-2026-88" required /></div>
            </div>
            <div><Label>Hospital Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Official Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
            </div>
            <div><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>City</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required /></div>
              <div><Label>State</Label><Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required /></div>
            </div>
            <div className="pt-2 border-t border-border">
              <p className="text-xs font-semibold mb-2 text-teal-600">Initial Hospital Admin Invitation</p>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Admin Full Name</Label><Input value={form.admin_name} onChange={(e) => setForm({ ...form, admin_name: e.target.value })} required /></div>
                <div><Label>Admin Email</Label><Input type="email" value={form.admin_email} onChange={(e) => setForm({ ...form, admin_email: e.target.value })} required /></div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Registering...' : 'Create Hospital'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(v) => !v && setConfirmTarget(null)}
        title={`${confirmTarget?.nextStatus === 'ACTIVE' ? 'Activate' : 'Suspend'} ${confirmTarget?.name}?`}
        description="This immediately updates tenant access for all staff and users belonging to this hospital."
        confirmLabel={confirmTarget?.nextStatus === 'ACTIVE' ? 'Activate Hospital' : 'Suspend Hospital'}
        variant={confirmTarget?.nextStatus === 'ACTIVE' ? 'default' : 'destructive'}
        loading={statusMutation.isPending}
        onConfirm={() => statusMutation.mutate({ id: confirmTarget.id, status: confirmTarget.nextStatus })}
      />
    </AppShell>
  );
}

export function SuperAdminUsersPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const usersQuery = useQuery({ queryKey: ['super-users'], queryFn: () => userApi.list({ per_page: 100 }) });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => userApi.updateStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-users'] });
      toast({ title: 'User status updated', variant: 'success' });
    },
  });

  const columns = [
    { header: 'Name', accessor: 'full_name', render: (r) => <span className="font-medium">{r.full_name}</span> },
    { header: 'Email', accessor: 'email' },
    {
      header: 'Memberships',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {r.is_super_admin ? <Badge variant="info">SUPER_ADMIN</Badge> : null}
          {(r.memberships || []).map((m) => (
            <Badge key={m.id} variant="secondary">{m.hospital_code}: {m.role}</Badge>
          ))}
        </div>
      ),
    },
    { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
    {
      header: 'Action',
      render: (r) =>
        !r.is_super_admin && (
          <Button
            size="sm"
            variant={r.status === 'ACTIVE' ? 'destructive' : 'outline'}
            onClick={() => statusMut.mutate({ id: r.id, status: r.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' })}
          >
            {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
          </Button>
        ),
    },
  ];

  return (
    <AppShell title="Platform Users">
      {usersQuery.isLoading ? <LoadingSkeleton /> : <DataTable columns={columns} data={usersQuery.data?.data || []} />}
    </AppShell>
  );
}

export function SuperAdminAuditLogsPage() {
  const logsQuery = useQuery({ queryKey: ['platform-audit-logs'], queryFn: () => opsApi.auditLogs({ per_page: 100 }) });
  const columns = [
    { header: 'Time', render: (r) => <span className="text-xs whitespace-nowrap">{formatDateTime(r.created_at)}</span> },
    { header: 'Actor', accessor: 'actor_name' },
    { header: 'Role', accessor: 'actor_role', render: (r) => <Badge variant="secondary">{r.actor_role || 'SYSTEM'}</Badge> },
    { header: 'Action', accessor: 'action', render: (r) => <span className="font-mono text-xs">{r.action}</span> },
    { header: 'Resource', render: (r) => `${r.resource_type} #${r.resource_id || '-'}` },
    { header: 'Status', accessor: 'status', render: (r) => <Badge variant={statusVariant(r.status)}>{r.status}</Badge> },
  ];

  return (
    <AppShell title="System Activity Logs">
      {logsQuery.isLoading ? <LoadingSkeleton /> : <DataTable columns={columns} data={logsQuery.data?.data || []} />}
    </AppShell>
  );
}

export function SuperAdminSettingsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceMsg, setMaintenanceMsg] = useState('All systems operational');

  const settingsQuery = useQuery({
    queryKey: ['platform-settings'],
    queryFn: () => hospitalApi.platformSettings(),
  });

  const saveMut = useMutation({
    mutationFn: (payload) => hospitalApi.savePlatformSetting(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['platform-settings'] });
      toast({ title: 'Platform setting saved', variant: 'success' });
    },
  });

  return (
    <AppShell title="Platform Settings">
      <div className="grid gap-6 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Settings className="h-4 w-4 text-teal-600" /> Maintenance & Governance</CardTitle>
            <CardDescription>Configure global MediCloude platform flags stored in MySQL.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl border border-border">
              <div>
                <p className="text-sm font-medium">Maintenance Mode</p>
                <p className="text-xs text-muted-foreground">Display maintenance banner across all hospital workspaces</p>
              </div>
              <input
                type="checkbox"
                checked={maintenanceEnabled}
                onChange={(e) => setMaintenanceEnabled(e.target.checked)}
                className="h-4 w-4 accent-teal-600"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Status Banner Message</Label>
              <Input value={maintenanceMsg} onChange={(e) => setMaintenanceMsg(e.target.value)} />
            </div>
            <Button
              onClick={() =>
                saveMut.mutate({
                  setting_key: 'maintenance_mode',
                  setting_value: { enabled: maintenanceEnabled, message: maintenanceMsg },
                  description: 'Global platform maintenance toggle',
                })
              }
              disabled={saveMut.isPending}
            >
              Save Platform Configuration
            </Button>
            <div className="pt-4 border-t border-border space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase">Persisted Settings</p>
              {(settingsQuery.data?.data || []).map((s) => (
                <div key={s.id} className="text-xs p-2.5 rounded-lg bg-muted/50 font-mono">
                  {s.setting_key}: {JSON.stringify(s.setting_value)}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
