import Link from 'next/link';
import Image from 'next/image';
import { ADDRESS, EMAIL, PHONES } from './contact';

const LINKS = [
  { label: 'Apply for admission', href: '/admissions' },
  { label: 'Continue or reprint a form', href: '/admissions/retrieve' },
  { label: 'Student, parent and staff login', href: '/login' },
];

export function SiteFooter() {
  return (
    <footer className="bg-wine text-white print:hidden">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div className="flex items-start gap-5">
          <Image src="/logo.png" alt="Laazeere Academy crest" width={66} height={80} className="h-20 w-auto" />
          <div>
            <p className="font-display text-2xl font-bold">Laazeere Academy</p>
            <p className="mt-1 text-white/75">Education is Power</p>
          </div>
        </div>
        <ul className="space-y-1">
          {LINKS.map(link => (
            <li key={link.href}>
              <Link href={link.href} className="inline-block py-1.5 text-white/85 hover:text-white hover:underline">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <address className="space-y-1 text-white/85 not-italic">
          {PHONES.map(phone => (
            <a key={phone} href={`tel:${phone}`} className="block py-1.5 hover:text-white hover:underline">{phone}</a>
          ))}
          <a href={`mailto:${EMAIL}`} className="block py-1.5 break-words hover:text-white hover:underline">{EMAIL}</a>
          <p className="py-1.5">{ADDRESS}</p>
        </address>
      </div>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="border-t border-white/15 py-6 text-sm text-white/70">
          © {new Date().getFullYear()} Laazeere Academy, Jalingo.
        </p>
      </div>
    </footer>
  );
}
