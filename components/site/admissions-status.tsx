'use client';

import { useEffect, useState } from 'react';
import { admissionsApi, AdmissionInfo } from '@/lib/admissions-api';

/** One line under the hero buttons, shown only while the school is taking applications. */
export function AdmissionsStatus() {
  const [info, setInfo] = useState<AdmissionInfo | null>(null);

  useEffect(() => {
    // Optional: if the portal can't be reached the line just stays off.
    admissionsApi.info().then(setInfo).catch(() => {});
  }, []);

  if (!info?.is_open) return <p className="mt-6 min-h-6" />;

  const closes = info.closes_on
    ? new Date(info.closes_on).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  return (
    <p className="mt-6 flex min-h-6 items-center gap-2.5 text-white/85">
      <span className="size-2.5 shrink-0 rounded-full bg-ochre" />
      <span>
        Admissions are open{info.academic_year ? ` for ${info.academic_year}` : ''}
        {closes ? `, closing ${closes}` : ''}
      </span>
    </p>
  );
}
