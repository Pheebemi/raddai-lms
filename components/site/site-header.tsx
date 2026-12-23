'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useTheme } from 'next-themes';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';

const NAV = [
  { label: 'Classes', href: '/#classes' },
  { label: 'School life', href: '/#school-life' },
  { label: 'About', href: '/#about' },
  { label: 'Admissions', href: '/admissions' },
  { label: 'Contact', href: '/#contact' },
];

export function SiteHeader() {
  const { resolvedTheme, setTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);

  const portal = isAuthenticated
    ? { href: '/dashboard', label: 'My dashboard' }
    : { href: '/login', label: 'Portal login' };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 rounded-md" onClick={() => setOpen(false)}>
          <Image src="/logo.png" alt="" width={36} height={44} className="h-11 w-auto" priority />
          <span className="font-display text-lg leading-none font-bold">Laazeere Academy</span>
        </Link>

        <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map(item => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-2">
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label="Switch between light and dark"
            className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Sun className="size-5 dark:hidden" />
            <Moon className="hidden size-5 dark:block" />
          </button>
          <Link
            href={portal.href}
            className="hidden h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:inline-flex"
          >
            {portal.label}
          </Link>
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="grid size-11 place-items-center rounded-full hover:bg-muted lg:hidden"
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="site-menu"
          aria-label="Main"
          className="absolute inset-x-0 top-full border-b border-border bg-background px-4 pb-6 sm:px-6 lg:hidden"
        >
          {NAV.map(item => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block border-b border-border py-4 font-display text-xl font-semibold"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={portal.href}
            className="mt-6 flex h-12 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground sm:hidden"
          >
            {portal.label}
          </Link>
        </nav>
      )}
    </header>
  );
}
