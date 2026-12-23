'use client';

import { useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, Upload, TrendingUp, Calendar, Settings } from 'lucide-react';
import {
  DashboardError, DashboardHeader, DashboardLoading, EmptyNote, NoticeList, Panel, PersonRow, ShortcutIcon, Shortcuts, onWine, shortcut,
} from './parts';
import { usersApi, resultsApi, announcementsApi, handleApiError } from '@/lib/api';
import { Student, Result, Staff, Announcement } from '@/types';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';

function useStaffDashboardData() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [staffProfile, setStaffProfile] = useState<Staff | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStaffData = async () => {
      if (!user || user.role !== 'staff') return;

      try {
        setIsLoading(true);
        setError(null);

        // Fetch staff profile, students, results, and announcements
        console.log('Loading staff dashboard data...');
        const [staffData, studentsData, resultsData, announcementsData] = await Promise.all([
          usersApi.getStaff().catch((error) => { console.error('Failed to load staff:', error); return []; }),
          usersApi.getStudents().catch((error) => { console.error('Failed to load students:', error); return []; }),
          resultsApi.getList().catch((error) => { console.error('Failed to load results:', error); return []; }),
          announcementsApi.getList().catch((error) => { console.error('Failed to load announcements:', error); return []; }),
        ]);

        console.log(`Loaded: ${staffData.length} staff, ${studentsData.length} students, ${resultsData.length} results, ${announcementsData.length} announcements`);

        // Find the current user's staff profile
        const currentStaff = staffData.find((s: Staff) => s.user.id === user.id);
        setStaffProfile(currentStaff || null);

        setStudents(studentsData);
        setResults(resultsData);
        setAnnouncements(announcementsData);
      } catch (err) {
        setError(handleApiError(err));
      } finally {
        setIsLoading(false);
      }
    };

    fetchStaffData();
  }, [user]);

  return {
    students,
    staffProfile,
    results,
    announcements,
    isLoading,
    error,
  };
}

