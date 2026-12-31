import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { Card } from './components/ui';
import { canAccessRoute } from './domain/permissions';
import type { ModuleKey } from './domain/types';
import { AgentsPage } from './pages/AgentsPage';
import { AllocationsPage } from './pages/AllocationsPage';
import { AssistantPage } from './pages/AssistantPage';
import { BillingPage } from './pages/BillingPage';
import { CommunicationsPage } from './pages/CommunicationsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeliveriesPage } from './pages/DeliveriesPage';
import { EditionsPage } from './pages/EditionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SubscribersPage } from './pages/SubscribersPage';
import { useAppStore } from './store/useAppStore';

function RoleGuard({ module, children }: { module: ModuleKey; children: React.ReactNode }) {
  const activeRole = useAppStore((s) => s.activeRole);
  if (!canAccessRoute(activeRole, module)) {
    return (
      <Card className="p-8 text-center max-w-md mx-auto mt-12 space-y-2">
        <ShieldAlert className="h-8 w-8 text-press-600 mx-auto" />
        <h2 className="font-editorial text-lg font-bold">Access Restricted (Demo Role)</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          The current demo role does not have view permission for the <strong>{module}</strong> module. Switch roles from the top header bar to preview this screen.
        </p>
      </Card>
    );
  }
  return <>{children}</>;
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<RoleGuard module="dashboard"><DashboardPage /></RoleGuard>} />
          <Route path="/editions" element={<RoleGuard module="editions"><EditionsPage /></RoleGuard>} />
          <Route path="/subscribers" element={<RoleGuard module="subscribers"><SubscribersPage /></RoleGuard>} />
          <Route path="/agents" element={<RoleGuard module="agents"><AgentsPage /></RoleGuard>} />
          <Route path="/allocations" element={<RoleGuard module="allocations"><AllocationsPage /></RoleGuard>} />
          <Route path="/deliveries" element={<RoleGuard module="deliveries"><DeliveriesPage /></RoleGuard>} />
          <Route path="/billing" element={<RoleGuard module="billing"><BillingPage /></RoleGuard>} />
          <Route path="/reports" element={<RoleGuard module="reports"><ReportsPage /></RoleGuard>} />
          <Route path="/communications" element={<RoleGuard module="communications"><CommunicationsPage /></RoleGuard>} />
          <Route path="/assistant" element={<RoleGuard module="assistant"><AssistantPage /></RoleGuard>} />
          <Route path="/settings" element={<RoleGuard module="settings"><SettingsPage /></RoleGuard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
