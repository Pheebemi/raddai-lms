'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FileText, TrendingUp, Calendar, Download, Filter, Trophy, Lock, Users } from 'lucide-react';
import { resultsApi, announcementsApi, usersApi, rankingsApi, classesApi, fetchAcademicYears, attendanceApi, feesApi, handleApiError } from '@/lib/api';
import { isEarlyYearsGrade } from '@/lib/score-scheme';
import { drawNextTermSection, NextTermInfo } from '@/lib/result-canvas';
import { generateResultComment } from '@/lib/result-comment';
import { Result, Student, ClassRanking, StudentRanking } from '@/types';
import { toast } from 'sonner';

export function ResultsContent() {
  const { user } = useAuth();
  const [results, setResults] = useState<Result[]>([]);
  const [filteredResults, setFilteredResults] = useState<Result[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTerm, setSelectedTerm] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [classRankings, setClassRankings] = useState<ClassRanking | null>(null);
  const [showRankings, setShowRankings] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [visibleTerms, setVisibleTerms] = useState<Set<string>>(new Set(['first', 'second', 'third']));
  const [anyTermVisible, setAnyTermVisible] = useState<boolean | null>(null);
  const [parentChildren, setParentChildren] = useState<any[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  useEffect(() => {
    const fetchResults = async () => {
      try {
        // Load parent's children
        if (user?.role === 'parent') {
          try {
            const parents = await usersApi.getParents();
            const me = parents.find((p: any) => p.user.id === user.id);
            const children = me?.children || [];
            setParentChildren(children);
            if (children.length > 0) setSelectedChildId(children[0].id);
            else { setIsLoading(false); return; }
          } catch {
            setIsLoading(false);
            return;
          }
        }

        if (user?.role === 'student') {
          const years = await fetchAcademicYears();
          const active = years.find((y: any) => y.is_active) || years[0];
          if (active) {
            const visible = new Set<string>();
            if (active.first_term_visible) visible.add('first');
            if (active.second_term_visible) visible.add('second');
            if (active.third_term_visible) visible.add('third');
            setVisibleTerms(visible);
            setAnyTermVisible(visible.size > 0);
            if (visible.size === 0) {
              setIsLoading(false);
              return;
            }
          }
        }

        const data = await resultsApi.getList();
        setResults(data);
        setFilteredResults(data);
      } catch (error) {
        toast.error(handleApiError(error));
      } finally {
        setIsLoading(false);
      }
    };

    fetchResults();
  }, [user]);

  useEffect(() => {
    let filtered = results;

    if (selectedYear) {
      filtered = filtered.filter(result => result.academicYear === selectedYear);
    }

    if (selectedTerm !== 'all') {
      filtered = filtered.filter(result => result.term === selectedTerm);
    }

    // For students, only show results for terms management has enabled
    if (user?.role === 'student' && visibleTerms.size < 3) {
      filtered = filtered.filter(result => visibleTerms.has(result.term));
    }

    // For parents, filter by selected child
    if (user?.role === 'parent' && selectedChildId) {
      filtered = filtered.filter(result => result.studentId === selectedChildId);
    }

    setFilteredResults(filtered);
  }, [results, selectedTerm, selectedYear, visibleTerms, user, selectedChildId]);

  // Load class rankings when term/year/child changes
  useEffect(() => {
    const loadRankings = async () => {
      // For parents use selected child's class, for students use their own class
      const classId = user?.role === 'parent'
        ? parentChildren.find((c: any) => c.id === selectedChildId)?.classId
        : user?.profile?.current_class_id
          ? String(user.profile.current_class_id)
          : null;

      if (!classId || selectedTerm === 'all' || !selectedYear) {
        setClassRankings(null);
        return;
      }

      try {
        const rankings = await rankingsApi.getClassRankings(classId, selectedTerm, selectedYear);
        setClassRankings(rankings);
      } catch {
        setClassRankings(null);
      }
    };

    loadRankings();
  }, [selectedTerm, selectedYear, user?.profile?.current_class_id, selectedChildId, parentChildren]);

  // Get student's ranking position (match by Student profile ID)
  const getStudentRanking = (): StudentRanking | null => {
    if (!classRankings) return null;
    const lookupId = user?.role === 'parent' ? selectedChildId : user?.profile?.id;
    if (!lookupId) return null;
    return (
      classRankings.rankings.find(
        (ranking: StudentRanking) => String(ranking.student_id) === String(lookupId)
      ) || null
    );
  };

  // Group results by term
  const resultsByTerm = filteredResults.reduce((acc, result) => {
    if (!acc[result.term]) {
      acc[result.term] = [];
    }
    acc[result.term].push(result);
    return acc;
  }, {} as Record<string, Result[]>);

  // Get unique terms and years for filters
  const availableTerms = Array.from(new Set(results.map(r => r.term)));
  const availableYears = Array.from(new Set(results.map(r => r.academicYear))).sort().reverse(); // Sort newest first

  // Set default year to the most recent one when results are loaded
  useEffect(() => {
    if (availableYears.length > 0 && selectedYear === '') {
      setSelectedYear(availableYears[0]); // Most recent year
    }
  }, [availableYears, selectedYear]);

  // Export results as CSV for staff users
  const exportResultsAsCSV = async () => {
    if (user?.role !== 'staff') {
      toast.error('Only staff members can export results.');
      return;
    }

    if (selectedTerm === 'all') {
      toast.error('Please select a specific term to export results.');
      return;
    }

    if (!selectedYear) {
      toast.error('Please select an academic year to export results.');
      return;
    }

    setIsExporting(true);
    try {
      const filters: any = {
        term: selectedTerm,
        academic_year: selectedYear
      };

      const blob = await resultsApi.exportResults(filters);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selectedTerm}-term-results-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(`${selectedTerm.charAt(0).toUpperCase() + selectedTerm.slice(1)} term results exported successfully!`);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export results.');
    } finally {
      setIsExporting(false);
    }
  };

  // Function to generate and download PNG result sheet
  const downloadResultAsPNG = async (term: string, termResults: Result[]) => {
    if (!user) return;

    // Check if fees are paid for this term
    if (!termResults.some(result => result.payment_status)) {
      toast.error('You cannot download results for unpaid terms. Please pay your school fees first.');
      return;
    }

    setIsDownloading(term);
    try {
      // Fetch student's class information and position
      let studentClass = 'Not Available';
      let studentPosition = 'N/A';

      try {
        // Get student class from the result data (historical class, not current class)
        if (termResults[0]?.class) {
          studentClass = termResults[0].class;
        } else if (user?.profile?.current_class) {
          // Fallback to current class if result doesn't have class info
          studentClass = user.profile.current_class;
        }

        // Get student position from rankings API for the specific term and year
        const academicYearId = termResults[0]?.academicYearId?.toString();

        // Resolve class ID from the result's class information
        let classId: string | null = null;
        if (termResults[0]?.classId) {
          // Use the class ID directly from the result
          classId = termResults[0].classId;
          console.log('Using class ID from result:', classId);
        } else {
          // Fallback: try to find class by name and academic year
          try {
            const allClasses = await classesApi.getAll();
            const academicYearName = termResults[0]?.academicYear;
            const resultClassName = termResults[0]?.class || user?.profile?.current_class;

            const matchingClass = allClasses.find(
              (c: any) =>
                c.name === resultClassName &&
                c.academicYear === academicYearName
            );

            if (matchingClass) {
              classId = matchingClass.id.toString();
              console.log('Resolved class for rankings (fallback):', matchingClass);
            } else {
              console.warn('Could not resolve class from classes API for rankings.');
            }
          } catch (e) {
            console.warn('Failed to load classes for rankings:', e);
          }
        }

        if (academicYearId && classId) {
          try {
            const termRankings = await rankingsApi.getClassRankings(
              classId,
              term,
              academicYearId
            );

            // For parents use selected child's ID; for students use own profile ID
            const rankingStudentId = user?.role === 'parent' ? selectedChildId : user.profile?.id;
            const studentRanking = termRankings.rankings.find(
              (r: StudentRanking) => String(r.student_id) === String(rankingStudentId)
            );
            if (studentRanking) {
              const position = studentRanking.position;
              studentPosition = `${position}${position === 1 ? 'st' : position === 2 ? 'nd' : position === 3 ? 'rd' : 'th'}`;
            } else {
              studentPosition = 'N/A';
            }
          } catch (rankingError) {
            console.log('Could not load rankings for PNG:', rankingError);
            studentPosition = 'N/A';
          }
        } else {
          studentPosition = 'N/A';
        }
      } catch (error) {
        console.log('Could not fetch student position data:', error);
        studentPosition = 'N/A';
      }
      // Calculate previous term average for improvement comparison
      const termOrder = ['first', 'second', 'third'] as const;
      const currentTermIdx = termOrder.indexOf(term as any);
      let previousAvgPercentage: number | null = null;
      if (currentTermIdx > 0) {
        const prevTerm = termOrder[currentTermIdx - 1];
        const prevResults = results.filter(r =>
          r.term === prevTerm && r.academicYear === termResults[0]?.academicYear
        );
        if (prevResults.length > 0) {
          previousAvgPercentage = Math.round(
            prevResults.reduce((s, r) => s + r.percentage, 0) / prevResults.length
          );
        }
      }

      // Attendance for this student over the report's academic year (the server counts it)
      let attendanceSummary;
      try {
        const studentId = String(
          user?.role === 'parent' && selectedChildId ? selectedChildId : user?.profile?.id
        );
        const summary = await attendanceApi.getSummary({
          academicYearId: termResults[0]?.academicYearId?.toString(),
          studentId,
        });
        attendanceSummary = summary[studentId];
      } catch { /* attendance optional: the report card leaves the boxes blank */ }

      // Next term's fee, resumption date and where to pay (optional: the box is left off if it can't be loaded)
      let nextTerm: NextTermInfo | undefined;
      try {
        const studentId = String(
          user?.role === 'parent' && selectedChildId ? selectedChildId : user?.profile?.id
        );
        const info = await feesApi.getNextTerm({
          term,
          academicYearId: termResults[0]?.academicYearId?.toString(),
          studentId,
        });
        const mine = info.students[studentId];
        if (mine) {
          nextTerm = {
            label: info.nextTermLabel,
            session: info.nextSession,
            resumption: info.resumptionDate,
            fee: mine.fee,
            className: mine.className,
            graduating: mine.graduating,
          };
        }
      } catch { /* optional */ }

      // Generate auto comment
      const currentAvg = termResults.length > 0
        ? Math.round(termResults.reduce((s, r) => s + r.percentage, 0) / termResults.length)
        : 0;
      const rankingForComment = classRankings?.rankings?.find(
        (r: any) => String(r.student_id) === String(user?.role === 'parent' ? selectedChildId : user?.profile?.id)
      );
      const autoComment = generateResultComment({
        avgPercentage: currentAvg,
        position: rankingForComment?.position ?? null,
        totalStudents: classRankings?.total_students ?? 0,
        previousAvgPercentage,
      });

      // Create canvas for the result sheet
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context not available');

      // Set canvas size (A4 dimensions at 300 DPI)
      const width = 2480;
      const height = 3508;
      canvas.width = width;
      canvas.height = height;

      // Margins
      const marginLeft = 160;
      const marginRight = 160;
      const contentWidth = width - marginLeft - marginRight;

      // White background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#000000';
      let y = 100;

      // --- School Logo ---
      const logoSize = 260;
      const logoX = width / 2 - logoSize / 2;
      const logoY = y;
      await new Promise<void>(resolve => {
        const logoImg = new window.Image();
        logoImg.onload = () => {
          ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
          resolve();
        };
        logoImg.onerror = () => {
          ctx.font = 'bold 40px serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('LA', width / 2, logoY + logoSize / 2);
          resolve();
        };
        logoImg.src = '/logo.png';
      });
      y = logoY + logoSize + 80;

      // --- School Name ---
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.font = 'bold 72px serif';
      ctx.fillStyle = '#000000';
      ctx.fillText('LAAZEERE ACADEMY', width / 2, y);
      y += 60;

      ctx.font = '40px serif';
      ctx.fillText('Samunaka Sabon Gari, Jalingo, Taraba State', width / 2, y);
      y += 44;

      ctx.font = '36px serif';
      ctx.fillText('Tel: 08066115707 | 09060405589', width / 2, y);
      y += 50;

      // Department/class info
      ctx.font = 'italic 38px serif';
      ctx.fillText(`(${studentClass})`, width / 2, y);
      y += 70;

      // --- Title: "STUDENT ACADEMIC RESULT" (bold, centered) ---
      ctx.font = 'bold 52px serif';
      ctx.fillText('STUDENT ACADEMIC RESULT', width / 2, y);
      y += 80;

      // --- Session / Term info line (left-right aligned) ---
      // Draw a thin top border line
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(marginLeft, y);
      ctx.lineTo(width - marginRight, y);
      ctx.stroke();
      y += 50;

      ctx.font = '36px serif';
      ctx.textAlign = 'left';
      ctx.fillText(`SESSION: ${termResults[0]?.academicYear || 'N/A'}`, marginLeft, y);
      ctx.textAlign = 'right';
      ctx.fillText(`TERM: ${term.toUpperCase()}`, width - marginRight, y);
      y += 50;

      // Use selected child's details for parents
      const selectedChildData = user?.role === 'parent'
        ? parentChildren.find((c: any) => c.id === selectedChildId)
        : null;
      const printName = selectedChildData
        ? `${selectedChildData.user.firstName} ${selectedChildData.user.lastName}`
        : `${user.firstName || ''} ${user.lastName || ''}`;
      const printId = selectedChildData
        ? selectedChildData.studentId || selectedChildData.id
        : user.id;

      ctx.textAlign = 'left';
      ctx.fillText(`NAME: ${printName.toUpperCase()}`, marginLeft, y);
      ctx.textAlign = 'right';
      ctx.fillText(`ID. NO: ${printId}`, width - marginRight, y);
      y += 10;

      // Bottom border for info section
      ctx.beginPath();
      ctx.moveTo(marginLeft, y);
      ctx.lineTo(width - marginRight, y);
      ctx.stroke();
      y += 20;

      // --- Position info ---
      ctx.textAlign = 'left';
      ctx.font = '34px serif';
      ctx.fillText(`POSITION IN CLASS: ${studentPosition}`, marginLeft, y + 30);
      y += 60;

      // === RESULTS TABLE (bordered cells like the PDF) ===
      // Pre-Nursery to Nursery 2 have no 3rd CA, so the column is left out of their report card.
      const hideCa3 = termResults.length > 0 && termResults.every(r => isEarlyYearsGrade(r.classGrade));
      const withoutCa3 = <T,>(cells: T[]): T[] => (hideCa3 ? cells.filter((_, i) => i !== 4) : cells);
      const colWidths = withoutCa3([80, 560, 120, 120, 120, 220, 240, 160]);
      const headers = withoutCa3(['SN', 'SUBJECT', 'CA1', 'CA2', 'CA3', 'EXAM', 'TOTAL', 'GRADE']);
      const rowHeight = 60;
      const tableX = marginLeft;
      const tableWidth = contentWidth;

      // Recalculate column widths to fit contentWidth proportionally
      const totalColWidth = colWidths.reduce((a, b) => a + b, 0);
      const scaledColWidths = colWidths.map(w => (w / totalColWidth) * tableWidth);

      // Helper: draw a bordered row of cells
      const drawTableRow = (rowY: number, data: string[], isHeader: boolean) => {
        let cellX = tableX;
        for (let i = 0; i < data.length; i++) {
          const cellW = scaledColWidths[i];
          // Cell border
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 2;
          ctx.strokeRect(cellX, rowY, cellW, rowHeight);

          // Text
          ctx.fillStyle = '#000000';
          ctx.font = isHeader ? 'bold 28px serif' : '28px serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(data[i], cellX + cellW / 2, rowY + rowHeight / 2);
          cellX += cellW;
        }
      };

      // Draw header row
      drawTableRow(y, headers, true);
      y += rowHeight;

      // Draw data rows
      termResults.forEach((result, index) => {
        const rowData = withoutCa3([
          (index + 1).toString(),
          (result.subject_name || result.subjectId).toUpperCase(),
          result.ca1_score.toString(),
          result.ca2_score.toString(),
          result.ca3_score.toString(),
          result.exam_score.toString(),
          result.marks_obtained.toString(),
          result.grade,
        ]);
        drawTableRow(y, rowData, false);
        y += rowHeight;
      });

      // --- Total row below table ---
      y += 10;
      const totalMarksSummary = termResults.reduce((sum, r) => sum + r.marks_obtained, 0);
      const averagePercentage = termResults.length > 0 ? (totalMarksSummary / termResults.length).toFixed(1) : '0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '34px serif';
      ctx.fillText(`Total Marks Obtained: ${totalMarksSummary}  |  Average Score: ${averagePercentage}%`, marginLeft, y + 30);
      y += 80;

      y += 20;

      // --- Remarks ---
      const remarksText = termResults
        .filter(r => r.remarks)
        .map(r => `${r.subject_name}: ${r.remarks}`)
        .join(', ');
      if (remarksText) {
        ctx.font = 'bold 30px serif';
        ctx.fillText('REMARKS:', marginLeft, y);
        y += 40;
        ctx.font = '28px serif';
        // Word-wrap remarks
        const maxLineWidth = contentWidth;
        const words = remarksText.split(' ');
        let line = '';
        for (const word of words) {
          const testLine = line + (line ? ' ' : '') + word;
          if (ctx.measureText(testLine).width > maxLineWidth) {
            ctx.fillText(line, marginLeft, y);
            y += 36;
            line = word;
          } else {
            line = testLine;
          }
        }
        if (line) {
          ctx.fillText(line, marginLeft, y);
          y += 50;
        }
      }

      // --- Attendance Section ---
      y += 30;
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(marginLeft, y); ctx.lineTo(width - marginRight, y); ctx.stroke();
      y += 40;
      ctx.font = 'bold 34px serif'; ctx.fillStyle = '#000'; ctx.textAlign = 'left';
      ctx.fillText('ATTENDANCE RECORD', marginLeft, y);
      y += 50;
      const attData = [
        { label: 'Total School Days', value: attendanceSummary ? attendanceSummary.totalDays.toString() : '' },
        { label: 'Days Present',      value: attendanceSummary ? attendanceSummary.present.toString() : '' },
        { label: 'Days Absent',       value: attendanceSummary ? attendanceSummary.absent.toString() : '' },
        { label: '% Attendance',      value: attendanceSummary ? `${attendanceSummary.percentage}%` : '' },
      ];
      const attColW = contentWidth / attData.length;
      attData.forEach(({ label, value }, i) => {
        const ax = marginLeft + i * attColW;
        ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
        ctx.strokeRect(ax, y, attColW, 90);
        ctx.font = 'bold 24px serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000';
        ctx.fillText(label, ax + attColW / 2, y + 26);
        if (value) {
          ctx.font = 'bold 34px serif';
          ctx.fillText(value, ax + attColW / 2, y + 68);
        } else {
          ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(ax + 20, y + 68); ctx.lineTo(ax + attColW - 20, y + 68); ctx.stroke();
          ctx.setLineDash([]);
        }
      });
      y += 110;
      ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(marginLeft, y); ctx.lineTo(width - marginRight, y); ctx.stroke();
      y += 50;

      // --- Next term fees ---
      if (nextTerm) y = drawNextTermSection(ctx, y, marginLeft, contentWidth, nextTerm);

      // --- Signature & Comment Boxes ---
      const boxW = (contentWidth - 60) / 2;
      const boxH = 220;
      ["CLASS TEACHER'S SIGNATURE & COMMENT", "HEAD TEACHER'S SIGNATURE & COMMENT"].forEach((title, i) => {
        const bx = marginLeft + i * (boxW + 60);
        ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
        ctx.strokeRect(bx, y, boxW, boxH);
        ctx.font = 'bold 24px serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000';
        ctx.fillText(title, bx + boxW / 2, y + 30);
        // Auto comment in class teacher box
        if (i === 0 && autoComment) {
          ctx.font = '22px serif'; ctx.fillStyle = '#222'; ctx.textAlign = 'left';
          const words = autoComment.split(' ');
          let line = ''; let lineY = y + 85;
          const maxW = boxW - 40;
          for (const word of words) {
            const test = line + (line ? ' ' : '') + word;
            if (ctx.measureText(test).width > maxW && line) {
              ctx.fillText(line, bx + 20, lineY); lineY += 28; line = word;
              if (lineY > y + boxH - 70) break;
            } else { line = test; }
          }
          if (line) ctx.fillText(line, bx + 20, lineY);
        }
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(bx + 30, y + boxH - 50); ctx.lineTo(bx + boxW - 30, y + boxH - 50); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '22px serif'; ctx.fillStyle = '#555'; ctx.textAlign = 'center';
        ctx.fillText('Signature', bx + boxW / 2, y + boxH - 20);
      });
      y += boxH + 40;

      // --- Footer ---
      y += 30;
      ctx.font = '22px serif';
      ctx.fillStyle = '#555555';
      ctx.textAlign = 'center';
      ctx.fillText(`Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`, width / 2, y);
      y += 35;
      ctx.fillText('This is an official academic result document from Laazeere Academy, Jalingo', width / 2, y);

      // Convert canvas to blob and download
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          const dlName = user?.role === 'parent' && selectedChildId
            ? parentChildren.find((c: any) => c.id === selectedChildId)
            : null;
          const dlStudentName = dlName
            ? `${dlName.user.firstName}_${dlName.user.lastName}`
            : `${user?.firstName}_${user?.lastName}`;
          const dlClass = termResults[0]?.class || studentClass;
          const dlSession = termResults[0]?.academicYear || '';
          const safeName = dlStudentName.replace(/[^a-zA-Z0-9]/g, '_');
          const safeClass = dlClass.replace(/[^a-zA-Z0-9]/g, '_');
          const safeSession = dlSession.replace(/[^a-zA-Z0-9]/g, '_');
          a.download = `${safeName}_${safeClass}_${safeSession}_${term}_Term_Result.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          toast.success('Result downloaded successfully!');
        }
      }, 'image/png');

    } catch (error) {
      toast.error('Failed to generate result: ' + handleApiError(error));
    } finally {
      setIsDownloading(null);
    }
  };

  // Parent with no children linked
  if (user?.role === 'parent' && !isLoading && parentChildren.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Academic Results</h1>
          <p className="text-muted-foreground">View your children's academic performance</p>
        </div>
        <Card className="border border-border rounded-2xl">
          <CardContent className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center">
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold">No Child Attached Yet</h2>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              No children have been linked to your account yet. Please contact the school administration.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Results hidden by management
  if (anyTermVisible === false && user?.role === 'student') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Academic Results</h1>
          <p className="text-muted-foreground">View your academic performance</p>
        </div>
        <Card className="border border-border rounded-2xl">
          <CardContent className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center">
              <Lock className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">Results Not Yet Available</h2>
            <p className="text-sm text-muted-foreground text-center max-w-sm">
              Your results have not been released yet. Please check back later or contact the school administration.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Academic Results</h1>
            <p className="text-muted-foreground">View your academic performance</p>
          </div>
        </div>
        <div className="grid gap-6">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-6 bg-muted rounded w-1/3"></div>
                <div className="h-4 bg-muted rounded w-1/2"></div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="h-4 bg-muted rounded"></div>
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Academic Results</h1>
          <p className="text-muted-foreground">View your academic performance across all subjects</p>
        </div>
        <div className="flex gap-2">
          {user?.role === 'staff' && (
            <Button
              variant="outline"
              onClick={exportResultsAsCSV}
              disabled={isExporting || selectedTerm === 'all' || !selectedYear}
            >
              <Download className="mr-2 h-4 w-4" />
              {isExporting ? 'Exporting...' : `Export ${selectedTerm === 'all' ? 'Results' : selectedTerm.charAt(0).toUpperCase() + selectedTerm.slice(1) + ' Term'} CSV`}
            </Button>
          )}
        </div>
      </div>

      {/* Child selector for parents */}
      {user?.role === 'parent' && parentChildren.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {parentChildren.map((child: any) => (
            <div
              key={child.id}
              onClick={() => setSelectedChildId(child.id)}
              className={`cursor-pointer p-4 rounded-2xl border transition-all ${
                selectedChildId === child.id
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/40'
              }`}
            >
              <p className="font-medium text-sm">{child.user.firstName} {child.user.lastName}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{child.studentId} · {child.class || 'No class'}</p>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filter Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Academic Year *</label>
              <Select value={selectedYear} onValueChange={setSelectedYear} disabled={availableYears.length === 0}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder={availableYears.length === 0 ? "No years available" : "Select academic year"} />
                </SelectTrigger>
                <SelectContent>
                  {availableYears.map(year => (
                    <SelectItem key={year} value={year}>{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Term</label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="All Terms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Terms</SelectItem>
                  {availableTerms.map(term => (
                    <SelectItem key={term} value={term}>{term}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Class Rankings */}
      {showRankings && classRankings && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Class Rankings - {classRankings.class_info.term.charAt(0).toUpperCase() + classRankings.class_info.term.slice(1)} Term
            </CardTitle>
            <CardDescription>
              Your position: {getStudentRanking()?.position || 'N/A'} out of {classRankings.total_students} students
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {classRankings.rankings.slice(0, 10).map((ranking: StudentRanking, index: number) => (
                <div
                  key={ranking.student_id}
                  className={`flex items-center justify-between p-3 rounded-lg border ${
                    ranking.student_id === user?.id
                      ? 'bg-blue-50 border-blue-200'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      ranking.position === 1 ? 'bg-yellow-500 text-white' :
                      ranking.position === 2 ? 'bg-gray-400 text-white' :
                      ranking.position === 3 ? 'bg-orange-500 text-white' :
                      'bg-gray-200 text-gray-700'
                    }`}>
                      {ranking.position}
                    </div>
                    <div>
                      <p className="font-medium">{ranking.student_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {ranking.subjects.length} subjects • {ranking.average_percentage.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{ranking.total_marks}/{ranking.total_max_marks}</p>
                    <p className="text-sm text-muted-foreground">Total Marks</p>
                  </div>
                </div>
              ))}
              {classRankings.rankings.length > 10 && (
                <p className="text-center text-sm text-muted-foreground">
                  And {classRankings.rankings.length - 10} more students...
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results by Term */}
      <div className="space-y-6">
        {Object.keys(resultsByTerm).length > 0 ? (
          Object.entries(resultsByTerm).map(([term, termResults]) => (
            <div key={term} className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">{term.charAt(0).toUpperCase() + term.slice(1)} Term - {termResults[0]?.academicYear}</h2>
                <Button
                  onClick={() => downloadResultAsPNG(term, termResults)}
                  disabled={isDownloading === term || !termResults.some(result => result.payment_status)}
                  variant="outline"
                  size="sm"
                  title={!termResults.some(result => result.payment_status) ? 'Pay fees to download results' : undefined}
                >
                  <Download className="mr-2 h-4 w-4" />
                  {isDownloading === term ? 'Generating...' : 'Download PNG'}
                </Button>
              </div>
              <Card>
                <CardContent className="p-6">
                  {termResults.some(result => result.payment_status) ? (
                    <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Subject</TableHead>
                        <TableHead className="text-center">CA1</TableHead>
                        <TableHead className="text-center">CA2</TableHead>
                        {!termResults.every(r => isEarlyYearsGrade(r.classGrade)) && (
                          <TableHead className="text-center">CA3</TableHead>
                        )}
                        <TableHead className="text-center">Exam</TableHead>
                        <TableHead className="text-center">Grade</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {termResults.map((result) => (
                        <TableRow key={result.id}>
                          <TableCell className="font-medium">
                            {result.subject_name || result.subjectId}
                          </TableCell>
                          <TableCell className="text-center">{result.ca1_score}</TableCell>
                          <TableCell className="text-center">{result.ca2_score}</TableCell>
                          {!isEarlyYearsGrade(result.classGrade) && (
                            <TableCell className="text-center">{result.ca3_score}</TableCell>
                          )}
                          <TableCell className="text-center">{result.exam_score}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant={
                              result.grade.startsWith('A') ? 'default' :
                              result.grade.startsWith('B') ? 'secondary' : 'outline'
                            }>
                              {result.grade}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  ) : (
                    <div className="text-center py-8">
                      <Lock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                      <h3 className="text-lg font-medium mb-2">Results Locked</h3>
                      <p className="text-muted-foreground">
                        You haven't paid the school fees for this term. Please pay your fees to view your results.
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          ))
        ) : (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center py-8">
                <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-medium mb-2">No Results Found</h3>
                <p className="text-muted-foreground">
                  {selectedTerm !== 'all' || selectedYear !== 'all'
                    ? 'Try adjusting your filters to see more results.'
                    : 'Your academic results will appear here once they are published.'}
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}