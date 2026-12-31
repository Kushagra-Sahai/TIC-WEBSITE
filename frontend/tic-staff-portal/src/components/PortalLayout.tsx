import React, { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCheck2,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Search,
  Server,
  Settings,
  ShieldCheck,
  UserCircle,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PortalRole } from '../types';
import { getDashboardRouteForRole } from '../lib/calculations';
import { PortalBrandLogo } from './PortalBrandLogo';

interface NavEntry {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: PortalRole[];
  group: string;
}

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

export function PortalLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, notifications, toasts, dismissToast, bookings, customers, vehicles } = usePortal();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const role = user?.role ?? 'employee';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: NavEntry[] = useMemo(() => {
    const dashPath = getDashboardRouteForRole(role);
    const items: NavEntry[] = [
      { label: 'Dashboard', path: dashPath, icon: LayoutDashboard, roles: ALL_ROLES, group: 'Overview' },
      { label: 'Bookings', path: '/staff/bookings', icon: Calendar, roles: ALL_ROLES, group: 'Operations' },
      { label: 'Enquiries', path: '/staff/enquiries', icon: MessageSquare, roles: ALL_ROLES, group: 'Operations' },
      { label: 'Calendar & Trips', path: '/staff/calendar', icon: Activity, roles: ALL_ROLES, group: 'Operations' },
      { label: 'Customers', path: '/staff/customers', icon: Users, roles: MANAGEMENT_ROLES, group: 'Operations' },
      { label: 'Fleet Vehicles', path: '/staff/vehicles', icon: Car, roles: MANAGEMENT_ROLES, group: 'Operations' },
      { label: 'Drivers', path: '/staff/drivers', icon: BadgeCheck, roles: MANAGEMENT_ROLES, group: 'Operations' },
      { label: 'Duty Slip Register', path: '/staff/duty-slips/register', icon: FileText, roles: ALL_ROLES, group: 'Duty Slip Register' },
      { label: 'Duty Slip Records & Exports', path: '/staff/duty-slips/records', icon: BarChart3, roles: ALL_ROLES, group: 'Duty Slip Register' },
      { label: 'Fleet & Drivers', path: '/staff/duty-slips/fleet', icon: Car, roles: ['super-admin', 'admin'], group: 'Duty Slip Register' },
      { label: 'Car Providers', path: '/staff/duty-slips/providers', icon: Car, roles: ['super-admin', 'admin'], group: 'Duty Slip Register' },
      { label: 'Driver Submissions', path: '/staff/duty-slips/submissions', icon: BadgeCheck, roles: ['super-admin', 'admin'], group: 'Duty Slip Register' },
      { label: 'Quotations', path: '/staff/quotations', icon: FileCheck2, roles: MANAGEMENT_ROLES, group: 'Finance' },
      { label: 'Invoices & Billing', path: '/staff/invoices', icon: FileText, roles: ['super-admin', 'admin', 'accounts-manager'], group: 'Finance' },
      { label: 'Payments', path: '/staff/payments', icon: CreditCard, roles: ['super-admin', 'admin', 'accounts-manager'], group: 'Finance' },
      { label: 'Corporate Clients', path: '/staff/corporate', icon: Building2, roles: ['super-admin', 'admin', 'accounts-manager', 'booking-manager'], group: 'Business' },
      { label: 'Tour Packages', path: '/staff/packages', icon: Package, roles: ['super-admin', 'admin', 'booking-manager'], group: 'Business' },
      { label: 'Destinations', path: '/staff/destinations', icon: MapPin, roles: ['super-admin', 'admin', 'booking-manager'], group: 'Business' },
      { label: 'Website Content', path: '/staff/content', icon: Globe, roles: ['super-admin', 'admin'], group: 'Business' },
      { label: 'Reports', path: '/staff/reports', icon: BarChart3, roles: ['super-admin', 'admin', 'accounts-manager'], group: 'Insights' },
      {
        label: 'Duty Slip Users',
        path: '/staff/duty-slips/users',
        icon: UserCog,
        roles: ['super-admin', 'admin'],
        group: 'Governance',
      },
      { label: 'Permissions', path: '/staff/super-admin/permissions', icon: ShieldCheck, roles: ['super-admin'], group: 'Governance' },
      { label: 'System & Backup', path: '/staff/super-admin/system', icon: Server, roles: ['super-admin'], group: 'Governance' },
      { label: 'Notifications', path: '/staff/notifications', icon: Bell, roles: ALL_ROLES, group: 'Account' },
      { label: 'Activity Log', path: '/staff/activity', icon: Activity, roles: MANAGEMENT_ROLES, group: 'Account' },
      { label: 'Profile', path: '/staff/profile', icon: UserCircle, roles: ALL_ROLES, group: 'Account' },
      { label: 'Settings', path: '/staff/settings', icon: Settings, roles: ALL_ROLES, group: 'Account' },
    ];
    return items.filter((item) => item.roles.includes(role));
  }, [role]);

  const groups = useMemo(() => {
    const map = new Map<string, NavEntry[]>();
    navItems.forEach((item) => {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [navItems]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; sub: string; to: string }[] = [];
    bookings.forEach((b) => {
      if (b.reference.toLowerCase().includes(q) || b.customerName.toLowerCase().includes(q) || b.destination.toLowerCase().includes(q)) {
        results.push({ label: b.reference, sub: `${b.customerName} · ${b.destination}`, to: `/staff/bookings/${b.id}` });
      }
    });
    customers.forEach((c) => {
      if (c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)) {
        results.push({ label: c.name, sub: `Customer · ${c.city}`, to: '/staff/customers' });
      }
    });
    vehicles.forEach((v) => {
      if (v.registrationNumber.toLowerCase().includes(q) || v.model.toLowerCase().includes(q)) {
        results.push({ label: v.registrationNumber, sub: v.model, to: `/staff/vehicles/${v.id}` });
      }
    });
    return results.slice(0, 6);
  }, [searchQuery, bookings, customers, vehicles]);

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    return parts.map((p, idx) => ({
      label: p.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      to: '/' + parts.slice(0, idx + 1).join('/'),
    }));
  }, [location.pathname]);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B1D35] text-white">
      <div className="flex h-16 items-center justify-between gap-2 px-4 border-b border-white/10 shrink-0">
        <Link to={getDashboardRouteForRole(role)} className="flex items-center gap-2.5 min-w-0">
          <PortalBrandLogo className="h-9 w-9" variant="badge" />
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-[0.08em] text-white truncate">
                TIC PORTAL
              </p>
              <p className="text-[10px] text-[#C8A65D] truncate">
                {user?.roleLabel ?? 'Staff'}
              </p>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-sm text-white/60 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="flex lg:hidden h-8 w-8 items-center justify-center rounded-sm text-white/70 hover:bg-white/10 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Portal navigation">
        {groups.map(([group, entries]) => (
          <div key={group}>
            {!collapsed && (
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-[0.12em] text-white/40 uppercase">
                {group}
              </p>
            )}
            <ul className="space-y-0.5">
              {entries.map((entry) => {
                const Icon = entry.icon;
                return (
                  <li key={entry.path}>
                    <NavLink
                      to={entry.path}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? entry.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-[#C8A65D] text-[#0B1D35] font-semibold'
                            : 'text-white/75 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{entry.label}</span>}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3 shrink-0 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/staff/login');
          }}
          className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-[13px] font-medium text-white/75 hover:bg-red-500/20 hover:text-red-200 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F5F7] text-[#1E293B]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0B1D35]/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[260px] transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex lg:hidden h-9 w-9 items-center justify-center rounded-sm border border-slate-200 text-[#102C52] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 min-w-0 truncate">
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={bc.to}>
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  <span className={idx === breadcrumbs.length - 1 ? 'font-semibold text-[#102C52] truncate' : 'truncate'}>
                    {bc.label}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <label htmlFor="portal-global-search" className="sr-only">Global search</label>
              <input
                id="portal-global-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search booking, client, vehicle..."
                className="w-60 rounded-sm border border-slate-200 bg-[#F4F5F7] pl-8 pr-3 py-1.5 text-xs text-[#1E293B] focus:bg-white focus:border-[#C8A65D] focus:outline-none"
              />
              {searchResults.length > 0 && (
                <div className="absolute right-0 mt-1.5 w-72 border border-slate-200 bg-white shadow-lg rounded-sm py-1 z-40">
                  {searchResults.map((res) => (
                    <button
                      key={`${res.to}-${res.label}`}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        navigate(res.to);
                      }}
                      className="block w-full px-3.5 py-2 text-left hover:bg-[#F4F5F7] cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#102C52]">{res.label}</p>
                      <p className="text-[11px] text-slate-500">{res.sub}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notification Centre */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-sm border border-slate-200 text-[#102C52] hover:bg-slate-50 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 border border-slate-200 bg-white shadow-xl rounded-sm z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                    <p className="text-xs font-semibold text-[#102C52]">Notifications</p>
                    <Link
                      to="/staff/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-medium text-[#A8873F] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {notifications.slice(0, 4).map((n) => (
                      <Link
                        key={n.id}
                        to={n.link || '/staff/notifications'}
                        onClick={() => setNotifOpen(false)}
                        className={`block px-4 py-3 hover:bg-slate-50 ${!n.read ? 'bg-[#C8A65D]/6' : ''}`}
                      >
                        <p className="text-xs font-semibold text-[#102C52]">{n.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{n.time}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-sm border border-slate-200 px-2.5 py-1.5 hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#102C52] text-[11px] font-bold text-[#C8A65D]">
                  {user?.name?.charAt(0) ?? 'U'}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-[#102C52] leading-tight whitespace-nowrap">
                    {user?.name.split(' ')[0]}
                  </p>
                  <p className="text-[10px] text-slate-500 leading-tight whitespace-nowrap">
                    {user?.employeeId}
                  </p>
                </div>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 border border-slate-200 bg-white shadow-xl rounded-sm py-1 z-40">
                  <div className="border-b border-slate-100 px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-[#102C52] truncate">{user?.name}</p>
                    <p className="text-[11px] text-slate-500">{user?.roleLabel}</p>
                  </div>
                  <Link
                    to="/staff/profile"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    My Profile
                  </Link>
                  <Link
                    to="/staff/settings"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    Settings
                  </Link>
                  <Link
                    to="/"
                    onClick={() => setProfileOpen(false)}
                    className="block px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    Public Website
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      navigate('/staff/login');
                    }}
                    className="block w-full border-t border-slate-100 px-3.5 py-2 text-left text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="border-b border-[#C8A65D]/30 bg-[#C8A65D]/10 px-4 sm:px-6 py-1.5 text-[11px] text-[#102C52] flex items-center justify-between gap-2 print:hidden">
          <span>
            <strong>Live records are not connected yet.</strong> Portal lists and reports will populate when the business API is connected.
          </span>
          <span className="hidden sm:inline text-[#102C52]/70 tabular-nums">
            {user?.roleLabel} · {user?.employeeId}
          </span>
        </div>

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">{children}</main>
      </div>

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-xs pointer-events-none print:hidden">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto border rounded-sm bg-white p-3.5 shadow-lg flex items-start justify-between gap-3 ${
              t.variant === 'error'
                ? 'border-red-300'
                : t.variant === 'success'
                ? 'border-[#C8A65D]'
                : 'border-slate-200'
            }`}
          >
            <div>
              <p className="text-xs font-semibold text-[#102C52]">{t.title}</p>
              {t.description && <p className="text-[11px] text-slate-600 mt-0.5">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
