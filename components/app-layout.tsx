'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Menu,
  Home,
  Users,
  GraduationCap,
  FileText,
  Settings,
  LogOut,
  Bell,
  Moon,
  Sun,
  User,
  BookOpen,
  Calendar,
  BarChart3,
  Upload,
  CreditCard,
  Receipt,
  MessageSquare,
  Trophy,
  Heart,
  Download,
  Eye,
  ClipboardList,
} from 'lucide-react';
import { NairaSign } from '@/components/icons/naira-sign';
import Image from 'next/image';
import { useTheme } from 'next-themes';
import { UserRole, NavItem } from '@/types';
import { cn } from '@/lib/utils';
import { isCashier } from '@/lib/cashier';

interface SidebarContentProps {
  navigationItems: NavItem[];
  user: NonNullable<ReturnType<typeof useAuth>['user']>;
  setSidebarOpen: (open: boolean) => void;
}

const SidebarContent: React.FC<SidebarContentProps> = ({ navigationItems, user, setSidebarOpen }) => {
  const pathname = usePathname();

  // Only the closest match lights up, so /dashboard/results doesn't also highlight Dashboard.
  const links = navigationItems.flatMap(item => item.children ?? [item]);
  const activeHref = links
    .map(link => link.href)
    .filter(href => pathname === href || pathname.startsWith(href + '/'))
    .sort((a, b) => b.length - a.length)[0];

  const renderLink = (item: NavItem) => {
    const Icon = iconMap[item.icon as keyof typeof iconMap];
    const isActive = item.href === activeHref;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-[15px] font-medium transition-colors',
          isActive
            ? 'bg-sidebar-accent text-sidebar-foreground'
            : 'text-sidebar-foreground/75 hover:bg-sidebar-foreground/8 hover:text-sidebar-foreground'
        )}
        onClick={() => setSidebarOpen(false)}
      >
        <Icon className={cn('size-[18px] shrink-0', isActive && 'text-sidebar-primary')} />
        {item.title}
        {item.badge && (
          <Badge variant="secondary" className="ml-auto">
            {item.badge}
          </Badge>
        )}
      </Link>
    );
  };

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <Link href="/dashboard" className="flex h-20 shrink-0 items-center gap-3 px-5">
        <Image src="/logo.png" alt="" width={36} height={44} className="h-11 w-auto" />
        <span className="font-display text-lg leading-tight font-bold">Laazeere Academy</span>
      </Link>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4 [scrollbar-color:var(--sidebar-border)_transparent] [scrollbar-width:thin]">
        {navigationItems.map(item => {
          const heading = item.children ? item.title : item.section;
          return (
            <div key={item.href} className="space-y-0.5">
              {heading && (
                <p className="px-3 pt-5 pb-1 text-sm text-sidebar-foreground/60">{heading}</p>
              )}
              {item.children ? item.children.map(renderLink) : renderLink(item)}
            </div>
          );
        })}
      </nav>

      <div className="flex shrink-0 items-center gap-3 border-t border-sidebar-border px-5 py-4">
        <Avatar className="size-9">
          <AvatarImage src={user.avatar} alt={user.firstName} />
          <AvatarFallback className="bg-sidebar-primary text-sm font-semibold text-sidebar-primary-foreground">
            {user.firstName[0]}{user.lastName[0]}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {user.firstName} {user.lastName}
          </p>
          <p className="text-sm text-sidebar-foreground/70 capitalize">{user.role}</p>
        </div>
      </div>
    </div>
  );
};

