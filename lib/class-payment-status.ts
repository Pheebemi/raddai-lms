import { FeeStructure, FeeTransaction, Student } from '@/types';

export type Term = 'first' | 'second' | 'third';
export type PayState = 'paid' | 'partial' | 'unpaid';

export const TERM_LABEL: Record<Term, string> = {
  first: 'First Term',
  second: 'Second Term',
  third: 'Third Term',
};

export const PAY_STATE_LABEL: Record<PayState, string> = {
  paid: 'Paid',
  partial: 'Part paid',
  unpaid: 'Not paid',
};

export interface PaymentRow {
  student: Student;
  paid: number;
  fee: number | null;
  balance: number | null;
  state: PayState;
}

export const studentName = (student: Student) => `${student.user.firstName} ${student.user.lastName}`.trim();

// Mirrors the server's tuition lookup (a rate for the term wins, then the most specific rate) so a student with
// no payment yet still shows the fee they owe.
export const tuitionFor = (
  student: Student,
  grade: number,
  yearId: string,
  structures: FeeStructure[],
  term?: Term
): number | null => {
  const pick = (studentType: string) =>
    structures
      .filter(s =>
        s.feeType === 'tuition' &&
        s.academicYearId === yearId &&
        s.grade === grade &&
        s.studentType === studentType &&
        (!s.term || !term || s.term === term) &&
        (!s.gender || s.gender === student.gender) &&
        (!s.department || s.department === student.department) &&
        (!s.section || s.section === student.section)
      )
      .sort((a, b) =>
        // A rate set for this term beats the all-terms rate, then the most specific class/student.
        Number(!!b.term) - Number(!!a.term) ||
        Number(!!b.section) - Number(!!a.section) ||
        Number(!!b.gender) - Number(!!a.gender) ||
        Number(!!b.department) - Number(!!a.department)
      )[0];

  const type = student.studentType || 'new';
  const found = pick(type) || (type === 'returning' ? pick('new') : undefined);
  return found ? found.amount : null;
};

/** One row per student in the class for the chosen term and academic year, A–Z by name. */
export const buildPaymentRows = (
  students: Student[],
  grade: number,
  term: Term,
  yearId: string,
  transactions: FeeTransaction[],
  feeStructures: FeeStructure[]
): PaymentRow[] =>
  [...students]
    .sort((a, b) => studentName(a).localeCompare(studentName(b)))
    .map(student => {
      const record = transactions.find(
        t => t.studentId === student.id && t.term === term && t.academicYearId === yearId
      );
      const paid = record?.amount ?? 0;
      // Measure against today's fee: a payment keeps the total from when it was
      // recorded, which is stale once the fee has been changed.
      const fee = tuitionFor(student, grade, yearId, feeStructures, term) ?? (record?.totalAmount || null);
      let state: PayState = 'unpaid';
      if (fee != null ? paid >= fee && paid > 0 : record?.status === 'paid') state = 'paid';
      else if (paid > 0) state = 'partial';
      return { student, paid, fee, state, balance: fee != null ? Math.max(fee - paid, 0) : null };
    });

export const filterPaymentRows = (rows: PaymentRow[], status: 'all' | PayState, search: string): PaymentRow[] => {
  const q = search.trim().toLowerCase();
  return rows.filter(r => {
    if (status !== 'all' && r.state !== status) return false;
    if (q && !studentName(r.student).toLowerCase().includes(q) && !r.student.studentId.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
};
