'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, BookOpen, AlertTriangle, CheckCircle, MessageSquare, GraduationCap, Eye, EyeOff } from 'lucide-react';
import {
  DashboardError, DashboardHeader, DashboardLoading, Panel, PersonRow, ShortcutIcon, Shortcuts, onWine, shortcut,
} from './parts';
import { NairaSign } from '@/components/icons/naira-sign';
import { dashboardApi, feesApi, promotionApi, fetchAcademicYears, toggleResultsVisibility } from '@/lib/api';
import { DashboardStats } from '@/types';
import { toast } from 'sonner';

type StudentStatus = 'promote' | 'repeat' | 'graduated';

interface PreviewStudent {
  student_id: number;
  student_name: string;
  student_number: string;
  current_class: string | null;
  current_grade: number | null;
  next_class: string | null;
  can_promote: boolean;
}

interface AcademicYear {
  id: number;
  name: string;
  is_active: boolean;
}

export function ManagementDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);

  // Promotion dialog state
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [fromYear, setFromYear] = useState<string>('');
  const [toYear, setToYear] = useState<string>('');
  const [previewStudents, setPreviewStudents] = useState<PreviewStudent[]>([]);
  const [studentStatuses, setStudentStatuses] = useState<Record<number, StudentStatus>>({});
  const [previewing, setPreviewing] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [togglingResults, setTogglingResults] = useState<string | null>(null);
  const [activeYearVisibility, setActiveYearVisibility] = useState({
    results_visible: false,
    first_term_visible: false,
    second_term_visible: false,
    third_term_visible: false,
  });
  const [activeYearId, setActiveYearId] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        // Fetch dashboard stats
        const [dashboardStats, yearsData] = await Promise.all([
          dashboardApi.getStats(),
          fetchAcademicYears(),
        ]);
        setStats(dashboardStats);
        const active = yearsData.find((y: any) => y.is_active) || yearsData[0];
        if (active) {
          setActiveYearId(active.id.toString());
          setActiveYearVisibility({
            results_visible: active.results_visible ?? false,
            first_term_visible: active.first_term_visible ?? false,
            second_term_visible: active.second_term_visible ?? false,
            third_term_visible: active.third_term_visible ?? false,
          });
        }

        // Fetch recent fee transactions for the financial overview
        try {
          const payments = await feesApi.getPayments();
          // Get the most recent 3 transactions
          setRecentTransactions(payments.slice(0, 3));
        } catch (error) {
          console.error('Failed to fetch recent transactions:', error);
          setRecentTransactions([]);
        }

      } catch (error) {
        toast.error('Failed to load dashboard data');
        console.error('Dashboard data error:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const openPromoteDialog = async () => {
    setPromoteOpen(true);
    setPreviewLoaded(false);
    setPreviewStudents([]);
    setStudentStatuses({});
    try {
      const years = await fetchAcademicYears();
      setAcademicYears(years);
      const active = years.find((y: AcademicYear) => y.is_active) || years[0];
      if (active) {
        setFromYear(active.id.toString());
        setActiveYearId(active.id.toString());
        setActiveYearVisibility({
          results_visible: active.results_visible ?? false,
          first_term_visible: active.first_term_visible ?? false,
          second_term_visible: active.second_term_visible ?? false,
          third_term_visible: active.third_term_visible ?? false,
        });
      }
    } catch {
      toast.error('Failed to load academic years');
    }
  };

  const handlePreview = async () => {
    if (!fromYear || !toYear) {
      toast.error('Select both academic years');
      return;
    }
    setPreviewing(true);
    try {
      const result = await promotionApi.preview(Number(fromYear), Number(toYear));
      setPreviewStudents(result.students);
      const statuses: Record<number, StudentStatus> = {};
      result.students.forEach(s => { statuses[s.student_id] = 'promote'; });
      setStudentStatuses(statuses);
      setPreviewLoaded(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load preview');
    } finally {
      setPreviewing(false);
    }
  };

  const handlePromote = async () => {
    if (!fromYear || !toYear) return;
    setPromoting(true);
    try {
      const repeated  = Object.entries(studentStatuses).filter(([, v]) => v === 'repeat').map(([k]) => Number(k));
      const graduated = Object.entries(studentStatuses).filter(([, v]) => v === 'graduated').map(([k]) => Number(k));
      const result = await promotionApi.execute({
        from_academic_year: Number(fromYear),
        to_academic_year: Number(toYear),
        repeated_student_ids: repeated,
        graduated_student_ids: graduated,
      });
      toast.success(result.message);
      if (result.no_class_found.length > 0) {
        toast.warning(`${result.no_class_found.length} student(s) could not be assigned — check that classes exist in the new year.`);
      }
      setPromoteOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Promotion failed');
    } finally {
      setPromoting(false);
    }
  };

  if (!user) return null;

  if (loading) return <DashboardLoading />;
  if (!stats) return <DashboardError />;

  const totalStudents = stats.totalStudents || 0;
  const totalStaff = stats.totalStaff || 0;
  const totalRevenue = stats.totalRevenue || 0;
  const pendingFees = stats.pendingFees || 0;
  const overdueAmount = Number(stats.overdue_amount) || 0;
  const totalExpected = Number(stats.total_expected) || (totalRevenue + pendingFees);
  const collectionRate = totalExpected > 0 ? Math.round((totalRevenue / totalExpected) * 100) : 0;
  const averageAttendance = stats.averageAttendance || 0;
  const topPerformers = stats.topPerformers || [];
  const recentResults = stats.recentResults || [];

  const initials = (name?: string) =>
    name ? name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) : 'U';

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DashboardHeader
        title={`Welcome back, ${user.firstName}`}
        text="Here is how the school is doing."
        actions={
          <Button asChild variant="outline" className={onWine.line}>
            <a href="/announcements"><MessageSquare /> Announcements</a>
          </Button>
        }
        figures={[
          { label: 'Students', value: totalStudents.toLocaleString() },
          { label: 'Teaching staff', value: totalStaff.toLocaleString() },
          { label: 'Total revenue', value: `₦${totalRevenue.toLocaleString()}` },
          { label: 'Average attendance', value: `${averageAttendance}%` },
        ]}
      />

      <Shortcuts>
        <a href="/management/students" className={shortcut}><ShortcutIcon icon={Users} /> Manage Students</a>
        <a href="/management/staff" className={shortcut}><ShortcutIcon icon={BookOpen} /> Manage Staff</a>
        <a href="/management/finance" className={shortcut}><ShortcutIcon icon={NairaSign} /> Finance</a>
        <button type="button" onClick={openPromoteDialog} className={shortcut}>
          <ShortcutIcon icon={GraduationCap} /> Promote Students
        </button>
      </Shortcuts>

      <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="School fees" text="Collected, pending and overdue">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-5xl leading-none font-bold tabular-nums sm:text-6xl">{collectionRate}%</span>
            <span className="text-lg text-muted-foreground">collected</span>
          </p>
          <Progress value={collectionRate} className="mt-5 h-4 bg-ochre/45 [&>[data-slot=progress-indicator]]:bg-success" />
          <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-3">
            {[
              { label: 'Collected', value: totalRevenue, dot: 'bg-success' },
              { label: 'Pending', value: pendingFees, dot: 'bg-ochre' },
              { label: 'Overdue', value: overdueAmount, dot: 'bg-destructive' },
            ].map(row => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 sm:block">
                <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className={`size-2.5 rounded-full ${row.dot}`} /> {row.label}
                </dt>
                <dd className="font-display text-xl font-bold tabular-nums sm:mt-1">₦{row.value.toLocaleString()}</dd>
              </div>
            ))}
          </dl>

          <h3 className="mt-7 mb-4 border-t pt-6 font-display text-lg font-bold">Recent transactions</h3>
          <div className="divide-y">
            {recentTransactions.length > 0 ? [...recentTransactions]
              .sort((a, b) => new Date(b.paymentDate || 0).getTime() - new Date(a.paymentDate || 0).getTime())
              .slice(0, 5)
              .map((transaction) => (
                <PersonRow
                  key={transaction.id}
                  initials={initials(transaction.studentName)}
                  name={transaction.studentName || 'Unknown Student'}
                  detail={<>{transaction.feeStructureName || 'School Fee'}, <span className="capitalize">{transaction.term || 'N/A'}</span></>}
                  right={
                    <>
                      <p className="font-semibold tabular-nums">₦{(transaction.totalAmount || 0).toLocaleString()}</p>
                      <Badge variant={transaction.status === 'paid' ? 'success' : 'secondary'} className="mt-1 capitalize">
                        {transaction.status || 'pending'}
                      </Badge>
                    </>
                  }
                />
              )) : (
              <p className="text-muted-foreground">No recent transactions</p>
            )}
          </div>
        </Panel>

        <div className="grid gap-5">
          <Panel title="Needs attention" text="Important items to look at">
            <ul className="divide-y">
              {overdueAmount > 0 && (
                <AlertRow icon={AlertTriangle} tone="bg-destructive/12 text-destructive" title="Overdue fee payments">
                  ₦{overdueAmount.toLocaleString()} outstanding from previous academic year(s)
                </AlertRow>
              )}
              {pendingFees > 0 && (
                <AlertRow icon={AlertTriangle} tone="bg-accent text-accent-foreground" title="Pending fees">
                  ₦{pendingFees.toLocaleString()} in fees not yet collected for the current year
                </AlertRow>
              )}
              {recentResults.length > 0 && (
                <AlertRow icon={CheckCircle} tone="bg-success/12 text-success" title="Recent results uploaded">
                  {recentResults.length} result{recentResults.length !== 1 ? 's' : ''} uploaded recently, latest by {(recentResults[0] as any)?.uploadedBy || 'a teacher'}
                </AlertRow>
              )}
              {overdueAmount === 0 && pendingFees === 0 && recentResults.length === 0 && (
                <AlertRow icon={CheckCircle} tone="bg-success/12 text-success" title="All clear">
                  No urgent items require attention right now
                </AlertRow>
              )}
            </ul>
          </Panel>

          {activeYearId && (
            <Panel title="Results visibility" text="Choose which terms students and parents can see. Fees must also be paid.">
              <div className="divide-y">
                {([
                  { key: 'first_term_visible', term: 'first' as const, label: 'First Term' },
                  { key: 'second_term_visible', term: 'second' as const, label: 'Second Term' },
                  { key: 'third_term_visible', term: 'third' as const, label: 'Third Term' },
                ] as { key: keyof typeof activeYearVisibility; term: 'first' | 'second' | 'third'; label: string }[]).map(({ key, term, label }) => {
                  const visible = activeYearVisibility[key];
                  return (
                    <div key={term} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium">{label}</span>
                        <Badge variant={visible ? 'success' : 'secondary'}>{visible ? 'Visible' : 'Hidden'}</Badge>
                      </div>
                      <Button
                        variant={visible ? 'outline' : 'default'}
                        className="w-28"
                        disabled={togglingResults === term}
                        onClick={async () => {
                          setTogglingResults(term);
                          try {
                            const res = await toggleResultsVisibility(activeYearId, !visible, term);
                            setActiveYearVisibility(prev => ({ ...prev, [key]: res[key] }));
                            toast.success(`${label} results ${res[key] ? 'visible' : 'hidden'} for students`);
                          } catch {
                            toast.error('Failed to update');
                          } finally {
                            setTogglingResults(null);
                          }
                        }}
                      >
                        {togglingResults === term ? 'Updating...' : visible
                          ? <><EyeOff />Hide</>
                          : <><Eye />Show</>
                        }
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Recent result uploads" text="Latest academic results added to the system">
          <div className="divide-y">
            {recentResults.length > 0 ? recentResults.map((result: any) => (
              <PersonRow
                key={result.id}
                initials={initials(result.studentName)}
                name={result.studentName || 'Unknown Student'}
                detail={<>{result.subjectName || 'Unknown Subject'}, <span className="capitalize">{result.term || 'N/A'}</span>, grade {result.grade || 'N/A'}</>}
                right={
                  <>
                    <p className="font-semibold tabular-nums">{result.marksObtained || 0}/{result.totalMarks || 100}</p>
                    <p className="max-w-28 truncate text-sm text-muted-foreground">{result.uploadedBy || 'System'}</p>
                  </>
                }
              />
            )) : (
              <p className="text-muted-foreground">No recent results available</p>
            )}
          </div>
        </Panel>

        <Panel title="Top performers" text="Students with the highest grades">
          <div className="divide-y">
            {topPerformers.length > 0 ? topPerformers.map((performer: any, index: number) => (
              <PersonRow
                key={`${performer.id}-${index}`}
                initials={initials(performer.name)}
                name={performer.name || 'Unknown Student'}
                detail={performer.class || 'N/A'}
                right={<span className="font-display text-2xl font-bold">{performer.grade || 'A+'}</span>}
              />
            )) : (
              <p className="text-muted-foreground">No top performers data available</p>
            )}
          </div>
        </Panel>
      </div>

      {/* Promote Students Dialog */}
      <Dialog open={promoteOpen} onOpenChange={setPromoteOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Promote Students</DialogTitle>
            <DialogDescription>
              Move students to the next grade for a new academic year. Mark students who are repeating or graduating before confirming.
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-4 mt-2">
            <div className="flex-1">
              <label className="text-sm font-medium mb-1 block">From Academic Year</label>
              <Select value={fromYear} onValueChange={setFromYear}>
                <SelectTrigger>
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map(y => (
                    <SelectItem key={y.id} value={y.id.toString()}>{y.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <label className="text-sm font-medium mb-1 block">To Academic Year</label>
              <Select value={toYear} onValueChange={setToYear}>
                <SelectTrigger>
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map(y => (
                    <SelectItem key={y.id} value={y.id.toString()}>{y.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button onClick={handlePreview} disabled={previewing || !fromYear || !toYear} variant="outline">
                {previewing ? 'Loading...' : 'Preview'}
              </Button>
            </div>
          </div>

          {previewLoaded && (
            <div className="flex-1 overflow-y-auto mt-4 border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="text-left p-3">Student</th>
                    <th className="text-left p-3">Current Class</th>
                    <th className="text-left p-3">Moving To</th>
                    <th className="text-left p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {previewStudents.map(s => (
                    <tr key={s.student_id} className="border-t">
                      <td className="p-3">
                        <p className="font-medium">{s.student_name}</p>
                        <p className="text-xs text-muted-foreground">{s.student_number}</p>
                      </td>
                      <td className="p-3">{s.current_class ?? '—'}</td>
                      <td className="p-3">
                        {studentStatuses[s.student_id] === 'graduated'
                          ? <span className="text-muted-foreground">Graduating</span>
                          : studentStatuses[s.student_id] === 'repeat'
                          ? <span className="text-amber-700 dark:text-amber-400">{s.current_class ?? '—'} (repeat)</span>
                          : s.next_class
                          ? s.next_class
                          : <span className="text-destructive">No class found</span>}
                      </td>
                      <td className="p-3">
                        <Select
                          value={studentStatuses[s.student_id] ?? 'promote'}
                          onValueChange={(v) => setStudentStatuses(prev => ({ ...prev, [s.student_id]: v as StudentStatus }))}
                        >
                          <SelectTrigger className="w-32 h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="promote">Promote</SelectItem>
                            <SelectItem value="repeat">Repeat</SelectItem>
                            <SelectItem value="graduated">Graduated</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {previewStudents.length === 0 && (
                <p className="text-center text-muted-foreground py-8">No students found in the selected academic year.</p>
              )}
            </div>
          )}

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setPromoteOpen(false)}>Cancel</Button>
            <Button
              onClick={handlePromote}
              disabled={!previewLoaded || promoting || previewStudents.length === 0}
            >
              {promoting ? 'Promoting...' : `Confirm Promotion (${previewStudents.length} students)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AlertRow({ icon: Icon, tone, title, children }: {
  icon: typeof AlertTriangle;
  tone: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3 py-4 first:pt-0 last:pb-0">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon className="size-5" /></span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{children}</p>
      </div>
    </li>
  );
}
