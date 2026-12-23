'use client';

import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Calendar, FileText, Clock, Lock, Megaphone } from 'lucide-react';
import { NairaSign } from '@/components/icons/naira-sign';
import {
  DashboardError, DashboardHeader, DashboardLoading, EmptyNote, NoticeList, Panel, ShortcutIcon, Shortcuts, onWine, shortcut,
} from './parts';
import { useDashboardData } from '@/hooks/use-dashboard-data';

export function StudentDashboard() {
  const { user } = useAuth();
  const { dashboardStats, results: allResults, feeTransactions, announcements, studentProfile, isLoading, error } = useDashboardData();

  if (!user) return null;

  // Calculate attendance percentage (mock for now - would come from API)
  const attendancePercentage = 87;

  // Calculate fee summary
  // Prefer backend-computed pending fees for the current academic session if available.
  const backendPendingFees = dashboardStats?.pendingFees ?? 0;

  // Filter results to only show those from the student's current academic year
  const currentYearResults = allResults.filter(result =>
    studentProfile?.classAcademicYearId
      ? result.academicYearId === studentProfile.classAcademicYearId
      : true // If no academic year available, show all results
  );

  // For access control we only care if FIRST TERM results are paid
  const firstTermResults = currentYearResults.filter(result => result.term === 'first');

  // Consider the current year "paid" for result access if at least one
  // first-term result has payment_status = true (backend already checks
  // that the fee payment for that term/year is fully paid).
  const hasPaidCurrentYearFees = firstTermResults.some(r => r.payment_status);

  const recentAnnouncements = announcements.slice(0, 3);

  if (isLoading) return <DashboardLoading />;
  if (error) return <DashboardError message={error} />;

  const overdueCount = feeTransactions.filter(ft => ft.status === 'overdue').length;
  const pendingCount = feeTransactions.filter(ft => ft.status === 'pending' || ft.status === 'partial').length;

  const details = studentProfile
    ? [
        { label: 'Student ID', value: studentProfile.studentId },
        { label: 'Class', value: studentProfile.class },
        { label: 'Section', value: studentProfile.section },
        { label: 'Admission date', value: new Date(studentProfile.admissionDate).toLocaleDateString() },
        ...(user.email ? [{ label: 'Email', value: user.email }] : []),
        ...(user.phone ? [{ label: 'Phone', value: user.phone }] : []),
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DashboardHeader
        title={`Welcome back, ${user.firstName}`}
        text="Here is what is happening with your studies."
        actions={
          <>
            <Button disabled={!hasPaidCurrentYearFees} className={onWine.solid}>
              {hasPaidCurrentYearFees ? <FileText /> : <Lock />}
              {hasPaidCurrentYearFees ? 'View Results' : 'Results Locked'}
            </Button>
            <Button variant="outline" asChild className={onWine.line}>
              <Link href="/dashboard/fees"><NairaSign /> Pay Fees</Link>
            </Button>
          </>
        }
        figures={[
          { label: 'Class', value: studentProfile?.class || 'Not Assigned' },
          { label: 'Attendance', value: `${attendancePercentage}%`, note: 'This month' },
          { label: 'Pending fees', value: `₦${backendPendingFees.toLocaleString()}`, note: `${overdueCount} overdue` },
          {
            label: 'Fee status',
            value: overdueCount > 0 ? `${overdueCount} overdue` : pendingCount > 0 ? `${pendingCount} pending` : 'All clear',
          },
        ]}
      />

      <Shortcuts>
        <Button variant="outline" className={shortcut}>
          <ShortcutIcon icon={FileText} /> View All Results
        </Button>
        <Button variant="outline" className={shortcut} asChild>
          <Link href="/dashboard/fees"><ShortcutIcon icon={NairaSign} /> Pay School Fees</Link>
        </Button>
        <Button variant="outline" className={shortcut}>
          <ShortcutIcon icon={Calendar} /> Check Attendance
        </Button>
        <Button variant="outline" className={shortcut}>
          <ShortcutIcon icon={Clock} /> View Timetable
        </Button>
      </Shortcuts>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Your profile">
          {studentProfile ? (
            <>
              <div className="flex items-center gap-4">
                <Avatar className="size-14">
                  <AvatarFallback className="bg-ochre font-display text-xl font-bold text-[oklch(0.285_0.085_17)]">
                    {user.firstName?.[0]}{user.lastName?.[0]}
                  </AvatarFallback>
                </Avatar>
                <p className="font-display text-2xl font-bold">{user.firstName} {user.lastName}</p>
              </div>
              <dl className="mt-5 divide-y border-t">
                {details.map(row => (
                  <div key={row.label} className="flex justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd className="min-w-0 text-right font-medium break-words">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <EmptyNote icon={FileText} title="Your profile details are not available yet." />
          )}
        </Panel>

        <Panel title="Announcements" text="Latest school updates">
          {recentAnnouncements.length > 0 ? (
            <NoticeList
              notices={recentAnnouncements.map(a => ({
                id: a.id, title: a.title, content: a.content, priority: a.priority,
                foot: new Date(a.createdAt).toLocaleDateString(),
              }))}
            />
          ) : (
            <EmptyNote icon={Megaphone} title="No announcements" />
          )}
        </Panel>
      </div>
    </div>
  );
}
