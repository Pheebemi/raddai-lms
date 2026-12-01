import { User } from '@/types';

/** A staff member whose designation is Cashier: they get the fee desk instead of the teacher dashboard. */
export const isCashier = (user: User | null | undefined): boolean =>
  !!user && user.role === 'staff' && user.profile?.designation === 'cashier';
