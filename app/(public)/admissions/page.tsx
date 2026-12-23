'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { admissionsApi, AdmissionInfo, AdmissionLevel } from '@/lib/admissions-api';
import { levelBucket, LevelBucket } from '@/lib/admission-fee-schedule';
import { SiteFooter } from '@/components/site/site-footer';
import { PHONES } from '@/components/site/contact';

const naira = (amount: number) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency', currency: 'NGN', maximumFractionDigits: 0,
  }).format(amount);

const WRAP = 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8';
const CTA = 'inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 font-semibold transition-opacity hover:opacity-90';

const GROUPS: { bucket: LevelBucket; name: string }[] = [
  { bucket: 'nursery_primary', name: 'Nursery and primary' },
  { bucket: 'jss', name: 'Junior secondary' },
  { bucket: 'sss', name: 'Senior secondary' },
];

export default function AdmissionsLandingPage() {
  const [info, setInfo] = useState<AdmissionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    admissionsApi.info()
      .then(setInfo)
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const open = !!info?.is_open;
  const closes = info?.closes_on
    ? new Date(info.closes_on).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  return (
    <>
      <main>
        <section className="bg-wine text-white">
          <div className={`${WRAP} grid gap-10 py-14 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:py-20`}>
            <div>
              <h1 className="max-w-2xl font-display text-5xl leading-[1.02] font-bold sm:text-6xl">
                {!loading && info && !open ? 'Admissions are closed for now' : 'Apply to Laazeere Academy'}
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/85">
                {!loading && info && !open
                  ? 'Please check back later. If you already started an application, you can still find it and print it.'
                  : 'Enter a few details, pay the application fee online, then fill the full form. Places are for Pre-Nursery to SS 3.'}
              </p>
              {open && (info?.academic_year || closes) && (
                <p className="mt-5 flex items-center gap-2.5">
                  <span className="size-2.5 shrink-0 rounded-full bg-ochre" />
                  <span>
                    {info?.academic_year ? `Open for ${info.academic_year}` : 'Open now'}
                    {closes ? `, closing ${closes}` : ''}
                  </span>
                </p>
              )}
            </div>
            <div className="flex flex-col gap-3 lg:items-stretch">
              {open && (
                <Link href="/admissions/apply" className={`${CTA} bg-ochre text-[oklch(0.285_0.085_17)]`}>
                  Start a new application <ArrowRight className="size-5" />
                </Link>
              )}
              <Link href="/admissions/retrieve" className={`${CTA} text-white ring-1 ring-white/45 ring-inset`}>
                Continue or reprint my form
              </Link>
              <p className="text-white/75">
                Already paid? Find your form with the email or phone number you used.
              </p>
            </div>
          </div>
        </section>

        <div className={`${WRAP} min-h-80 py-16 lg:py-24`}>
          {loading && (
            <p className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" /> Checking whether admissions are open…
            </p>
          )}

          {!loading && error && (
            <div className="flex max-w-xl items-start gap-3">
              <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
              <div>
                <p className="font-semibold">We could not load the admission details.</p>
                <p className="mt-1 text-muted-foreground">{error}</p>
                <p className="mt-1 text-muted-foreground">Refresh the page, or call {PHONES[0]}.</p>
              </div>
            </div>
          )}

          {!loading && info && !open && (
            <p className="max-w-xl text-lg text-muted-foreground">
              Questions about the next intake? Call the admissions office on{' '}
              <a href={`tel:${PHONES[0]}`} className="font-semibold text-foreground underline underline-offset-4">{PHONES[0]}</a>.
            </p>
          )}

          {!loading && open && info && (
            <>
              {info.instructions && (
                <section className="mb-16 grid gap-4 lg:grid-cols-[1fr_2fr]">
                  <h2 className="font-display text-3xl font-bold">Before you begin</h2>
                  <p className="max-w-2xl text-lg leading-relaxed whitespace-pre-line">{info.instructions}</p>
                </section>
              )}
              <h2 className="font-display text-3xl font-bold sm:text-4xl">Application fee by class</h2>
              <div className="mt-8 grid gap-x-12 gap-y-12 md:grid-cols-3">
                {GROUPS.map(group => {
                  const levels = info.levels.filter(level => levelBucket(level.value) === group.bucket);
                  return levels.length > 0 && <FeeGroup key={group.bucket} name={group.name} levels={levels} />;
                })}
              </div>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function FeeGroup({ name, levels }: { name: string; levels: AdmissionLevel[] }) {
  return (
    <section>
      <h3 className="border-b-2 border-foreground pb-3 font-display text-xl font-semibold">{name}</h3>
      <dl className="divide-y divide-border">
        {levels.map(level => (
          <div key={level.value} className="flex items-baseline justify-between gap-4 py-3">
            <dt>{level.label}</dt>
            <dd className="font-semibold tabular-nums">{naira(level.fee)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
