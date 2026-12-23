'use client';

import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Shield, Users, Settings, Database, AlertTriangle, CheckCircle, Activity } from 'lucide-react';
import { DashboardHeader, Panel, ShortcutIcon, Shortcuts, onWine, shortcut } from './parts';
import { mockUsers, mockStudents, mockStaff } from '@/lib/mock-data';

export function AdminDashboard() {
  const { user } = useAuth();

  if (!user) return null;

  // System stats
  const totalUsers = mockUsers.length;
  const totalStudents = mockStudents.length;
  const totalStaff = mockStaff.length;
  const systemUptime = '99.9%'; // Mock
  const activeUsers = Math.floor(totalUsers * 0.8); // Mock

  // Recent system activities (mock)
  const recentActivities = [
    {
      id: '1',
      action: 'User login',
      user: 'Sarah Johnson',
      timestamp: '2 minutes ago',
      type: 'auth',
    },
    {
      id: '2',
      action: 'Result uploaded',
      user: 'Mike Davis',
      timestamp: '15 minutes ago',
      type: 'academic',
    },
    {
      id: '3',
      action: 'Fee payment processed',
      user: 'Alice Brown',
      timestamp: '1 hour ago',
      type: 'finance',
    },
    {
      id: '4',
      action: 'System backup completed',
      user: 'System',
      timestamp: '6 hours ago',
      type: 'system',
    },
  ];

  const djangoAdmin = `${process.env.NEXT_PUBLIC_API_URL?.replace('/api', '')}/admin/`;

  const health = [
    { name: 'Database', detail: 'All connections healthy', status: 'Operational' },
    { name: 'API Services', detail: 'Response time: 45ms', status: 'Operational' },
    { name: 'File Storage', detail: '85% capacity used', status: 'Operational' },
    { name: 'Backup System', detail: 'Last backup: 6 hours ago', status: 'Warning' },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DashboardHeader
        title="System Administration"
        text="Monitor and manage the Laazeere Academy system."
        actions={
          <>
            <Button asChild className={onWine.solid}>
              <a href="/settings"><Settings /> Settings</a>
            </Button>
            <Button asChild variant="outline" className={onWine.line}>
              <a href={djangoAdmin} target="_blank"><Database /> Django Admin</a>
            </Button>
          </>
        }
        figures={[
          { label: 'Total users', value: totalUsers, note: 'All roles combined' },
          { label: 'Active users', value: activeUsers, note: 'Currently online' },
          { label: 'System uptime', value: systemUptime, note: 'Last 30 days' },
          { label: 'Data integrity', value: 'Excellent', note: 'All systems operational' },
        ]}
      />

      <Shortcuts>
        <a href="/management/students" className={shortcut}><ShortcutIcon icon={Users} /> Students</a>
        <a href="/management/staff" className={shortcut}><ShortcutIcon icon={Shield} /> Staff</a>
        <a href="/management/finance" className={shortcut}><ShortcutIcon icon={Activity} /> Finance</a>
        <a href={djangoAdmin} target="_blank" className={shortcut}><ShortcutIcon icon={Database} /> Django Admin</a>
      </Shortcuts>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="System health" text="Current status of all system components">
          <ul className="divide-y">
            {health.map(item => (
              <li key={item.name} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                {item.status === 'Warning'
                  ? <AlertTriangle className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  : <CheckCircle className="size-5 shrink-0 text-success" />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-sm text-muted-foreground">{item.detail}</p>
                </div>
                <Badge variant={item.status === 'Warning' ? 'outline' : 'success'}>{item.status}</Badge>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Recent activity" text="Latest system events and user actions">
          <ul className="divide-y">
            {recentActivities.map(activity => (
              <li key={activity.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-medium">{activity.action}</p>
                <p className="text-sm text-muted-foreground">by {activity.user}, {activity.timestamp}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="User management" text="Overview of all user accounts in the system">
        <dl className="grid gap-6 sm:grid-cols-3">
          {[
            { label: 'Students', value: totalStudents, note: 'Active accounts' },
            { label: 'Staff members', value: totalStaff, note: 'Teaching faculty' },
            { label: 'Parents', value: mockUsers.filter(u => u.role === 'parent').length, note: 'Guardian accounts' },
          ].map(item => (
            <div key={item.label}>
              <dt className="font-medium">{item.label}</dt>
              <dd className="font-display text-4xl font-bold tabular-nums">{item.value}</dd>
              <dd className="text-sm text-muted-foreground">{item.note}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
