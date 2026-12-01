'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/protected-route';
import { Button } from '@/components/ui/button';
import { cashierApi } from '@/lib/api';
import { CashierSummary, PaymentEntry } from '@/types';
import { Loader2, Printer, AlertCircle } from 'lucide-react';

const naira = (value: number) => `₦${value.toLocaleString()}`;
const TERM: Record<string, string> = { first: 'First Term', second: 'Second Term', third: 'Third Term' };
const cell = 'border border-neutral-400 px-2 py-1.5';
const head = `${cell} bg-neutral-100`;

function Header({ title }: { title: string }) {
  return (
    <header className="border-b-2 border-black pb-4 mb-6">
      <div className="flex items-center justify-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Laazeere Academy" className="w-20 h-20 object-contain shrink-0" />
        <div className="text-center">
          <h1 className="text-2xl font-bold uppercase tracking-wide leading-tight">Laazeere Academy</h1>
          <p className="text-xs italic">Education is Power</p>
          <p className="text-xs mt-1">Samunaka Sabon Gari, Jalingo, Taraba State, Nigeria</p>
          <p className="text-xs">08066115707, 09060405589, 08039305511 · info@laazeereacademy.com</p>
        </div>
      </div>
      <h2 className="text-base font-semibold mt-4 uppercase text-center border-t border-neutral-300 pt-3">{title}</h2>
    </header>
  );
}

function Receipt({ entry }: { entry: PaymentEntry }) {
  const when = new Date(entry.createdAt);
  const rows: [string, string][] = [
    ['Receipt No.', entry.receiptNumber],
    ['Date', `${when.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, ${when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`],
    ['Student', entry.studentName],
    ['Student ID', entry.studentId],
    ['Class', entry.className || '—'],
    ['Session / Term', `${entry.academicYearName || '—'} · ${entry.term ? TERM[entry.term] : '—'}`],
    ['Payment method', entry.method],
    ...(entry.reference ? [['Reference', entry.reference] as [string, string]] : []),
    ['Term fee', naira(entry.totalFee)],
    ['Amount received', naira(entry.amount)],
    ['Paid so far this term', naira(entry.paidToDate)],
    ['Balance', naira(entry.balance)],
    ['Received by', entry.recordedByName],
  ];
  return (
    <>
      <Header title="Fee Payment Receipt" />
      <table className="w-full text-sm border-collapse">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th className={`${head} text-left w-1/3`}>{label}</th>
              <td className={`${cell} ${label === 'Amount received' ? 'font-bold text-base' : ''}`}>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-sm font-semibold">
        {entry.balance === 0 ? 'This term is fully paid. Thank you.' : `Balance outstanding: ${naira(entry.balance)}`}
      </p>
      <div className="mt-10 flex justify-between text-xs text-neutral-600">
        <span>Cashier's signature: ______________________</span>
        <span>Official stamp</span>
      </div>
    </>
  );
}

function DaySheet({ summary }: { summary: CashierSummary }) {
  const label = new Date(`${summary.date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  return (
    <>
      <Header title={`Day Sheet: ${label}`} />
      <div className="flex justify-between text-sm mb-4">
        <p><strong>{summary.day.count} payment{summary.day.count === 1 ? '' : 's'} · Total {naira(summary.day.total)}</strong></p>
        <p>
          <strong>Printed:</strong>{' '}
          {new Date().toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>
      <table className="w-full text-sm border-collapse mb-6">
        <thead>
          <tr>
            <th className={`${head} w-12 text-center`}>S/N</th>
            <th className={`${head} text-left`}>Receipt</th>
            <th className={`${head} text-left`}>Student</th>
            <th className={`${head} text-left`}>Class</th>
            <th className={`${head} text-left`}>Term</th>
            <th className={`${head} text-left`}>Method</th>
            <th className={`${head} text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {summary.entries.map((e, i) => (
            <tr key={e.id} className="print:break-inside-avoid">
              <td className={`${cell} text-center`}>{i + 1}</td>
              <td className={`${cell} font-mono`}>{e.receiptNumber}</td>
              <td className={cell}>{e.studentName}<span className="text-neutral-500"> ({e.studentId})</span></td>
              <td className={cell}>{e.className || '—'}</td>
              <td className={cell}>{e.term ? TERM[e.term] : '—'}</td>
              <td className={cell}>{e.method}</td>
              <td className={`${cell} text-right`}>{naira(e.amount)}</td>
            </tr>
          ))}
          {summary.entries.length === 0 && (
            <tr><td colSpan={7} className={`${cell} py-6 text-center text-neutral-500`}>No payments recorded on this day.</td></tr>
          )}
          <tr className="font-semibold">
            <td colSpan={6} className={`${cell} text-right bg-neutral-100`}>Total</td>
            <td className={`${cell} text-right bg-neutral-100`}>{naira(summary.day.total)}</td>
          </tr>
        </tbody>
      </table>

      <h3 className="font-semibold mb-1">By payment method</h3>
      <table className="w-full text-sm border-collapse mb-8">
        <thead>
          <tr>
            <th className={`${head} text-left`}>Method</th>
            <th className={`${head} text-right`}>Payments</th>
            <th className={`${head} text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {summary.day.byMethod.map(m => (
            <tr key={m.method}>
              <td className={cell}>{m.method}</td>
              <td className={`${cell} text-right`}>{m.count}</td>
              <td className={`${cell} text-right`}>{naira(m.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-between text-xs text-neutral-600">
        <span>Cashier: ______________________</span>
        <span>Checked by: ______________________</span>
      </div>
    </>
  );
}

/**
 * Printable receipt or day sheet for the cashier. "Print" opens the browser's
 * print dialog, where it can also be saved as a PDF.
 * /cashier/print?type=receipt&entry=ID  or  ?type=day&date=YYYY-MM-DD
 */
function CashierPrint() {
  const [entry, setEntry] = useState<PaymentEntry | null>(null);
  const [summary, setSummary] = useState<CashierSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const load = q.get('type') === 'receipt'
      ? cashierApi.getReceipt(q.get('entry') || '').then(setEntry)
      : cashierApi.getSummary(q.get('date') || undefined).then(setSummary);
    load.catch(err => setError(err.message || 'Could not load this page.'));
  }, []);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 text-center">
        <div>
          <AlertCircle className="h-6 w-6 text-destructive mx-auto mb-3" />
          <p className="font-semibold">We could not load it</p>
          <p className="text-sm text-muted-foreground mt-1">{error}</p>
          <Link href="/dashboard/cashier" className="text-sm text-primary hover:underline mt-3 inline-block">Back to the fee desk</Link>
        </div>
      </div>
    );
  }
  if (!entry && !summary) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 print:bg-white">
      <style jsx global>{`
        @media print {
          .no-print { display: none !important; }
          @page { margin: 14mm; size: A4; }
          body { background: white; }
        }
      `}</style>
      <div className="no-print sticky top-0 z-10 bg-background border-b border-border">
        <div className="max-w-[210mm] mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/dashboard/cashier" className="text-sm text-muted-foreground hover:text-primary">Fee desk</Link>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-2" /> Print / Save as PDF
          </Button>
        </div>
      </div>
      <div className="max-w-[210mm] mx-auto bg-white text-black p-8 sm:p-10 my-6 print:my-0 shadow-sm print:shadow-none">
        {entry ? <Receipt entry={entry} /> : summary ? <DaySheet summary={summary} /> : null}
      </div>
    </div>
  );
}

export default function CashierPrintPage() {
  return (
    <ProtectedRoute allowedRoles={['management', 'admin']} allowCashier>
      <CashierPrint />
    </ProtectedRoute>
  );
}
