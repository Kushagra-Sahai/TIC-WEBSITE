import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CalendarCheck2,
  Car,
  Check,
  CreditCard,
  FileCheck2,
  FileText,
  Globe,
  MessageSquare,
  Package,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { detectTripConflicts, formatINR } from '../lib/calculations';
import { StatusText } from '../components/StatusText';

export function AdminDashboardPage() {
  const {
    user,
    bookings,
    enquiries,
    vehicles,
    drivers,
    quotations,
    invoices,
    staffUsers,
    activityLog,
    setQuotations,
    logActivity,
    notify,
  } = usePortal();

  const conflicts = detectTripConflicts(bookings);
  const newRequests = bookings.filter((b) => b.status === 'New');
  const pendingConfirmations = bookings.filter((b) =>
    ['Pending', 'Contacted', 'Quotation Sent'].includes(b.status)
  );
  const followUpEnquiries = enquiries.filter((e) =>
    ['New', 'Assigned', 'Follow-Up'].includes(e.status)
  );
  const todayTrips = bookings.filter((b) => b.travelDate === '2026-12-26');
  const availableVehicles = vehicles.filter((v) => v.availability === 'Available');
  const availableDrivers = drivers.filter((d) => d.availability === 'Available');
  const awaitingQuotes = quotations.filter(
    (q) => q.status === 'Pending Approval' || q.status === 'Draft'
  );
  const unpaidInvoices = invoices.filter((i) => i.remainingBalance > 0);
  const activeEmployees = staffUsers.filter((s) => s.active);

  const approveQuote = (id: string, quoteNo: string) => {
    setQuotations((prev) =>
      prev.map((q) => (q.id === id ? { ...q, status: 'Sent' } : q))
    );
    logActivity('Approved & Sent Quotation', 'Quotations', quoteNo);
    notify('Quotation approved', `${quoteNo} marked as Sent.`);
  };

  const employeesRoute =
    user?.role === 'super-admin' ? '/staff/super-admin/employees' : '/staff/admin/employees';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A65D]">
            Admin Control Desk
          </p>
          <h1 className="text-2xl font-bold text-[#0B1D35] tracking-tight mt-0.5">
            Admin Operations Hub
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Signed in as <span className="font-semibold text-[#102C52]">{user?.name}</span> ({user?.roleLabel}). Manage staff accounts, bookings, fleet, quotations, billing, and website updates.
          </p>
        </div>
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <Link
            to={employeesRoute}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm bg-[#C8A65D] text-[#0B1D35] hover:bg-[#b8954d] whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" /> Add Employee
          </Link>
          <Link
            to="/staff/bookings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" /> Manage Bookings
          </Link>
          <Link
            to="/staff/invoices"
            className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-slate-300 bg-white text-[#102C52] hover:bg-slate-50 whitespace-nowrap"
          >
            Create Invoice
          </Link>
        </div>
      </div>

      {/* Admin Quick Management Options Grid */}
      <section className="bg-white border border-slate-200 rounded-sm p-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-slate-500 mb-3">
          Quick Admin Actions
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {[
            { label: 'Add / Manage Staff', sub: `${activeEmployees.length} active`, to: employeesRoute, icon: UserPlus },
            { label: 'Bookings & Dispatch', sub: `${bookings.length} records`, to: '/staff/bookings', icon: CalendarCheck2 },
            { label: 'Enquiries & Leads', sub: `${followUpEnquiries.length} follow-up`, to: '/staff/enquiries', icon: MessageSquare },
            { label: 'Fleet Vehicles', sub: `${availableVehicles.length} free`, to: '/staff/vehicles', icon: Car },
            { label: 'Drivers Roster', sub: `${availableDrivers.length} available`, to: '/staff/drivers', icon: Users },
            { label: 'Quotations', sub: `${awaitingQuotes.length} awaiting`, to: '/staff/quotations', icon: FileCheck2 },
            { label: 'Invoices & Billing', sub: `${unpaidInvoices.length} unpaid`, to: '/staff/invoices', icon: FileText },
            { label: 'Record Payments', sub: 'Offline / UPI', to: '/staff/payments', icon: CreditCard },
            { label: 'Corporate & CMS', sub: 'Clients & content', to: '/staff/content', icon: Globe },
            { label: 'Reports & Export', sub: 'CSV & print', to: '/staff/reports', icon: BarChart3 },
          ].map((opt) => (
            <Link
              key={opt.label}
              to={opt.to}
              className="flex items-start gap-2.5 p-3 rounded-sm border border-slate-200 bg-[#F4F5F7]/50 hover:border-[#C8A65D] hover:bg-amber-50/30 transition-colors"
            >
              <opt.icon className="h-4 w-4 text-[#102C52] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0B1D35] truncate">{opt.label}</p>
                <p className="text-[11px] text-slate-500">{opt.sub}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {conflicts.size > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50 border border-amber-300 rounded-sm px-4 py-3 text-xs text-amber-900">
          <span>
            <strong>Dispatch alert:</strong> {conflicts.size} bookings share a vehicle or driver on the same travel date.
          </span>
          <Link to="/staff/calendar" className="font-semibold underline whitespace-nowrap">
            Review Conflict Schedule
          </Link>
        </div>
      )}

      {/* 8 Operational KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'New Booking Requests', value: newRequests.length, to: '/staff/bookings', icon: CalendarCheck2 },
          { label: 'Pending Confirmations', value: pendingConfirmations.length, to: '/staff/bookings', icon: CalendarCheck2 },
          { label: 'Enquiries to Follow Up', value: followUpEnquiries.length, to: '/staff/enquiries', icon: MessageSquare },
          { label: "Today's Scheduled Trips", value: todayTrips.length, to: '/staff/calendar', icon: CalendarCheck2 },
          { label: 'Available Vehicles', value: availableVehicles.length, to: '/staff/vehicles', icon: Car },
          { label: 'Available Drivers', value: availableDrivers.length, to: '/staff/drivers', icon: Users },
          { label: 'Quotations Awaiting Approval', value: awaitingQuotes.length, to: '/staff/quotations', icon: FileCheck2 },
          { label: 'Unpaid / Partial Invoices', value: unpaidInvoices.length, to: '/staff/invoices', icon: FileText },
        ].map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="bg-white border border-slate-200 rounded-sm p-4 hover:border-[#C8A65D] transition-colors flex flex-col justify-between"
          >
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                {card.label}
              </span>
              <card.icon className="h-4 w-4 text-[#102C52]" />
            </div>
            <p className="mt-2.5 text-2xl font-bold text-[#0B1D35] tabular-nums">{card.value}</p>
          </Link>
        ))}
      </div>

      {/* Dispatch Table & Quotations/Team Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-[#0B1D35]">Today & Upcoming Dispatch</h2>
            <Link to="/staff/bookings" className="text-xs font-semibold text-[#102C52] inline-flex items-center gap-1 hover:text-[#C8A65D]">
              All Bookings <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Ref</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Customer & Route</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Vehicle / Driver</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.slice(0, 6).map((bk) => (
                  <tr key={bk.id} className={conflicts.has(bk.id) ? 'bg-amber-50/50' : 'hover:bg-slate-50/70'}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                      <Link to={`/staff/bookings/${bk.id}`} className="hover:underline">{bk.reference}</Link>
                      <div className="text-[11px] text-slate-500 font-sans font-normal tabular-nums">{bk.travelDate}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{bk.customerName}</div>
                      <div className="text-xs text-slate-500 truncate max-w-[210px]">{bk.destination}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>{bk.vehicleName ?? 'Unassigned'}</div>
                      <div className="text-slate-500">{bk.driverName ?? 'Pending driver'}</div>
                    </td>
                    <td className="px-4 py-3"><StatusText status={bk.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          {/* Team Roster Snapshot */}
          <div className="bg-white border border-slate-200 rounded-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#0B1D35]">Staff Team ({activeEmployees.length})</h2>
              <Link to={employeesRoute} className="text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]">
                + Add Employee
              </Link>
            </div>
            <ul className="space-y-2 text-xs">
              {staffUsers.slice(0, 4).map((st) => (
                <li key={st.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                  <div>
                    <p className="font-semibold text-slate-800">{st.name}</p>
                    <p className="text-slate-500">{st.roleLabel} · {st.employeeId}</p>
                  </div>
                  <StatusText status={st.active ? 'Active' : 'Inactive'} />
                </li>
              ))}
            </ul>
          </div>

          {/* Quotations Awaiting Approval */}
          <div className="bg-white border border-slate-200 rounded-sm p-5">
            <h2 className="text-sm font-bold text-[#0B1D35] mb-3">Quotations Awaiting Approval</h2>
            {awaitingQuotes.length === 0 ? (
              <p className="text-xs text-slate-500">All quotations have been processed.</p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {awaitingQuotes.map((q) => (
                  <li key={q.id} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                    <div>
                      <div className="font-semibold text-slate-800">{q.quotationNumber}</div>
                      <div className="text-slate-500">{q.customerName} · {formatINR(q.totalAmount)}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => approveQuote(q.id, q.quotationNumber)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-sm bg-emerald-700 text-white hover:bg-emerald-800 shrink-0"
                    >
                      <Check className="h-3 w-3" /> Approve
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Enquiries Follow-Up</h3>
            <Link to="/staff/enquiries" className="text-xs text-[#102C52] font-medium hover:underline">Manage</Link>
          </div>
          <ul className="space-y-2 text-xs">
            {followUpEnquiries.slice(0, 3).map((e) => (
              <li key={e.id} className="border-b border-slate-100 pb-2 last:border-b-0">
                <div className="font-semibold text-slate-800">{e.customerName}</div>
                <div className="text-slate-500 truncate">{e.destination} · {e.followUpDate}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Driver Availability</h3>
            <Link to="/staff/drivers" className="text-xs text-[#102C52] font-medium hover:underline">Roster</Link>
          </div>
          <ul className="space-y-2 text-xs">
            {drivers.slice(0, 3).map((d) => (
              <li key={d.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0">
                <span className="font-medium text-slate-800">{d.name}</span>
                <StatusText status={d.availability} />
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Unpaid Invoices</h3>
            <Link to="/staff/payments" className="text-xs text-[#102C52] font-medium hover:underline">Record</Link>
          </div>
          <ul className="space-y-2 text-xs">
            {unpaidInvoices.slice(0, 3).map((inv) => (
              <li key={inv.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0">
                <div>
                  <div className="font-semibold text-slate-800">{inv.billNumber}</div>
                  <div className="text-slate-500">{inv.customerName}</div>
                </div>
                <span className="font-semibold text-amber-800 tabular-nums">{formatINR(inv.remainingBalance)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Catalog & Corporate</h3>
          </div>
          <div className="space-y-2 text-xs">
            <Link to="/staff/packages" className="flex items-center justify-between p-2 rounded-sm border border-slate-100 hover:bg-slate-50">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700"><Package className="h-3.5 w-3.5 text-[#102C52]" /> Tour Packages</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </Link>
            <Link to="/staff/corporate" className="flex items-center justify-between p-2 rounded-sm border border-slate-100 hover:bg-slate-50">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700"><Building2 className="h-3.5 w-3.5 text-[#102C52]" /> Corporate Clients</span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </Link>
            <Link to="/staff/activity" className="flex items-center justify-between p-2 rounded-sm border border-slate-100 hover:bg-slate-50">
              <span className="font-medium text-slate-700 truncate">Recent: {activityLog[0]?.action ?? 'No logs'}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
