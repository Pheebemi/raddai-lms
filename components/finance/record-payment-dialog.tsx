'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { feesApi, usersApi, handleApiError } from '@/lib/api';
import { FeeTransaction, Student } from '@/types';
import { toast } from 'sonner';

const EMPTY_FORM = {
  studentId: '',
  academicYearId: '',
  term: '',
  amount: '',
  paymentMethod: 'Cash',
  reference: '',
  remarks: '',
};

/**
 * Record an offline fee payment (cash, transfer, POS...). Shared by the
 * management Finance page and the cashier's desk; the backend allows both.
 * `onRecorded` gets the saved payment so the caller can refresh its numbers.
 */
export function RecordPaymentDialog({
  open,
  onOpenChange,
  academicYears,
  onRecorded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  academicYears: any[];
  onRecorded?: (payment: FeeTransaction) => Promise<void> | void;
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [isRecording, setIsRecording] = useState(false);

  // Student picker: searches as you type rather than loading the whole roster.
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Student[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState('');

  // Which terms the chosen student has already paid, so a settled term can't be picked.
  const [termStatus, setTermStatus] = useState<Record<string, FeeTransaction>>({});
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);

  // Start fresh, on the active year, every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    const active = academicYears.find((y: any) => y.is_active);
    setForm({ ...EMPTY_FORM, academicYearId: active ? active.id.toString() : '' });
    setQuery('');
    setResults([]);
    setSelectedLabel('');
    setTermStatus({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!query.trim() || selectedLabel) {
      setResults([]);
      return;
    }
    setIsSearching(true);
    const timeout = setTimeout(() => {
      usersApi.searchStudents(query)
        .then(setResults)
        .catch(() => toast.error('Failed to search students'))
        .finally(() => setIsSearching(false));
    }, 300);
    return () => clearTimeout(timeout);
  }, [query, selectedLabel]);

  const loadTermStatus = (studentId: string, academicYearId: string) => {
    setIsLoadingStatus(true);
    feesApi.getStudentPayments(studentId)
      .then((payments) => {
        const byTerm: Record<string, FeeTransaction> = {};
        payments
          .filter((p) => p.studentId === studentId)
          .filter((p) => !academicYearId || p.academicYearId === academicYearId)
          .forEach((p) => { if (p.term) byTerm[p.term] = p; });
        setTermStatus(byTerm);
      })
      .catch(() => toast.error('Failed to load this student\'s payment status'))
      .finally(() => setIsLoadingStatus(false));
  };

  const selectStudent = (s: Student) => {
    setForm({ ...form, studentId: s.id, term: '' });
    setSelectedLabel(`${s.user.firstName} ${s.user.lastName} — ${s.studentId} (${s.class || 'No class'})`);
    setQuery('');
    setShowResults(false);
    loadTermStatus(s.id, form.academicYearId);
  };

  const record = async () => {
    if (!form.studentId || !form.amount) {
      toast.error('Please select a student and enter an amount.');
      return;
    }
    try {
      setIsRecording(true);
      const payment = await feesApi.recordManualPayment({
        student_id: form.studentId,
        academic_year: form.academicYearId || undefined,
        term: form.term || undefined,
        amount: parseFloat(form.amount),
        payment_method: form.paymentMethod,
        reference: form.reference || undefined,
        remarks: form.remarks || undefined,
      });
      toast.success('Payment recorded — it now shows on the student and parent portals.');
      onOpenChange(false);
      await onRecorded?.(payment);
    } catch (error: any) {
      toast.error(handleApiError(error) || 'Failed to record payment');
    } finally {
      setIsRecording(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Record a fee payment made offline (cash, bank transfer, POS, etc.). It's saved the
            same way as an online payment and will immediately show on the student's and
            parent's fee history.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2 relative">
            <Label>Student *</Label>
            <Input
              value={selectedLabel || query}
              onChange={(e) => {
                setSelectedLabel('');
                setForm({ ...form, studentId: '' });
                setQuery(e.target.value);
                setShowResults(true);
              }}
              onFocus={() => setShowResults(true)}
              onBlur={() => setShowResults(false)}
              placeholder="Type a student's name or ID to search..."
              autoComplete="off"
            />
            {showResults && query.trim() && !selectedLabel && (
              <div className="absolute z-10 mt-1 w-full max-h-60 overflow-auto rounded-md border bg-popover shadow-md">
                {isSearching ? (
                  <div className="px-3 py-2 text-sm text-muted-foreground">Searching...</div>
                ) : results.length > 0 ? (
                  results.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="w-full text-left px-3 py-2 text-sm hover:bg-accent"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectStudent(s);
                      }}
                    >
                      {s.user.firstName} {s.user.lastName} — {s.studentId} ({s.class || 'No class'})
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-2 text-sm text-muted-foreground">No students found</div>
                )}
              </div>
            )}
            {form.studentId && (
              <p className="text-xs text-muted-foreground">
                {isLoadingStatus ? 'Checking payment status...' : (
                  ['first', 'second', 'third'].map((t) => {
                    const p = termStatus[t];
                    const label = t.charAt(0).toUpperCase() + t.slice(1);
                    return p?.status === 'paid'
                      ? `${label}: Paid`
                      : p?.status === 'partial'
                      ? `${label}: Partial (₦${p.amount.toLocaleString()} of ₦${(p.totalAmount ?? p.amount).toLocaleString()})`
                      : `${label}: Unpaid`;
                  }).join(' · ')
                )}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Academic Year</Label>
              <Select
                value={form.academicYearId}
                onValueChange={(v) => {
                  setForm({ ...form, academicYearId: v, term: '' });
                  if (form.studentId) loadTermStatus(form.studentId, v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Active year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((y: any) => (
                    <SelectItem key={y.id} value={y.id.toString()}>{y.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Term</Label>
              <Select value={form.term} onValueChange={(v) => setForm({ ...form, term: v })}>
                <SelectTrigger aria-label="Term">
                  <SelectValue placeholder="Next unpaid term" />
                </SelectTrigger>
                <SelectContent>
                  {(['first', 'second', 'third'] as const).map((t) => {
                    const isPaid = termStatus[t]?.status === 'paid';
                    return (
                      <SelectItem key={t} value={t} disabled={isPaid}>
                        {t.charAt(0).toUpperCase() + t.slice(1)} Term{isPaid ? ' — already paid' : ''}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Amount (₦) *</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="e.g. 50000"
              />
            </div>
            <div className="space-y-2">
              <Label>Payment Method *</Label>
              <Select value={form.paymentMethod} onValueChange={(v) => setForm({ ...form, paymentMethod: v })}>
                <SelectTrigger aria-label="Payment method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash">Cash</SelectItem>
                  <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                  <SelectItem value="POS">POS</SelectItem>
                  <SelectItem value="Cheque">Cheque</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Reference (optional)</Label>
            <Input
              value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              placeholder="Bank reference or slip number. Leave blank to auto-generate"
            />
          </div>

          <div className="space-y-2">
            <Label>Remarks (optional)</Label>
            <Input
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              placeholder="e.g. Paid at the bursary office"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={record} disabled={isRecording}>
            {isRecording ? 'Recording...' : 'Record Payment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
