import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, CheckCircle2, Server } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  ANALYTICS_DESTINATIONS,
  ANALYTICS_EMPLOYEE_ACTIVITY,
  ANALYTICS_MONTHLY_REVENUE,
  ANALYTICS_SERVICE_DIST,
  ANALYTICS_VEHICLE_UTILIZATION,
} from '../data/mockData';
import { formatINR } from '../lib/calculations';
import { StatusText } from '../components/StatusText';

const PIE_COLORS = ['#102C52', '#C8A65D', '#2E5B88', '#64748B', '#94A3B8'];

export function SuperAdminDashboardPage() {
  const {
    bookings,
    customers,
    vehicles,
    staffUsers,
    enquiries,
    invoices,
    activityLog,
    systemHealth,
  } = usePortal();

  const [dateRange, setDateRange] = useState<'6m' | '3m' | '1m'>('6m');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(bookings.map((b) => b.serviceCategory)));
    return ['All', ...unique];
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (categoryFilter === 'All') return bookings;
    return bookings.filter((b) => b.serviceCategory === categoryFilter);
  }, [bookings, categoryFilter]);

  const revenueSeries = useMemo(() => {
    if (dateRange === '3m') return ANALYTICS_MONTHLY_REVENUE.slice(-3);
    if (dateRange === '1m') return ANALYTICS_MONTHLY_REVENUE.slice(-2);
    return ANALYTICS_MONTHLY_REVENUE;
  }, [dateRange]);

  const totalRevenue = useMemo(
    () => invoices.reduce((sum, inv) => sum + inv.totalAmount, 0),
    [invoices]
  );
  const outstandingTotal = useMemo(
    () => invoices.reduce((sum, inv) => sum + inv.remainingBalance, 0),
    [invoices]
  );

  const kpis = [
    { label: 'Total Revenue', value: formatINR(totalRevenue), note: 'Recorded invoices' },
    { label: 'Total Bookings', value: String(filteredBookings.length), note: 'Across selected filter' },
    {
      label: 'Pending Bookings',
      value: String(filteredBookings.filter((b) => ['New', 'Pending', 'Contacted'].includes(b.status)).length),
      note: 'Needs desk action',
    },
    {
      label: 'Confirmed Bookings',
      value: String(filteredBookings.filter((b) => b.status === 'Confirmed').length),
      note: 'Ready for dispatch',
    },
    {
      label: 'Completed Trips',
      value: String(filteredBookings.filter((b) => b.status === 'Completed').length),
      note: 'Recorded bookings',
    },
    { label: 'Total Customers', value: String(customers.length), note: 'Active profiles' },
    {
      label: 'Active Vehicles',
      value: String(vehicles.filter((v) => v.availability !== 'Inactive').length),
      note: `${vehicles.filter((v) => v.availability === 'Available').length} available now`,
    },
    {
      label: 'Total Employees',
      value: String(staffUsers.filter((s) => s.active).length),
      note: `${staffUsers.length} total accounts`,
    },
    {
      label: 'Pending Enquiries',
      value: String(enquiries.filter((e) => !['Converted', 'Closed'].includes(e.status)).length),
      note: 'Follow-up queue',
    },
    { label: 'Outstanding Payments', value: formatINR(outstandingTotal), note: `${invoices.filter((i) => i.remainingBalance > 0).length} open invoices` },
  ];

  const upcomingTrips = filteredBookings.filter((b) =>
    ['Confirmed', 'In Progress', 'Pending'].includes(b.status)
  );
  const paymentAlerts = invoices.filter((i) => i.remainingBalance > 0);

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35] tracking-tight">
            Executive Overview
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Consolidated revenue, dispatch operations, fleet utilization, and staff governance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by date range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as '6m' | '3m' | '1m')}
            className="h-9 rounded-sm border border-slate-300 bg-white px-3 text-xs font-medium text-[#1E293B] focus:border-[#102C52] focus:outline-none"
          >
            <option value="6m">Last 6 Months</option>
            <option value="3m">Last 3 Months</option>
            <option value="1m">Recent Period</option>
          </select>

          <select
            aria-label="Filter by booking category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-sm border border-slate-300 bg-white px-3 text-xs font-medium text-[#1E293B] focus:border-[#102C52] focus:outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 10 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpis.map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-sm p-4 flex flex-col justify-between"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
              {item.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-[#0B1D35] tabular-nums">{item.value}</p>
            <p className="mt-1 text-[11px] text-slate-500">{item.note}</p>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#0B1D35]">Monthly Revenue (INR)</h2>
            <span className="text-[11px] text-slate-500">Live records appear here when connected</span>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="ticRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#102C52" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#102C52" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(val) => [formatINR(Number(val)), 'Revenue']} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#102C52"
                  strokeWidth={2}
                  fill="url(#ticRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#0B1D35]">Service Category Share</h2>
            <span className="text-[11px] text-slate-500">% Trips</span>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ANALYTICS_SERVICE_DIST}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {ANALYTICS_SERVICE_DIST.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => [`${val}%`, 'Share']} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-4">Booking Trends</h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="bookings"
                  stroke="#C8A65D"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#102C52' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-4">Popular Destinations</h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ANALYTICS_DESTINATIONS}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="trips" fill="#102C52" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-4">Vehicle Utilization (%)</h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ANALYTICS_VEHICLE_UTILIZATION} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis type="category" dataKey="vehicle" width={96} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip formatter={(val) => [`${val}%`, 'Utilization']} />
                <Bar dataKey="percent" fill="#2E5B88" radius={[0, 2, 2, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-4">Employee Activity</h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ANALYTICS_EMPLOYEE_ACTIVITY}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="employee" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="bookings" name="Bookings" fill="#102C52" radius={[2, 2, 0, 0]} />
                <Bar dataKey="enquiries" name="Enquiries" fill="#C8A65D" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Operational Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Bookings */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-[#0B1D35]">Recent Bookings</h2>
            <Link
              to="/staff/bookings"
              className="text-xs font-semibold text-[#102C52] hover:text-[#C8A65D] inline-flex items-center gap-1"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Ref</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Customer</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Date</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Fare</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.slice(0, 5).map((bk) => (
                  <tr key={bk.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-[#102C52] font-semibold">
                      <Link to={`/staff/bookings/${bk.id}`} className="hover:underline">
                        {bk.reference}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{bk.customerName}</div>
                      <div className="text-xs text-slate-500 truncate max-w-[180px]">{bk.destination}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">{bk.travelDate}</td>
                    <td className="px-4 py-3"><StatusText status={bk.status} /></td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
                      {formatINR(bk.quotedFare)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* System Status & Payment Alerts */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#0B1D35] flex items-center gap-2">
                <Server className="h-4 w-4 text-[#102C52]" /> System Status
              </h2>
              <Link to="/staff/super-admin/system" className="text-xs text-[#102C52] font-medium hover:underline">
                Monitor
              </Link>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">API Service</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {systemHealth.apiStatus}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Database</span>
                <span className="font-medium text-slate-800">{systemHealth.mongodbStatus}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Storage Used</span>
                <span className="font-semibold tabular-nums text-slate-800">
                  {systemHealth.storageUsedGb} / {systemHealth.storageTotalGb} GB
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Last Backup</span>
                <span className="text-slate-700">{systemHealth.lastBackupTime}</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-sm p-5">
            <h2 className="text-sm font-bold text-[#0B1D35] flex items-center gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Payment Alerts
            </h2>
            <ul className="space-y-2.5 text-xs">
              {paymentAlerts.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <div>
                    <div className="font-semibold text-slate-800">{inv.billNumber}</div>
                    <div className="text-slate-500">{inv.customerName}</div>
                  </div>
                  <div className="text-right font-semibold text-amber-800 tabular-nums">
                    {formatINR(inv.remainingBalance)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Row: Enquiries, Upcoming Trips, Recent Invoices, Activity */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Recent Enquiries</h3>
            <Link to="/staff/enquiries" className="text-xs text-[#102C52] font-medium hover:underline">All</Link>
          </div>
          <ul className="space-y-2.5 text-xs">
            {enquiries.slice(0, 3).map((e) => (
              <li key={e.id} className="border-b border-slate-100 pb-2 last:border-b-0">
                <div className="font-semibold text-slate-800">{e.customerName}</div>
                <div className="text-slate-500 truncate">{e.destination}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Upcoming Trips</h3>
            <Link to="/staff/calendar" className="text-xs text-[#102C52] font-medium hover:underline">Calendar</Link>
          </div>
          <ul className="space-y-2.5 text-xs">
            {upcomingTrips.slice(0, 3).map((t) => (
              <li key={t.id} className="border-b border-slate-100 pb-2 last:border-b-0">
                <div className="font-semibold text-slate-800">{t.travelDate} · {t.pickupTime}</div>
                <div className="text-slate-500 truncate">{t.customerName} — {t.destination}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Recent Invoices</h3>
            <Link to="/staff/invoices" className="text-xs text-[#102C52] font-medium hover:underline">Billing</Link>
          </div>
          <ul className="space-y-2.5 text-xs">
            {invoices.slice(0, 3).map((inv) => (
              <li key={inv.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0">
                <div>
                  <div className="font-semibold text-slate-800">{inv.billNumber}</div>
                  <div className="text-slate-500">{inv.customerName}</div>
                </div>
                <span className="font-semibold tabular-nums">{formatINR(inv.totalAmount)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Employee Activity</h3>
            <Link to="/staff/activity" className="text-xs text-[#102C52] font-medium hover:underline">Log</Link>
          </div>
          <ul className="space-y-2.5 text-xs">
            {activityLog.slice(0, 3).map((a) => (
              <li key={a.id} className="border-b border-slate-100 pb-2 last:border-b-0">
                <div className="font-semibold text-slate-800">{a.actor}</div>
                <div className="text-slate-500 truncate">{a.action} · {a.module}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
