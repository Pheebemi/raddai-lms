'use client';

import { useState, useEffect } from 'react';
import AppLayout from '@/components/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { subjectsApi, classesApi, SubjectEnrollment } from '@/lib/api';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { BookOpen, Plus, Trash2, Pencil, Search, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Subject {
  id: string;
  name: string;
  code: string;
  description: string;
  grades: number[];
  isOptional: boolean;
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [gradeOptions, setGradeOptions] = useState<{ grade: number; label: string }[]>([]);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Subject | null>(null);
  const [form, setForm] = useState({ name: '', code: '', description: '', grades: [] as number[], is_optional: false });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [allClasses, setAllClasses] = useState<any[]>([]);

  // "Choose students" for an optional subject (IRK, CRK...)
  const [pickSubject, setPickSubject] = useState<Subject | null>(null);
  const [pickClassId, setPickClassId] = useState('');
  const [pickData, setPickData] = useState<SubjectEnrollment | null>(null);
  const [pickChosen, setPickChosen] = useState<Set<string>>(new Set());
  const [pickLoading, setPickLoading] = useState(false);
  const [pickSaving, setPickSaving] = useState(false);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [subjectsData, classesData] = await Promise.all([
        subjectsApi.getAll(),
        classesApi.getAll(),
      ]);
      setSubjects(subjectsData);
      setAllClasses(classesData);

      // Build unique grade options from actual classes in DB
      const gradeMap: Record<number, string> = {};
      classesData.forEach((cls: any) => {
        if (!gradeMap[cls.grade]) {
          gradeMap[cls.grade] = cls.name.replace(/\s+[A-Za-z0-9]+$/, '').trim();
        }
      });
      setGradeOptions(
        Object.entries(gradeMap)
          .map(([g, label]) => ({ grade: Number(g), label: label as string }))
          .sort((a, b) => a.grade - b.grade)
      );
    } catch {
      toast.error('Failed to load subjects');
    } finally {
      setIsLoading(false);
    }
  };

  const openCreate = () => {
    setEditTarget(null);
    setForm({ name: '', code: '', description: '', grades: [], is_optional: false });
    setDialogOpen(true);
  };

  const openEdit = (subject: Subject) => {
    setEditTarget(subject);
    setForm({ name: subject.name, code: subject.code, description: subject.description, grades: subject.grades, is_optional: subject.isOptional });
    setDialogOpen(true);
  };

  const toggleGrade = (grade: number) => {
    setForm(f => ({
      ...f,
      grades: f.grades.includes(grade)
        ? f.grades.filter(g => g !== grade)
        : [...f.grades, grade].sort((a, b) => a - b),
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Subject name is required'); return; }
    setSaving(true);
    try {
      if (editTarget) {
        await subjectsApi.update(editTarget.id, form);
        toast.success('Subject updated');
      } else {
        await subjectsApi.create(form);
        toast.success('Subject created');
      }
      setDialogOpen(false);
      fetchData();
    } catch {
      toast.error('Failed to save subject');
    } finally {
      setSaving(false);
    }
  };

  const openPick = (subject: Subject) => {
    setPickSubject(subject);
    setPickClassId('');
    setPickData(null);
    setPickChosen(new Set());
  };

  const loadPick = async (subject: Subject, classId: string) => {
    setPickClassId(classId);
    setPickLoading(true);
    try {
      const data = await subjectsApi.getEnrollment(subject.id, classId);
      setPickData(data);
      setPickChosen(new Set(data.students.filter(st => st.enrolled).map(st => st.id)));
    } catch (e: any) {
      setPickData(null);
      toast.error(e?.message || 'Could not load the students');
    } finally {
      setPickLoading(false);
    }
  };

  const togglePick = (id: string) => {
    setPickChosen(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const savePick = async () => {
    if (!pickSubject || !pickClassId) return;
    setPickSaving(true);
    try {
      await subjectsApi.saveEnrollment(pickSubject.id, pickClassId, Array.from(pickChosen));
      toast.success(`${pickChosen.size} student${pickChosen.size === 1 ? '' : 's'} take ${pickSubject.name} in this class`);
      setPickSubject(null);
    } catch (e: any) {
      toast.error(e?.message || 'Could not save');
    } finally {
      setPickSaving(false);
    }
  };

  // Classes a subject is offered to (all of them when it has no class levels set)
  const classesFor = (subject: Subject) =>
    allClasses
      .filter(c => subject.grades.length === 0 || subject.grades.includes(c.grade))
      .sort((a, b) => String(b.academicYear).localeCompare(String(a.academicYear)) || a.grade - b.grade || String(a.section).localeCompare(String(b.section)));

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setDeleting(id);
    try {
      await subjectsApi.delete(id);
      toast.success(`${name} deleted`);
      fetchData();
    } catch {
      toast.error('Failed to delete subject');
    } finally {
      setDeleting(null);
    }
  };

  const filtered = subjects.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Subjects</h1>
            <p className="text-muted-foreground">Manage school subjects and assign them to class levels</p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Subject
          </Button>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search subjects..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Subjects grid */}
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            {search ? 'No subjects match your search.' : 'No subjects yet — click Add Subject to get started.'}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map(subject => (
              <Card key={subject.id} className="border border-border rounded-2xl hover:shadow-sm transition-all">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center shrink-0">
                        <BookOpen className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-base">{subject.name}</CardTitle>
                        {subject.code && (
                          <Badge variant="secondary" className="mt-1 text-xs">{subject.code}</Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => openEdit(subject)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" disabled={deleting === subject.id} onClick={() => handleDelete(subject.id, subject.name)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 space-y-2">
                  {subject.description && (
                    <p className="text-xs text-muted-foreground">{subject.description}</p>
                  )}
                  {subject.isOptional && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
                      <span className="text-xs text-amber-900">Students choose this subject</span>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openPick(subject)}>
                        <Users className="h-3.5 w-3.5 mr-1" /> Choose students
                      </Button>
                    </div>
                  )}
                  {/* Grade badges */}
                  <div className="flex flex-wrap gap-1">
                    {subject.grades.length === 0 ? (
                      <span className="text-xs text-muted-foreground italic">All grades</span>
                    ) : (
                      subject.grades.map(g => {
                        const opt = gradeOptions.find(o => o.grade === g);
                        return (
                          <span key={g} className="bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full">
                            {opt ? opt.label : `Grade ${g}`}
                          </span>
                        );
                      })
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!isLoading && subjects.length > 0 && (
          <p className="text-sm text-muted-foreground">{filtered.length} of {subjects.length} subjects</p>
        )}

        {/* Create / Edit dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editTarget ? 'Edit Subject' : 'Add Subject'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-5 py-2">
              <div className="space-y-2">
                <Label>Subject Name <span className="text-destructive">*</span></Label>
                <Input
                  placeholder="e.g. Mathematics"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label>Code <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Input
                  placeholder="e.g. MATH101"
                  value={form.code}
                  onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label>Description <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Input
                  placeholder="Brief description..."
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>

              {/* Optional subject */}
              <label className="flex items-start gap-3 rounded-xl border border-border p-3 cursor-pointer">
                <Checkbox
                  checked={form.is_optional}
                  onCheckedChange={v => setForm(f => ({ ...f, is_optional: v === true }))}
                  className="mt-0.5"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">Students choose this subject</span>
                  <span className="block text-xs text-muted-foreground">
                    Tick for subjects like IRK or CRK that not every student takes. Only the students you choose
                    will see it on their results, and it won&apos;t affect anyone else&apos;s average.
                  </span>
                </span>
              </label>

              {/* Grade assignment */}
              <div className="space-y-2">
                <Label>
                  Assign to Class Levels
                  <span className="text-muted-foreground text-xs ml-2">(leave empty = all grades)</span>
                </Label>
                <div className="grid grid-cols-4 gap-2">
                  {gradeOptions.map(({ grade, label }) => {
                    const selected = form.grades.includes(grade);
                    return (
                      <button
                        key={grade}
                        onClick={() => toggleGrade(grade)}
                        className={cn(
                          'text-xs px-2 py-2 rounded-xl border transition-all',
                          selected
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background border-border hover:border-primary/40'
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                {form.grades.length === 0 && (
                  <p className="text-xs text-muted-foreground">No grades selected — subject will appear for all classes.</p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : editTarget ? 'Save Changes' : 'Create Subject'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Choose students dialog */}
        <Dialog open={!!pickSubject} onOpenChange={o => { if (!o) setPickSubject(null); }}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Choose students: {pickSubject?.name}</DialogTitle>
            </DialogHeader>
            {pickSubject && (
              <div className="space-y-4 py-2">
                <div className="space-y-2">
                  <Label>Class</Label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                    value={pickClassId}
                    onChange={e => e.target.value && loadPick(pickSubject, e.target.value)}
                  >
                    <option value="">Select a class</option>
                    {classesFor(pickSubject).map(c => (
                      <option key={c.id} value={c.id}>{c.name} · {c.academicYear}</option>
                    ))}
                  </select>
                </div>

                {pickLoading && <p className="text-sm text-muted-foreground">Loading students...</p>}

                {pickData && !pickLoading && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">
                        {pickChosen.size} of {pickData.students.length} take {pickSubject.name}
                      </p>
                      <div className="flex gap-2">
                        <Button type="button" size="sm" variant="outline" className="h-7 text-xs"
                          onClick={() => setPickChosen(new Set(pickData.students.map(st => st.id)))}>
                          Select all
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-7 text-xs"
                          onClick={() => setPickChosen(new Set())}>
                          Clear
                        </Button>
                      </div>
                    </div>
                    {pickData.students.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No students in this class yet.</p>
                    ) : (
                      <div className="max-h-72 overflow-y-auto rounded-xl border border-border divide-y">
                        {pickData.students.map(st => (
                          <label key={st.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50">
                            <Checkbox checked={pickChosen.has(st.id)} onCheckedChange={() => togglePick(st.id)} />
                            <span className="text-sm">{st.name}</span>
                            <span className="text-xs text-muted-foreground ml-auto">{st.studentId}</span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setPickSubject(null)}>Cancel</Button>
              <Button onClick={savePick} disabled={pickSaving || !pickData}>
                {pickSaving ? 'Saving...' : 'Save'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
