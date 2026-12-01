import ProtectedRoute from '@/components/protected-route';
import AppLayout from '@/components/app-layout';
import { CashierDashboard } from '@/components/dashboards/cashier-dashboard';

export default function CashierDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['management', 'admin']} allowCashier>
      <AppLayout>
        <CashierDashboard />
      </AppLayout>
    </ProtectedRoute>
  );
}
