import React from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { PortalProvider, usePortal } from './context/PortalContext';
import type { PortalRole } from './types';
import { getDashboardRouteForRole } from './lib/calculations';
import { PortalLayout } from './components/PortalLayout';
import { StaffLoginPage } from './pages/StaffLoginPage';
import { SuperAdminDashboardPage } from './pages/SuperAdminDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { EmployeeDashboardPage } from './pages/EmployeeDashboardPage';
import { BookingsPage } from './pages/BookingsPage';
import { CustomersPage } from './pages/CustomersPage';
import { VehiclesPage } from './pages/VehiclesPage';
import { DriversPage } from './pages/DriversPage';
import { EnquiriesPage } from './pages/EnquiriesPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { DestinationsManagePage, PackagesManagePage } from './pages/CatalogManagePages';
import { CorporatePage } from './pages/CorporatePage';
import { PermissionsPage } from './pages/PermissionsPage';
import { CalendarTripsPage } from './pages/CalendarTripsPage';
import { ReportsPage } from './pages/ReportsPage';
import { ContentCmsPage } from './pages/ContentCmsPage';
import { ActivityLogPage, NotificationsPage } from './pages/NotificationsActivityPage';
import { SystemMonitoringPage } from './pages/SystemMonitoringPage';
import { ProfilePage, SettingsPage } from './pages/ProfileSettingsPage';
import { DutySlipEmbedPage } from './pages/DutySlipEmbedPage';

const ALL_ROLES: PortalRole[] = [
  'super-admin',
  'admin',
  'booking-manager',
  'accounts-manager',
  'fleet-manager',
  'employee',
];
const MANAGEMENT_ROLES: PortalRole[] = [
  'super-admin',
  'admin',
  'booking-manager',
  'accounts-manager',
  'fleet-manager',
];

function RequireAuth({
  allowedRoles,
  children,
}: {
  allowedRoles: PortalRole[];
  children: React.ReactNode;
}) {
  const { user, authReady } = usePortal();
  if (!authReady) {
    return <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center text-sm text-slate-600">Checking your TIC staff session…</div>;
  }
  if (!user) {
    return <Navigate to="/staff/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return (
      <PortalLayout>
        <div className="max-w-lg mx-auto mt-12 bg-white border border-slate-200 rounded-sm p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-sm bg-red-50 text-red-700 border border-red-200">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0B1D35]">Access Restricted</h1>
          <p className="text-sm text-slate-600">
            Your current role (<strong className="text-[#102C52]">{user.roleLabel}</strong>) does not have permission to open this module.
          </p>
          <Link
            to={getDashboardRouteForRole(user.role)}
            className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
          >
            Return to My Dashboard
          </Link>
        </div>
      </PortalLayout>
    );
  }
  return <PortalLayout>{children}</PortalLayout>;
}

function LoginGate() {
  const { user, authReady } = usePortal();
  if (!authReady) {
    return <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center text-sm text-slate-600">Checking your TIC staff session…</div>;
  }
  if (user) {
    return <Navigate to={getDashboardRouteForRole(user.role)} replace />;
  }
  return <StaffLoginPage />;
}

function PortalIndexRedirect() {
  const { user, authReady } = usePortal();
  if (!authReady) {
    return <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center text-sm text-slate-600">Checking your TIC staff session…</div>;
  }
  if (!user) return <Navigate to="/staff/login" replace />;
  return <Navigate to={getDashboardRouteForRole(user.role)} replace />;
}

