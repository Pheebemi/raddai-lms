import { SiteHeader } from '@/components/site/site-header';

/** Every admissions page wears the school's colours and the public header (left off when printing). */
export default function AdmissionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-site min-h-screen">
      <SiteHeader />
      {children}
    </div>
  );
}