export function StaffDashboard() {
  const { user } = useAuth();
  const { students, staffProfile, results, announcements, isLoading, error } = useStaffDashboardData();

  // Filter students for this staff member (only students in their assigned class, by class ID)
  const assignedStudents = useMemo(() => {
    if (!staffProfile) return [];
    if (!staffProfile.assignedClassId) {
      return [];
    }
    return students.filter(student => student.classId === staffProfile.assignedClassId);
  }, [students, staffProfile]);

  // The list opens A–Z by name; the toggle switches it to student ID order.
  const [studentOrder, setStudentOrder] = useState<'name' | 'id'>('name');
  const sortedStudents = useMemo(() => {
    const byName = (a: Student, b: Student) =>
      `${a.user.firstName} ${a.user.lastName}`.trim().localeCompare(
        `${b.user.firstName} ${b.user.lastName}`.trim(),
        undefined,
        { sensitivity: 'base' }
      );
    // numeric: true so LAZ-SS-0009 comes before LAZ-SS-0010 whatever the padding.
    const byId = (a: Student, b: Student) =>
      (a.studentId || '').localeCompare(b.studentId || '', undefined, { numeric: true, sensitivity: 'base' });
    return [...assignedStudents].sort((a, b) =>
      studentOrder === 'id' ? byId(a, b) || byName(a, b) : byName(a, b) || byId(a, b)
    );
  }, [assignedStudents, studentOrder]);

  // Results for this staff's assigned class academic year only (no other years)
  const resultsInMyClassYear = useMemo(() => {
    if (!staffProfile?.assignedClassAcademicYearId) return results;
    return results.filter(r => r.academicYearId === staffProfile.assignedClassAcademicYearId);
  }, [results, staffProfile?.assignedClassAcademicYearId]);

  // Filter results uploaded by this staff (only in their class's academic year)
  const recentUploads = useMemo(() => {
    return resultsInMyClassYear
      .filter(r => r.teacherId === user?.id)
      .slice(0, 3);
  }, [resultsInMyClassYear, user?.id]);

  // Calculate statistics (only for this class's academic year)
  const totalAssignedStudents = assignedStudents.length;
  const pendingResults = resultsInMyClassYear.filter(r => r.teacherId === user?.id && !r.grade).length;
  const avgClassPerformance = resultsInMyClassYear.length > 0
    ? Math.round(resultsInMyClassYear.reduce((sum, r) => sum + r.percentage, 0) / resultsInMyClassYear.length)
    : 0;


  if (!user) return null;

  if (isLoading) return <DashboardLoading />;
  if (error) return <DashboardError message={error} />;

  const myResults = resultsInMyClassYear.filter(r => r.teacherId === user?.id);
  const classCount = staffProfile?.assignedClasses?.length ?? 0;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DashboardHeader
        title={`Welcome back, ${user.firstName}`}
        text="Your class and your results at a glance."
        actions={
          <>
            <Button asChild className={onWine.solid}>
              <a href="/dashboard/results/upload"><Upload /> Upload Results</a>
            </Button>
            <Button asChild variant="outline" className={onWine.line}>
              <a href="/attendance"><Calendar /> Attendance</a>
            </Button>
          </>
        }
        figures={[
          { label: 'My students', value: totalAssignedStudents, note: 'In your classes' },
          { label: 'Results uploaded', value: recentUploads.length, note: 'Recent uploads' },
          { label: 'Subjects taught', value: new Set(myResults.map(r => r.subjectId)).size, note: 'Different subjects' },
          { label: 'Average performance', value: `${avgClassPerformance}%`, note: 'Student average' },
        ]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Panel
          title="My students"
          text={`Students in your assigned classes${classCount > 0 ? ` (${classCount} class${classCount !== 1 ? 'es' : ''})` : ''}`}
          action={assignedStudents.length > 1 && (
            <Tabs value={studentOrder} onValueChange={(value) => setStudentOrder(value as 'name' | 'id')}>
              <TabsList aria-label="Sort students">
                <TabsTrigger value="name">A–Z by name</TabsTrigger>
                <TabsTrigger value="id">By ID</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        >
          {assignedStudents.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Roll No</TableHead>
                  <TableHead>Performance</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedStudents.map((student) => {
                  // Average performance for this student (only in this class's academic year)
                  const studentResults = resultsInMyClassYear.filter(r => r.studentId === student.id);
                  const avgPerformance = studentResults.length > 0
                    ? Math.round(studentResults.reduce((sum, r) => sum + r.percentage, 0) / studentResults.length)
                    : 0;

                  return (
                    <TableRow key={student.id}>
                      <TableCell className="py-3">
                        <p className="font-medium">{student.user.firstName} {student.user.lastName}</p>
                        <p className="text-muted-foreground">{student.studentId}</p>
                      </TableCell>
                      <TableCell>{student.class}</TableCell>
                      <TableCell>{student.rollNumber}</TableCell>
                      <TableCell>
                        {avgPerformance > 0 ? (
                          <div className="flex items-center gap-2.5">
                            <Progress value={avgPerformance} className="w-20" />
                            <span className="font-semibold tabular-nums">{avgPerformance}%</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No data</span>
                        )}
                      </TableCell>
                      <TableCell><Badge variant="success">Active</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <EmptyNote icon={Users} title="No students assigned yet" text="Students in your classes will appear here" />
          )}
        </Panel>

        <div className="grid gap-5">
          <Panel title="Recent uploads" text="Results you have uploaded recently">
            {recentUploads.length > 0 ? (
              <div className="divide-y">
                {recentUploads.map((result) => {
                  const student = assignedStudents.find(s => s.id === result.studentId);
                  return (
                    <PersonRow
                      key={result.id}
                      initials={`${student?.user.firstName[0] ?? ''}${student?.user.lastName[0] ?? ''}`}
                      name={`${student?.user.firstName ?? ''} ${student?.user.lastName ?? ''}`}
                      detail={<>{result.subject_name || result.subjectId}, <span className="capitalize">{result.term}</span> term</>}
                      right={
                        <>
                          <p className="font-semibold tabular-nums">{result.marks_obtained}/{result.total_marks}</p>
                          <p className="text-sm text-muted-foreground">Grade {result.grade}</p>
                        </>
                      }
                    />
                  );
                })}
              </div>
            ) : (
              <EmptyNote icon={Upload} title="No recent uploads" text="Upload results to see them here" />
            )}
          </Panel>

          <Panel title="Subject performance" text="Average across the subjects you have taught">
            <div className="space-y-5">
              {/* Group results by subject */}
              {Object.entries(
                myResults.reduce((acc, result) => {
                  const subjectKey = result.subject_name || result.subjectId;
                  if (!acc[subjectKey]) {
                    acc[subjectKey] = [];
                  }
                  acc[subjectKey].push(result);
                  return acc;
                }, {} as Record<string, Result[]>)
              ).map(([subject, subjectResults]) => {
                const avgPerformance = subjectResults.length > 0
                  ? Math.round(subjectResults.reduce((sum, r) => sum + r.percentage, 0) / subjectResults.length)
                  : 0;

                return (
                  <div key={subject}>
                    <div className="mb-2 flex items-baseline justify-between gap-3">
                      <span className="font-medium">{subject}</span>
                      <span className="font-semibold tabular-nums">{avgPerformance}%</span>
                    </div>
                    <Progress value={avgPerformance} />
                    <p className="mt-1.5 text-sm text-muted-foreground">{subjectResults.length} results</p>
                  </div>
                );
              })}
              {myResults.length === 0 && (
                <EmptyNote icon={TrendingUp} title="No performance data yet" text="Upload results to see performance metrics" />
              )}
            </div>
          </Panel>
        </div>
      </div>

      {announcements.length > 0 && (
        <Panel
          title="Recent announcements"
          text="Important notices and updates"
          action={announcements.length > 3 && (
            <Button variant="outline" size="sm">
              View All Announcements
            </Button>
          )}
        >
          <NoticeList
            notices={announcements.slice(0, 3).map(a => ({
              id: a.id, title: a.title, content: a.content, priority: a.priority,
              foot: <>{new Date(a.createdAt).toLocaleDateString()} · {a.createdBy}</>,
            }))}
          />
        </Panel>
      )}

      <Shortcuts>
        <a href="/dashboard/results/upload" className={shortcut}><ShortcutIcon icon={Upload} /> Upload Results</a>
        <a href="/attendance" className={shortcut}><ShortcutIcon icon={Calendar} /> Mark Attendance</a>
        <a href="/settings" className={shortcut}><ShortcutIcon icon={Settings} /> Settings</a>
      </Shortcuts>
    </div>
  );
}
