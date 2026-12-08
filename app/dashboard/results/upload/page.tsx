'use client';

import { useState, useEffect, useMemo } from 'react';
import ProtectedRoute from '@/components/protected-route';
import AppLayout from '@/components/app-layout';
import { useAuth } from '@/contexts/auth-context';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Upload, Save, X, Plus, Download } from 'lucide-react';
import { toast } from 'sonner';
import { fetchClasses, fetchAcademicYears, usersApi, resultsApi, subjectsApi } from '@/lib/api';
import { scoreLimitsForGrade } from '@/lib/score-scheme';

interface StudentResult {
  id: string;
  studentId: string;
  studentName: string;
  ca1_score: number;
  ca2_score: number;
  ca3_score: number;
  ca4_score: number;
  exam_score: number;
  remarks: string;
  existingResultId?: string;
}

export default function UploadResultsPage() {
  const { user } = useAuth();
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedAcademicYear, setSelectedAcademicYear] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('');
  const [students, setStudents] = useState<StudentResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [allClasses, setAllClasses] = useState<any[]>([]); // Store all classes
  const [classes, setClasses] = useState<any[]>([]); // Filtered classes for display
  const [subjects, setSubjects] = useState<any[]>([]);
  // Set when the chosen subject is optional, so the list shows only the students who take it
  const [optionalSubjectName, setOptionalSubjectName] = useState<string | null>(null);
  const [academicYears, setAcademicYears] = useState<any[]>([]);

  // Marks are split differently by class level: Pre-Nursery to Nursery 2 use
  // 20 / 20 / no CA3 / 60, every other class 10 / 10 / 10 / 70 (both total 100).
  const selectedClassLevel = allClasses.find(cls => String(cls.id) === String(selectedClass))?.grade;
  const limits = scoreLimitsForGrade(selectedClassLevel);
  const hasCa3 = limits.ca3 > 0;
  const scoresHint = hasCa3
    ? `the CA test scores (max ${limits.ca1} each) and final exam score (max ${limits.exam})`
    : `the 1st CA (max ${limits.ca1}), 2nd CA (max ${limits.ca2}) and final exam score (max ${limits.exam})`;

  // Rows open A–Z by name; the toggle switches them to student ID order.
  // Only the display is sorted — saving still uses the `students` list as loaded.
  const [studentOrder, setStudentOrder] = useState<'name' | 'id'>('name');
  const sortedStudents = useMemo(() => {
    const byName = (a: StudentResult, b: StudentResult) =>
      (a.studentName || '').trim().localeCompare((b.studentName || '').trim(), undefined, { sensitivity: 'base' });
    // numeric: true so LAZ-SS-0009 comes before LAZ-SS-0010 whatever the padding.
    const byId = (a: StudentResult, b: StudentResult) =>
      (a.studentId || '').localeCompare(b.studentId || '', undefined, { numeric: true, sensitivity: 'base' });
    return [...students].sort((a, b) =>
      studentOrder === 'id' ? byId(a, b) || byName(a, b) : byName(a, b) || byId(a, b)
    );
  }, [students, studentOrder]);

  // Calculate statistics for upload page
  const existingResultsCount = students.filter(s => s.existingResultId).length;
  const isEditingExisting = existingResultsCount > 0;

  const terms = [
    { id: 'first', name: 'First Term' },
    { id: 'second', name: 'Second Term' },
    { id: 'third', name: 'Third Term' },
    { id: 'final', name: 'Final Exam' },
  ];

  // Clamp score helper to keep values within allowed ranges
  const normalizeScore = (rawValue: string, max: number) => {
    const parsed = parseInt(rawValue, 10);
    if (isNaN(parsed) || parsed < 0) return 0;
    if (parsed > max) return max;
    return parsed;
  };

  // Load classes, subjects, and academic years on component mount
  useEffect(() => {
    // Only load data if user is authenticated
    if (!user) {
      setIsInitialLoading(false);
      return;
    }

    const loadInitialData = async () => {
      setIsInitialLoading(true);
      try {
        console.log('Loading initial data for user:', user);
        console.log('Auth token exists:', !!localStorage.getItem('edumanage_token'));

        const [classesData, yearsData, staffData] = await Promise.all([
          fetchClasses(),
          fetchAcademicYears(),
          usersApi.getStaff(),
        ]);

        // Find the current user's staff profile
        const currentStaff = staffData.find((s: any) => s.user.id === user?.id);

        // Format classes data (include academic year, grade and class teacher for filtering)
        const formattedClasses = classesData.map((cls: any) => ({
          id: cls.id.toString(),
          name: cls.name,
          grade: cls.grade,
          academicYearId: cls.academic_year?.toString(),
          classTeacherId: cls.class_teacher ? cls.class_teacher.toString() : undefined,
        }));

        // By default show all classes.
        // For staff users, try to restrict to classes where they are the class teacher.
        let filteredClassesList = formattedClasses;
        if (user?.role === 'staff' && currentStaff) {
          const staffId = currentStaff.id?.toString?.() ?? String(currentStaff.id);
          const staffClasses = formattedClasses.filter(
            (cls: any) => cls.classTeacherId === staffId
          );

          // Only restrict if we actually find assigned classes; otherwise fall back to all
          if (staffClasses.length > 0) {
            filteredClassesList = staffClasses;
          }
        }

        // Format academic years data
        const formattedYears = yearsData.map((year: any) => ({
          id: year.id.toString(),
          name: year.name,
        }));

        setClasses(filteredClassesList);
        setSubjects([]); // subjects loaded when class is selected
        setAcademicYears(formattedYears);

        // Store full classes data (already filtered for staff where applicable) for filtering later
        setAllClasses(filteredClassesList);
      } catch (error) {
        console.error('Failed to load initial data:', error);
        toast.error('Failed to load form data');
      } finally {
        setIsInitialLoading(false);
      }
    };

    loadInitialData();
  }, [user]);

  // When class changes, load subjects filtered by that class's grade
  useEffect(() => {
    if (!selectedClass) { setSubjects([]); return; }
    const cls = allClasses.find(c => c.id === selectedClass);
    if (!cls) return;
    subjectsApi.getAll(cls.grade).then(setSubjects).catch(() => {
      toast.error('Failed to load subjects for this class');
    });
    setSelectedSubject('');
  }, [selectedClass, allClasses]);

  // Filter classes by selected academic year
  useEffect(() => {
    if (selectedAcademicYear && allClasses.length > 0) {
      const filteredClasses = allClasses.filter(cls => cls.academicYearId === selectedAcademicYear);
      setClasses(filteredClasses);

      // Reset class selection and clear students if selected class is not in this year
      if (selectedClass && !filteredClasses.find(cls => cls.id === selectedClass)) {
        setSelectedClass('');
        setStudents([]); // Clear results so we don't show stale/other-year data
      }
    } else {
      setClasses(allClasses);
    }
  }, [selectedAcademicYear, allClasses, selectedClass]);

  useEffect(() => {
    const fetchStudentsForClass = async () => {
      if (!user) return;

      // Only fetch when all fields are set AND selected class belongs to selected academic year
      // (avoids showing other-year results when user switches year and class gets cleared)
      const classInSelectedYear = classes.some(cls => cls.id === selectedClass && cls.academicYearId === selectedAcademicYear);
      if (!selectedClass || !selectedSubject || !selectedAcademicYear || !selectedTerm || !classInSelectedYear) {
        setStudents([]);
        return;
      }

      setIsLoading(true);
      try {
          // Fetch students for the selected class from API
          let allStudents = await usersApi.getStudents();
          let allResults = await resultsApi.getList();

          // Ensure we have valid data
          if (!Array.isArray(allStudents)) {
            console.error('allStudents is not an array:', allStudents);
            allStudents = [];
          }
          if (!Array.isArray(allResults)) {
            console.error('allResults is not an array:', allResults);
            allResults = [];
          }

          const relevantResults = allResults.filter(r =>
            String(r.subjectId) === String(selectedSubject) &&
            String(r.academicYearId) === String(selectedAcademicYear) &&
            String(r.term) === String(selectedTerm)
          );

          // Filter by class ID so we only show students whose current class is this exact class
          // (avoids showing e.g. JSS3 A 2026-2027 students when viewing JSS3 A 2025-2026)
          let classStudents = allStudents.filter(student => {
            const studentClassId = student.classId;
            return studentClassId != null && studentClassId !== '' && studentClassId === selectedClass;
          });

          // Optional subject (IRK, CRK...): only the students management chose for it
          const chosenSubject = subjects.find(sub => String(sub.id) === String(selectedSubject));
          if (chosenSubject?.isOptional) {
            const enrollment = await subjectsApi.getEnrollment(String(selectedSubject), String(selectedClass));
            const taking = new Set(enrollment.students.filter(st => st.enrolled).map(st => String(st.id)));
            classStudents = classStudents.filter(student => taking.has(String(student.id)));
            setOptionalSubjectName(chosenSubject.name);
          } else {
            setOptionalSubjectName(null);
          }

          // Create students with results, pre-populating with existing data if available
          const studentsWithResults = classStudents.map(student => {
            // Find results that match the current selection criteria
            const matchingResults = allResults.filter(result =>
              String(result.studentId) === String(student.id) &&
              String(result.subjectId) === String(selectedSubject) &&
              String(result.academicYearId) === String(selectedAcademicYear) &&
              String(result.term) === String(selectedTerm)
            );

            const existingResult = matchingResults[0]; // Take the first match if multiple

            return {
              id: student.id,
              studentId: student.studentId,
              studentName: `${student.user.firstName} ${student.user.lastName}`,
              ca1_score: existingResult?.ca1_score || 0,
              ca2_score: existingResult?.ca2_score || 0,
              ca3_score: existingResult?.ca3_score || 0,
              ca4_score: existingResult?.ca4_score || 0,
              exam_score: existingResult?.exam_score || 0,
              remarks: existingResult?.remarks || '',
              existingResultId: existingResult?.id, // Track if this is an existing result
            };
          });

          console.log(`Created ${studentsWithResults.length} student result forms`);
          console.log(`Students with existing results:`, studentsWithResults.filter(s => s.existingResultId).map(s => `${s.studentName} (result: ${s.existingResultId})`));
          console.log(`Students without existing results:`, studentsWithResults.filter(s => !s.existingResultId).map(s => `${s.studentName}`));
          setStudents(studentsWithResults);
        } catch (error) {
          console.error('Failed to fetch students:', error);
          toast.error('Failed to load students for this class');
        } finally {
          setIsLoading(false);
        }
    };

    fetchStudentsForClass();
  }, [selectedClass, selectedSubject, selectedAcademicYear, selectedTerm, classes, subjects]);

  const updateStudentResult = (studentId: string, field: string, value: string | number) => {
    setStudents(prev =>
      prev.map(student =>
        student.id === studentId
          ? { ...student, [field]: value }
          : student
      )
    );
  };

  const handleSubmit = async () => {
    if (!user) {
      toast.error('You must be logged in to save results');
      return;
    }

    if (!selectedClass || !selectedSubject || !selectedAcademicYear || !selectedTerm) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (students.length === 0) {
      toast.error('No students to save results for');
      return;
    }

    setIsLoading(true);
    try {
      const resultsToSave = students.map(student => ({
        student: student.id,
        subject: selectedSubject,
        academic_year: selectedAcademicYear,
        term: selectedTerm,
        recorded_class: selectedClass,
        ca1_score: student.ca1_score,
        ca2_score: student.ca2_score,
        ca3_score: student.ca3_score,
        ca4_score: student.ca4_score,
        exam_score: student.exam_score,
        remarks: student.remarks || '',
      }));

      console.log('Results to save:', resultsToSave);

      const promises = resultsToSave.map(async (resultData, index) => {
        const student = students[index];
        if (student.existingResultId) {
          // Update existing result
          console.log(`Updating result for ${student.studentName}`);
          return resultsApi.update(student.existingResultId, resultData);
        } else {
          // Create new result
          console.log(`Creating result for ${student.studentName}`);
          return resultsApi.create(resultData);
        }
      });

      await Promise.all(promises);

      const action = isEditingExisting ? 'updated' : 'uploaded';
      toast.success(`Results ${action} successfully!`);

      // Reset form
      setSelectedClass('');
      setSelectedSubject('');
      setSelectedAcademicYear('');
      setSelectedTerm('');
      setStudents([]);
    } catch (error: unknown) {
      const action = isEditingExisting ? 'update' : 'upload';
      const msg = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to ${action} results: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const calculateTotal = (student: StudentResult) => {
    const caTotal = student.ca1_score + student.ca2_score + student.ca3_score;
    return caTotal + student.exam_score;
  };

  const calculateGrade = (total: number) => {
    const percentage = (total / 100) * 100;
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B+';
    if (percentage >= 60) return 'B';
    if (percentage >= 50) return 'C+';
    if (percentage >= 40) return 'C';
    if (percentage >= 30) return 'D';
    return 'F';
  };

  // Export results for a specific term that this staff member can access
  const exportResultsByTerm = async (term: 'first' | 'second' | 'third') => {
    if (!selectedAcademicYear || !selectedClass) {
      toast.error('Please select an academic year and class before exporting results.');
      return;
    }

    try {
      const blob = await resultsApi.exportResults({
        term,
        academic_year: selectedAcademicYear,
        class_id: selectedClass,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${term}-term-results-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(`${term.charAt(0).toUpperCase() + term.slice(1)} term results exported successfully!`);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export results.');
    }
  };

  if (isInitialLoading) {
    return (
      <ProtectedRoute allowedRoles={['staff']}>
        <AppLayout>
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold tracking-tight">Upload Results</h1>
                <p className="text-muted-foreground">Loading form data...</p>
              </div>
            </div>
            <div className="grid gap-6">
              <div className="animate-pulse">
                <div className="h-32 bg-muted rounded-lg"></div>
              </div>
            </div>
          </div>
        </AppLayout>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={['staff']}>
      <AppLayout>
        <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Upload Results</h1>
          <p className="text-muted-foreground">Enter student results for the selected class and subject</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => exportResultsByTerm('first')}>
            <Download className="mr-2 h-4 w-4" />
            Export 1st Term
          </Button>
          <Button variant="outline" onClick={() => exportResultsByTerm('second')}>
            <Download className="mr-2 h-4 w-4" />
            Export 2nd Term
          </Button>
          <Button variant="outline" onClick={() => exportResultsByTerm('third')}>
            <Download className="mr-2 h-4 w-4" />
            Export 3rd Term
          </Button>
        </div>
      </div>

      {/* Selection Form */}
      <Card>
        <CardHeader>
          <CardTitle>Select Assessment Details</CardTitle>
          <CardDescription>
            Choose the class, subject, academic year, and term for which you want to upload results
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="academic-year">Academic Year *</Label>
              <Select value={selectedAcademicYear} onValueChange={setSelectedAcademicYear}>
                <SelectTrigger>
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map(year => (
                    <SelectItem key={year.id} value={year.id}>{year.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="term">Term *</Label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger>
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {terms.map(term => (
                    <SelectItem key={term.id} value={term.id}>{term.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="class">Class *</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map(cls => (
                    <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject">Subject *</Label>
              <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map(subject => (
                    <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {optionalSubjectName && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {optionalSubjectName} is a subject students choose. Only the students chosen for it are listed
          {students.length === 0 ? ', and nobody is chosen for this class yet. Ask management to choose them on the Subjects page.' : '. Management chooses them on the Subjects page.'}
        </p>
      )}

      {/* Results Input */}
      {students.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>
                  {isEditingExisting ? 'Edit Student Results' : 'Enter Student Results'}
                </CardTitle>
                <CardDescription>
                  {isEditingExisting
                    ? `Editing existing results for ${existingResultsCount} student${existingResultsCount !== 1 ? 's' : ''}. Fill in ${scoresHint} for each student.`
                    : `Fill in ${scoresHint} for each student`
                  }
                </CardDescription>
              </div>
              {students.length > 1 && (
                <Tabs value={studentOrder} onValueChange={(value) => setStudentOrder(value as 'name' | 'id')}>
                  <TabsList aria-label="Sort students">
                    <TabsTrigger value="name">A–Z by name</TabsTrigger>
                    <TabsTrigger value="id">By ID</TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Header */}
              <div className={`grid ${hasCa3 ? 'grid-cols-11' : 'grid-cols-12'} gap-4 font-medium text-sm text-muted-foreground border-b pb-2`}>
                <div className="col-span-3">Student</div>
                <div className={`${hasCa3 ? 'col-span-1' : 'col-span-2'} text-center`}>CA1{hasCa3 ? '' : ` (${limits.ca1})`}</div>
                <div className={`${hasCa3 ? 'col-span-1' : 'col-span-2'} text-center`}>CA2{hasCa3 ? '' : ` (${limits.ca2})`}</div>
                {hasCa3 && <div className="col-span-1 text-center">CA3</div>}
                <div className="col-span-2 text-center">Exam ({limits.exam})</div>
                <div className="col-span-2 text-center">Total</div>
                <div className="col-span-1 text-center">Grade</div>
              </div>

              {/* Student Rows */}
              {sortedStudents.map((student) => {
                const total = calculateTotal(student);
                const grade = calculateGrade(total);

                return (
                  <div key={student.id} className="grid grid-cols-12 gap-4 items-center py-4 border-b last:border-b-0">
                    <div className="col-span-3">
                      <div className="flex items-center gap-2">
                        <div className="font-medium">{student.studentName}</div>
                        {student.existingResultId && (
                          <Badge variant="secondary" className="text-xs">
                            Existing
                          </Badge>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground">{student.studentId}</div>
                    </div>

                    <div className={hasCa3 ? 'col-span-1' : 'col-span-2'}>
                      <Input
                        type="number"
                        min="0"
                        max={limits.ca1}
                        value={student.ca1_score}
                        onChange={(e) =>
                          updateStudentResult(
                            student.id,
                            'ca1_score',
                            normalizeScore(e.target.value, limits.ca1)
                          )
                        }
                        className="text-center"
                      />
                    </div>

                    <div className={hasCa3 ? 'col-span-1' : 'col-span-2'}>
                      <Input
                        type="number"
                        min="0"
                        max={limits.ca2}
                        value={student.ca2_score}
                        onChange={(e) =>
                          updateStudentResult(
                            student.id,
                            'ca2_score',
                            normalizeScore(e.target.value, limits.ca2)
                          )
                        }
                        className="text-center"
                      />
                    </div>

                    {hasCa3 && (
                      <div className="col-span-1">
                        <Input
                          type="number"
                          min="0"
                          max={limits.ca3}
                          value={student.ca3_score}
                          onChange={(e) =>
                            updateStudentResult(
                              student.id,
                              'ca3_score',
                              normalizeScore(e.target.value, limits.ca3)
                            )
                          }
                          className="text-center"
                        />
                      </div>
                    )}

                    <div className="col-span-2">
                      <Input
                        type="number"
                        min="0"
                        max={limits.exam}
                        value={student.exam_score}
                        onChange={(e) =>
                          updateStudentResult(
                            student.id,
                            'exam_score',
                            normalizeScore(e.target.value, limits.exam)
                          )
                        }
                        className="text-center"
                      />
                    </div>

                    <div className="col-span-2 text-center">
                      <div className="font-medium">{total}/100</div>
                      <div className="text-sm text-muted-foreground">
                        CA: {(student.ca1_score + student.ca2_score + student.ca3_score)}/{limits.ca1 + limits.ca2 + limits.ca3}
                      </div>
                    </div>

                    <div className="col-span-1 text-center">
                      <Badge variant={
                        grade.startsWith('A') ? 'default' :
                        grade.startsWith('B') ? 'secondary' : 'outline'
                      }>
                        {grade}
                      </Badge>
                    </div>
                  </div>
                );
              })}

              {/* Remarks Section */}
              <Separator />
              <div className="space-y-4">
                <h3 className="font-medium">Additional Remarks (Optional)</h3>
                {students.map((student) => (
                  <div key={student.id} className="space-y-2">
                    <Label htmlFor={`remarks-${student.id}`}>
                      Remarks for {student.studentName}
                    </Label>
                    <Textarea
                      id={`remarks-${student.id}`}
                      placeholder="Enter any additional remarks for this student..."
                      value={student.remarks}
                      onChange={(e) => updateStudentResult(student.id, 'remarks', e.target.value)}
                    />
                  </div>
                ))}
              </div>

              {/* Submit Button */}
              <div className="flex justify-end pt-4">
                <Button onClick={handleSubmit} disabled={isLoading} size="lg">
                  {isLoading ? (
                    <>{isEditingExisting ? 'Updating...' : 'Uploading...'}</>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      {isEditingExisting ? 'Update Results' : 'Upload Results'}
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
        </div>
      </AppLayout>
    </ProtectedRoute>
  );
}