// Navigation items for each role
const getNavigationItems = (role: UserRole, cashier = false): NavItem[] => {
  const baseItems: NavItem[] = [
    {
      title: 'Dashboard',
      href: '/dashboard',
      icon: 'Home',
    },
  ];

  if (cashier) {
    return [
      { title: 'Finance', href: '/management/finance', icon: 'NairaSign' },
      { title: 'Fee Desk', href: '/dashboard/cashier', icon: 'Receipt' },
      { title: 'Announcements', href: '/announcements', icon: 'MessageSquare' },
      { title: 'Settings', href: '/settings', icon: 'Settings' },
    ];
  }

  const roleSpecificItems: Record<UserRole, NavItem[]> = {
    admin: [
      ...baseItems,
      {
        title: 'Management',
        href: '/management',
        icon: 'Users',
        children: [
          { title: 'Admissions', href: '/management/admissions', icon: 'ClipboardList' },
          { title: 'Students', href: '/management/students', icon: 'GraduationCap' },
          { title: 'Staff', href: '/management/staff', icon: 'Users' },
          { title: 'Finance', href: '/management/finance', icon: 'NairaSign' },
        ],
      },
      { title: 'Announcements', href: '/announcements', icon: 'MessageSquare' },
      { title: 'Settings', href: '/settings', icon: 'Settings' },
    ],
    management: [
      ...baseItems,
      { title: 'Students', href: '/management/students', icon: 'GraduationCap', section: 'People' },
      { title: 'Parents', href: '/management/parents', icon: 'Heart' },
      { title: 'Staff', href: '/management/staff', icon: 'Users' },
      { title: 'Admissions', href: '/management/admissions', icon: 'ClipboardList' },
      { title: 'Finance', href: '/management/finance', icon: 'NairaSign', section: 'Money' },
      { title: 'Staff Salaries', href: '/dashboard/management/salary', icon: 'CreditCard' },
      { title: 'Results Export', href: '/dashboard/management/results', icon: 'Download', section: 'Results' },
      { title: 'Results Visibility', href: '/management/results-visibility', icon: 'Eye' },
      { title: 'Academic Years', href: '/management/academic-years', icon: 'Calendar', section: 'School setup' },
      { title: 'Classes', href: '/management/classes', icon: 'BookOpen' },
      { title: 'Subjects', href: '/management/subjects', icon: 'FileText' },
      { title: 'Announcements', href: '/announcements', icon: 'MessageSquare', section: 'General' },
      { title: 'Settings', href: '/settings', icon: 'Settings' },
    ],
    staff: [
      ...baseItems,
      { title: 'Attendance', href: '/attendance', icon: 'Calendar' },
      { title: 'Upload Results', href: '/dashboard/results/upload', icon: 'Upload' },
      { title: 'Announcements', href: '/announcements', icon: 'MessageSquare' },
      { title: 'Settings', href: '/settings', icon: 'Settings' },
    ],
    student: [
      ...baseItems,
      { title: 'My Results', href: '/dashboard/results', icon: 'FileText' },
      { title: 'Fees', href: '/dashboard/fees', icon: 'NairaSign' },
      { title: 'Announcements', href: '/announcements', icon: 'MessageSquare' },
      { title: 'Settings', href: '/settings', icon: 'Settings' },
    ],
    parent: [
      ...baseItems,
      { title: 'My Children', href: '/parent/children', icon: 'Users' },
      { title: 'Results', href: '/dashboard/results', icon: 'FileText' },
      { title: 'Fees', href: '/dashboard/fees', icon: 'NairaSign' },
      { title: 'Announcements', href: '/announcements', icon: 'MessageSquare' },
      { title: 'Settings', href: '/settings', icon: 'Settings' },
    ],
  };

  return roleSpecificItems[role] || baseItems;
};

// Icon mapping
const iconMap = {
  Home,
  Users,
  GraduationCap,
  NairaSign,
  FileText,
  Settings,
  BookOpen,
  Calendar,
  BarChart3,
  Upload,
  CreditCard,
  Receipt,
  MessageSquare,
  User,
  Trophy,
  Heart,
  Download,
  Eye,
  ClipboardList,
};

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;

  const navigationItems = getNavigationItems(user.role, isCashier(user));

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="portal flex h-dvh overflow-hidden">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0">
        <SidebarContent
          navigationItems={navigationItems}
          user={user}
          setSidebarOpen={setSidebarOpen}
        />
      </div>

      {/* Mobile Sidebar */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-72 border-0 p-0 text-white">
          <SidebarContent
            navigationItems={navigationItems}
            user={user}
            setSidebarOpen={setSidebarOpen}
          />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0 md:ml-64">
        {/* Header */}
        <header className="flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 lg:px-8">
          <Button variant="ghost" size="icon" className="-ml-2 size-11 md:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="size-6" />
            <span className="sr-only">Open menu</span>
          </Button>

          <p className="flex-1 truncate font-display text-lg font-bold md:invisible">Laazeere Academy</p>

          {/* Header Actions */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="relative size-10 rounded-full"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              <span className="sr-only">Toggle theme</span>
            </Button>

            <Button variant="ghost" size="icon" className="relative size-10 rounded-full">
              <Bell className="h-5 w-5" />
              <span className="absolute top-2 right-2 size-2 rounded-full bg-destructive ring-2 ring-card"></span>
              <span className="sr-only">Notifications</span>
            </Button>

            <Separator orientation="vertical" className="h-6" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative size-10 rounded-full p-0" aria-label="Your account">
                  <Avatar className="size-9">
                    <AvatarImage src={user.avatar} alt={user.firstName} />
                    <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">
                      {user.firstName[0]}{user.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {user.email}
                    </p>
                    <Badge variant="secondary" className="w-fit capitalize">
                      {user.role}
                    </Badge>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  {/* There is no separate profile page; a person's details live in Settings. */}
                  <Link href="/settings">
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