export function StaffPortalApp() {
  return (
    <PortalProvider>
      <div className="tic-portal font-sans">
      <Routes>
        <Route index element={<PortalIndexRedirect />} />
        <Route path="login" element={<LoginGate />} />

        {/* Role Dashboards */}
        <Route
          path="super-admin/dashboard"
          element={
            <RequireAuth allowedRoles={['super-admin']}>
              <SuperAdminDashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="admin/dashboard"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin', 'booking-manager', 'accounts-manager', 'fleet-manager']}>
              <AdminDashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="employee/dashboard"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <EmployeeDashboardPage />
            </RequireAuth>
          }
        />

        {/* Legacy account-management URLs open the shared Duty Slip user directory. */}
        <Route
          path="admin/employees"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin']}>
              <DutySlipEmbedPage section="users" />
            </RequireAuth>
          }
        />
        <Route
          path="super-admin/employees"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin']}>
              <DutySlipEmbedPage section="users" />
            </RequireAuth>
          }
        />
        <Route
          path="employees"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin']}>
              <DutySlipEmbedPage section="users" />
            </RequireAuth>
          }
        />

        {/* Core Operations */}
        <Route
          path="bookings"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <BookingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="bookings/:id"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <BookingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="enquiries"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <EnquiriesPage />
            </RequireAuth>
          }
        />
        <Route
          path="calendar"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <CalendarTripsPage />
            </RequireAuth>
          }
        />
        <Route
          path="trips"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <CalendarTripsPage />
            </RequireAuth>
          }
        />
        <Route
          path="customers"
          element={
            <RequireAuth allowedRoles={MANAGEMENT_ROLES}>
              <CustomersPage />
            </RequireAuth>
          }
        />
        <Route
          path="vehicles"
          element={
            <RequireAuth allowedRoles={MANAGEMENT_ROLES}>
              <VehiclesPage />
            </RequireAuth>
          }
        />
        <Route
          path="vehicles/:id"
          element={
            <RequireAuth allowedRoles={MANAGEMENT_ROLES}>
              <VehiclesPage />
            </RequireAuth>
          }
        />
        <Route
          path="drivers"
          element={
            <RequireAuth allowedRoles={MANAGEMENT_ROLES}>
              <DriversPage />
            </RequireAuth>
          }
        />

        {/* Duty Slip tools reuse the authenticated Flask session through the same-origin proxy. */}
        <Route
          path="duty-slips/register"
          element={<RequireAuth allowedRoles={ALL_ROLES}><DutySlipEmbedPage section="register" /></RequireAuth>}
        />
        <Route
          path="duty-slips/records"
          element={<RequireAuth allowedRoles={ALL_ROLES}><DutySlipEmbedPage section="records" /></RequireAuth>}
        />
        <Route
          path="duty-slips/fleet"
          element={<RequireAuth allowedRoles={['super-admin', 'admin']}><DutySlipEmbedPage section="fleet" /></RequireAuth>}
        />
        <Route
          path="duty-slips/providers"
          element={<RequireAuth allowedRoles={['super-admin', 'admin']}><DutySlipEmbedPage section="providers" /></RequireAuth>}
        />
        <Route
          path="duty-slips/submissions"
          element={<RequireAuth allowedRoles={['super-admin', 'admin']}><DutySlipEmbedPage section="submissions" /></RequireAuth>}
        />
        <Route
          path="duty-slips/users"
          element={<RequireAuth allowedRoles={['super-admin', 'admin']}><DutySlipEmbedPage section="users" /></RequireAuth>}
        />

        {/* Finance */}
        <Route
          path="quotations"
          element={
            <RequireAuth allowedRoles={MANAGEMENT_ROLES}>
              <QuotationsPage />
            </RequireAuth>
          }
        />
        <Route
          path="invoices"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin', 'accounts-manager']}>
              <InvoicesPage />
            </RequireAuth>
          }
        />
        <Route
          path="payments"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin', 'accounts-manager']}>
              <PaymentsPage />
            </RequireAuth>
          }
        />

        {/* Business & CMS */}
        <Route
          path="corporate"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin', 'accounts-manager', 'booking-manager']}>
              <CorporatePage />
            </RequireAuth>
          }
        />
        <Route
          path="packages"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin', 'booking-manager']}>
              <PackagesManagePage />
            </RequireAuth>
          }
        />
        <Route
          path="destinations"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin', 'booking-manager']}>
              <DestinationsManagePage />
            </RequireAuth>
          }
        />
        <Route
          path="content"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin']}>
              <ContentCmsPage />
            </RequireAuth>
          }
        />

        {/* Insights & Governance */}
        <Route
          path="reports"
          element={
            <RequireAuth allowedRoles={['super-admin', 'admin', 'accounts-manager']}>
              <ReportsPage />
            </RequireAuth>
          }
        />
        <Route
          path="super-admin/permissions"
          element={
            <RequireAuth allowedRoles={['super-admin']}>
              <PermissionsPage />
            </RequireAuth>
          }
        />
        <Route
          path="super-admin/system"
          element={
            <RequireAuth allowedRoles={['super-admin']}>
              <SystemMonitoringPage />
            </RequireAuth>
          }
        />

        {/* Account */}
        <Route
          path="notifications"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <NotificationsPage />
            </RequireAuth>
          }
        />
        <Route
          path="activity"
          element={
            <RequireAuth allowedRoles={MANAGEMENT_ROLES}>
              <ActivityLogPage />
            </RequireAuth>
          }
        />
        <Route
          path="profile"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="settings"
          element={
            <RequireAuth allowedRoles={ALL_ROLES}>
              <SettingsPage />
            </RequireAuth>
          }
        />

        <Route path="*" element={<PortalIndexRedirect />} />
      </Routes>
      </div>
    </PortalProvider>
  );
}
export default StaffPortalApp;
