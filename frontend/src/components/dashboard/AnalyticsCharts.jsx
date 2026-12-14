import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const CHART_COLORS = ['#0d9488', '#06b6d4', '#1422b6', '#f59e0b', '#10b981'];

export function DepartmentWorkloadChart({ data = [] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Department Workload</CardTitle>
        <CardDescription>Appointments & doctors across hospital departments</CardDescription>
      </CardHeader>
      <CardContent className="h-72">
        {data.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            No department data yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="department" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="appointments" name="Appointments" fill="#0d9488" radius={[6, 6, 0, 0]} />
              <Bar dataKey="doctors" name="Doctors" fill="#06b6d4" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function PlatformHospitalChart({ hospitals = [] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tenant Activity Overview</CardTitle>
        <CardDescription>Active users and appointments per registered hospital</CardDescription>
      </CardHeader>
      <CardContent className="h-72">
        {hospitals.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            No hospitals registered yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={hospitals} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="code" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="users_count" name="Active Users" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              <Bar dataKey="appointments_count" name="Appointments" fill="#0d9488" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function BedOccupancyChart({ available = 0, occupied = 0, maintenance = 0 }) {
  const pieData = [
    { name: 'Available', value: available },
    { name: 'Occupied', value: occupied },
    { name: 'Maintenance', value: maintenance },
  ].filter((d) => d.value > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bed Occupancy Status</CardTitle>
        <CardDescription>Real-time inpatient bed capacity</CardDescription>
      </CardHeader>
      <CardContent className="h-72">
        {pieData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            No beds configured yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={4}>
                {pieData.map((_, idx) => (
                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
