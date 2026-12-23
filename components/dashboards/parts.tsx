import * as React from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * The building blocks every role's dashboard is laid out with. Purely visual:
 * each dashboard still loads and works out its own data.
 */

type Icon = React.ComponentType<{ className?: string }>;

/** Button looks for use on the maroon header panel. */
export const onWine = {
  solid: 'h-11 rounded-full bg-ochre px-5 font-semibold text-[oklch(0.285_0.085_17)] hover:bg-ochre/90',
  line: 'h-11 rounded-full border-white/40 bg-transparent px-5 font-semibold text-white shadow-none hover:bg-white/10 hover:text-white dark:border-white/40 dark:bg-transparent dark:hover:bg-white/10',
};

export interface Figure {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  testId?: string;
}

/** The maroon panel at the top: who you are, what you can do, and the headline figures. */
export function DashboardHeader({ title, text, actions, figures }: {
  title: string;
  text: React.ReactNode;
  actions?: React.ReactNode;
  figures: Figure[];
}) {
  return (
    <section className="overflow-hidden rounded-3xl bg-wine text-white">
      <div className="flex flex-col gap-5 p-5 sm:p-8 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-bold sm:text-4xl">{title}</h1>
          <p className="mt-1.5 text-white/80">{text}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <dl
        className={cn(
          'grid gap-px border-t border-white/15 bg-white/15',
          figures.length === 3 ? 'sm:grid-cols-3' : 'grid-cols-2 xl:grid-cols-4'
        )}
      >
        {figures.map(figure => (
          <div key={figure.label} className="flex min-w-0 flex-col bg-wine px-5 py-5 sm:px-8 sm:py-6">
            <dt className="text-sm text-white/80">{figure.label}</dt>
            <dd
              className="mt-1 font-display text-2xl leading-tight font-bold break-words tabular-nums sm:text-3xl"
              data-testid={figure.testId}
            >
              {figure.value}
            </dd>
            {figure.note && <dd className="mt-1 text-sm text-white/70">{figure.note}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}

/** A white block with a heading. */
export function Panel({ title, text, action, className, children }: {
  title: string;
  text?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn('min-w-0 rounded-3xl border bg-card p-5 text-card-foreground sm:p-6', className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl leading-tight font-bold">{title}</h2>
          {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Classes for a shortcut tile; put them on the link or button itself so its behaviour stays its own. */
export const shortcut =
  'flex h-auto min-h-14 w-full min-w-0 flex-col items-start justify-start gap-3 rounded-2xl border bg-card px-4 py-4 text-left text-[15px] leading-tight font-semibold sm:flex-row sm:items-center sm:py-3 sm:text-base whitespace-normal text-card-foreground shadow-none transition-colors hover:border-primary/40 hover:bg-secondary hover:text-secondary-foreground dark:bg-card dark:hover:bg-secondary';

export function ShortcutIcon({ icon: Icon }: { icon: Icon }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
      <Icon className="size-5" />
    </span>
  );
}

/** The shortcuts row that sits under the header panel. */
export function Shortcuts({ children }: { children: React.ReactNode }) {
  return <nav aria-label="Shortcuts" className="grid grid-cols-2 gap-3 xl:grid-cols-4 has-[>:nth-child(3):last-child]:xl:grid-cols-3">{children}</nav>;
}

/** Initials, a name, a line under it, and something on the right. */
export function PersonRow({ initials, name, detail, right }: {
  initials: string;
  name: React.ReactNode;
  detail: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <Avatar className="size-10">
        <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{initials}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-sm text-muted-foreground">{detail}</p>
      </div>
      {right && <div className="shrink-0 text-right">{right}</div>}
    </div>
  );
}

export function EmptyNote({ icon: Icon, title, text }: { icon: Icon; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <Icon className="mb-3 size-8 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}

const NOTICE_DOT: Record<string, string> = {
  urgent: 'bg-destructive',
  high: 'bg-destructive',
  medium: 'bg-ochre',
};

export function NoticeList({ notices }: {
  notices: { id: string; title: string; content: string; priority?: string; foot?: React.ReactNode }[];
}) {
  return (
    <ul className="divide-y">
      {notices.map(notice => (
        <li key={notice.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
          <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', NOTICE_DOT[notice.priority ?? ''] ?? 'bg-clay')} />
          <div className="min-w-0">
            <p className="font-medium">{notice.title}</p>
            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{notice.content}</p>
            {notice.foot && <p className="mt-1.5 text-sm text-muted-foreground">{notice.foot}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DashboardLoading() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading your dashboard">
      <Skeleton className="h-72 rounded-3xl bg-wine/25 sm:h-64" />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    </div>
  );
}

export function DashboardError({ message }: { message?: string }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-3xl border bg-card p-6">
      <p className="flex items-center gap-2 font-semibold text-destructive">
        <AlertCircle className="size-5" /> Failed to load dashboard data
      </p>
      {message && <p className="mt-2 text-sm text-muted-foreground">{message}</p>}
    </div>
  );
}
