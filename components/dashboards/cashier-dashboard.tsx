'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Printer, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/auth-context';
import { cashierApi, classesApi, feeStructureApi, feesApi, fetchAcademicYears, handleApiError } from '@/lib/api';
import { CashierSummary, Class, FeeStructure, FeeTransaction } from '@/types';
import { RecordPaymentDialog } from '@/components/finance/record-payment-dialog';
import { ClassPaymentStatus } from '@/app/management/finance/class-payment-status';
import { ReportsTab } from '@/app/management/finance/reports-tab';

const naira = (value: number) => `₦${value.toLocaleString()}`;

/**
 * The cashier's fee desk: record offline payments, see what came in today
 * (by method, for counting the till), print receipts and the day sheet, and
 * check who has paid for a class. Nothing here can edit fees, results or staff.
 */
export function CashierDashboard() {
  const { user } = useAuth();
  // Blank means "today": the server works out today in Nigerian time, so a PC with the wrong clock or timezone still shows the right day.
  const [pickedDate, setPickedDate] = useState('');
  const [summary, setSummary] = useState<CashierSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [recordOpen, setRecordOpen] = useState(false);

  // Reference data for the By Class and Reports tabs.
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [transactions, setTransactions] = useState<FeeTransaction[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [activeYearId, setActiveYearId] = useState('');

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await cashierApi.getSummary(pickedDate || undefined));
    } catch (error) {
      toast.error(handleApiError(error) || 'Could not load today\'s payments');
    } finally {
      setLoading(false);
    }
  }, [pickedDate]);

  useEffect(() => {
    setLoading(true);
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    Promise.all([fetchAcademicYears(), classesApi.getAll(), feesApi.getPayments(), feeStructureApi.getAll()])
      .then(([years, classList, payments, structures]) => {
        setAcademicYears(years);
        setClasses(classList);
        setTransactions(payments);
        setFeeStructures(structures);
        const active = years.find((y: any) => y.is_active) || years[0];
        if (active) setActiveYearId(String(active.id));
      })
      .catch(error => toast.error(handleApiError(error) || 'Could not load fee data'));
  }, []);

  const afterRecorded = async () => {
    await Promise.all([loadSummary(), feesApi.getPayments().then(setTransactions)]);
  };

  const openPrint = (params: Record<string, string>) =>
    window.open(`/cashier/print?${new URLSearchParams(params)}`, '_blank', 'noopener');

  const date = summary?.date ?? '';
  const isToday = !pickedDate;
  const prettyDate = (date ? new Date(`${date}T00:00:00`) : new Date()).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Fee Desk</h1>
          <p className="text-muted-foreground">
            {user ? `${user.firstName} ${user.lastName}` : 'Cashier'} · record payments, print receipts, check who has paid
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            aria-label="Date"
            value={date}
            onChange={e => setPickedDate(e.target.value)}
            className="w-44"
          />
          <Button onClick={() => setRecordOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Record Payment
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{isToday ? 'Collected today' : `Collected ${prettyDate}`}</CardDescription>
            <CardTitle className="text-3xl" data-testid="day-total">{naira(summary?.day.total ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary?.day.count ?? 0} payment{summary?.day.count === 1 ? '' : 's'}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>This week</CardDescription>
            <CardTitle className="text-3xl">{naira(summary?.weekTotal ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Monday to {isToday ? 'today' : 'the chosen day'}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>This month</CardDescription>
            <CardTitle className="text-3xl">{naira(summary?.monthTotal ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Up to the chosen day</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>This session{summary?.session ? ` (${summary.session.name})` : ''}</CardDescription>
            <CardTitle className="text-3xl">{naira(summary?.session?.total ?? 0)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary?.session
              ? `1st ${naira(summary.session.byTerm.first)} · 2nd ${naira(summary.session.byTerm.second)} · 3rd ${naira(summary.session.byTerm.third)}`
              : 'No active session'}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="payments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="by_class">By Class</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="payments">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <CardTitle>{isToday ? "Today's payments" : `Payments on ${prettyDate}`}</CardTitle>
                <CardDescription>
                  {summary && summary.day.byMethod.length > 0
                    ? summary.day.byMethod.map(m => `${m.method}: ${naira(m.total)} (${m.count})`).join(' · ')
                    : 'Nothing recorded yet.'}
                </CardDescription>
              </div>
              <Button
                variant="outline"
                disabled={!summary || summary.entries.length === 0}
                onClick={() => openPrint({ type: 'day', ...(pickedDate ? { date: pickedDate } : {}) })}
              >
                <Printer className="mr-2 h-4 w-4" />
                Print day sheet
              </Button>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Term</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Taken by</TableHead>
                    <TableHead className="text-right">Receipt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(summary?.entries ?? []).map(entry => (
                    <TableRow key={entry.id}>
                      <TableCell>{new Date(entry.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</TableCell>
                      <TableCell>
                        <p className="font-medium">{entry.studentName}</p>
                        <p className="text-xs text-muted-foreground">{entry.studentId}</p>
                      </TableCell>
                      <TableCell>{entry.className || '—'}</TableCell>
                      <TableCell className="capitalize">{entry.term || '—'}</TableCell>
                      <TableCell>{entry.method}</TableCell>
                      <TableCell className="text-right font-medium">{naira(entry.amount)}</TableCell>
                      <TableCell className="text-right">{naira(entry.balance)}</TableCell>
                      <TableCell>{entry.recordedByName}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => openPrint({ type: 'receipt', entry: String(entry.id) })}>
                          <Receipt className="mr-2 h-4 w-4" />
                          Receipt
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {summary && summary.entries.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                        No payments recorded {isToday ? 'today' : 'on this day'}.
                      </TableCell>
                    </TableRow>
                  )}
                  {loading && !summary && (
                    <TableRow>
                      <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Loading…</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="by_class">
          <ClassPaymentStatus
            classes={classes}
            academicYears={academicYears}
            transactions={transactions}
            feeStructures={feeStructures}
            yearId={activeYearId}
            onRecalculated={async () => setTransactions(await feesApi.getPayments())}
          />
        </TabsContent>

        <TabsContent value="reports">
          <ReportsTab classes={classes} academicYears={academicYears} yearId={activeYearId} />
        </TabsContent>
      </Tabs>

      <RecordPaymentDialog
        open={recordOpen}
        onOpenChange={setRecordOpen}
        academicYears={academicYears}
        onRecorded={afterRecorded}
      />
    </div>
  );
}
