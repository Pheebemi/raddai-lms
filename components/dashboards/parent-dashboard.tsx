'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import Link from 'next/link';
import { Users, FileText, MessageSquare, CheckCircle, Clock } from 'lucide-react';
import { NairaSign } from '@/components/icons/naira-sign';
import {
  DashboardHeader, DashboardLoading, EmptyNote, NoticeList, Panel, ShortcutIcon, Shortcuts, shortcut,
} from './parts';
import { usersApi, feesApi, resultsApi, announcementsApi } from '@/lib/api';
import { toast } from 'sonner';

export function ParentDashboard() {
  const { user } = useAuth();
  const [children, setChildren] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      try {
        const [parents, paymentsData, resultsData, announcementsData] = await Promise.all([
          usersApi.getParents(),
          feesApi.getPayments(),
          resultsApi.getList(),
          announcementsApi.getList().catch(() => []),
        ]);
        const me = parents.find((p: any) => p.user.id === user.id);
        setChildren(me?.children || []);
        setPayments(paymentsData);
        setResults(resultsData);
        setAnnouncements(announcementsData.slice(0, 3));
      } catch {
        toast.error('Failed to load dashboard data');
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [user]);

  if (!user) return null;

  if (isLoading) return <DashboardLoading />;

  // Summary stats
  const totalChildren = children.length;
  const totalPendingFees = payments
    .filter(p => p.status === 'pending' || p.status === 'partial' || p.status === 'overdue')
    .reduce((sum, p) => sum + ((p.totalAmount ?? p.amount) - p.amount), 0);
  const totalPaidFees = payments
    .filter(p => p.status === 'paid')
    .reduce((sum, p) => sum + p.amount, 0);

  const getChildSummary = (childId: string) => {
    const childPayments = payments.filter(p => p.studentId === childId);
    const childResults = results.filter(r => r.studentId === childId);
    const paidTerms = ['first', 'second', 'third'].filter(term =>
      childPayments.some(p => p.term === term && p.status === 'paid')
    );
    const avgPercentage = childResults.length > 0
      ? Math.round(childResults.reduce((s, r) => s + r.percentage, 0) / childResults.length)
      : null;
    return { paidTerms, avgPercentage, resultCount: childResults.length };
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <DashboardHeader
        title={`Welcome, ${user.firstName}`}
        text={`An overview of your ${totalChildren > 1 ? 'children' : 'child'}’s progress.`}
        figures={[
          { label: 'Children', value: totalChildren, note: 'Enrolled in school' },
          { label: 'Fees paid', value: `₦${totalPaidFees.toLocaleString()}`, note: 'Across all children' },
          {
            label: 'Pending fees',
            value: <span className={totalPendingFees > 0 ? 'text-ochre' : ''}>₦{totalPendingFees.toLocaleString()}</span>,
            note: 'Outstanding balance',
          },
        ]}
      />

      <Shortcuts>
        {[
          { label: 'View Results', href: '/dashboard/results', icon: FileText },
          { label: 'Pay Fees', href: '/dashboard/fees', icon: NairaSign },
          { label: 'My Children', href: '/parent/children', icon: Users },
          { label: 'Announcements', href: '/announcements', icon: MessageSquare },
        ].map(({ label, href, icon }) => (
          <Link key={label} href={href} className={shortcut}>
            <ShortcutIcon icon={icon} /> {label}
          </Link>
        ))}
      </Shortcuts>

      <div className="grid items-start gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Panel title="My children">
          {totalChildren === 0 ? (
            <EmptyNote
              icon={Users}
              title="No child attached yet"
              text="No children have been linked to your account. Contact the school administration."
            />
          ) : (
            <ul className="divide-y">
              {children.map((child: any) => {
                const { paidTerms, avgPercentage, resultCount } = getChildSummary(child.id);
                return (
                  <li key={child.id} className="py-6 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-display text-2xl leading-tight font-bold break-words">
                          {child.user.firstName} {child.user.lastName}
                        </h3>
                        <p className="mt-1 text-muted-foreground">
                          {child.class || 'No class'} · {child.studentId}
                        </p>
                      </div>
                      {avgPercentage !== null && (
                        <p className="shrink-0 text-right">
                          <span className="block font-display text-3xl leading-none font-bold tabular-nums">{avgPercentage}%</span>
                          <span className="text-sm text-muted-foreground">average</span>
                        </p>
                      )}
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {['first', 'second', 'third'].map(term => {
                        const paid = paidTerms.includes(term);
                        return (
                          <div key={term} className={`rounded-xl px-3 py-2.5 ${paid ? 'bg-success/12' : 'bg-muted'}`}>
                            <p className="text-sm capitalize">{term}<span className="hidden sm:inline"> term</span></p>
                            <p className={`mt-0.5 flex items-center gap-1.5 font-semibold ${paid ? 'text-success' : 'text-muted-foreground'}`}>
                              {paid ? <CheckCircle className="size-4 shrink-0" /> : <Clock className="size-4 shrink-0" />}
                              {paid ? 'Paid' : 'Unpaid'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {resultCount} result{resultCount === 1 ? '' : 's'} uploaded
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Announcements" text="Latest school updates">
          {announcements.length === 0
            ? <EmptyNote icon={MessageSquare} title="No announcements" />
            : <NoticeList notices={announcements} />}
        </Panel>
      </div>
    </div>
  );
}
