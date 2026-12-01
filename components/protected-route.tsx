'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { UserRole } from '@/types';
import { isCashier } from '@/lib/cashier';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  requireAuth?: boolean;
  /** Also let a staff member with the Cashier designation in. */
  allowCashier?: boolean;
}

export default function ProtectedRoute({
  children,
  allowedRoles,
  requireAuth = true,
  allowCashier = false,
}: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const router = useRouter();
  const permitted = !allowedRoles || (!!user && (allowedRoles.includes(user.role) || (allowCashier && isCashier(user))));

  useEffect(() => {
    if (!isLoading) {
      if (requireAuth && !isAuthenticated) {
        // Not authenticated, redirect to login
        router.push('/login');
        return;
      }

      if (isAuthenticated && user && !permitted) {
        // Authenticated but doesn't have required role, redirect to dashboard
        router.push('/dashboard');
        return;
      }

      if (!requireAuth && isAuthenticated) {
        // Route doesn't require auth but user is authenticated, redirect to dashboard
        router.push('/dashboard');
        return;
      }
    }
  }, [isAuthenticated, isLoading, user, permitted, requireAuth, router]);

  // Show loading spinner while checking authentication
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // If not authenticated and route doesn't require auth, show children
  if (!requireAuth && !isAuthenticated) {
    return <>{children}</>;
  }

  // If authenticated and has required role (or no role restriction), show children
  if (isAuthenticated && permitted) {
    return <>{children}</>;
  }

  // Show nothing while redirecting
  return null;
}