import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Plus, Search } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { BookingStatus, PortalBooking } from '../types';
import {
  canPerform,
  detectTripConflicts,
  formatINR,
  maskPhoneNumber,
} from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';

const BOOKING_STATUSES: BookingStatus[] = [
  'New',
  'Pending',
  'Contacted',
  'Quotation Sent',
  'Confirmed',
  'In Progress',
  'Completed',
  'Cancelled',
];

export function BookingsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    user,
    permissions,
    bookings,
    setBookings,
    customers,
    vehicles,
    drivers,
    staffUsers,
    logActivity,
    notify,
  } = usePortal();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [createOpen, setCreateOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCategory, setNewCategory] = useState('Outstation Travel');
  const [newPickup, setNewPickup] = useState('Varanasi Airport (VNS)');
  const [newDestination, setNewDestination] = useState('');
  const [newDate, setNewDate] = useState('2026-12-30');
  const [newTime, setNewTime] = useState('08:00 AM');
  const [newPassengers, setNewPassengers] = useState(4);
  const [newFare, setNewFare] = useState(5000);
  const [newNotes, setNewNotes] = useState('');

  const canCreate = user ? canPerform(permissions, user.role, 'create') : false;
  const canAssign = user ? canPerform(permissions, user.role, 'assign') : false;
  const canViewFullPhone = user
    ? ['super-admin', 'admin', 'booking-manager'].includes(user.role)
    : false;

  const conflicts = useMemo(() => detectTripConflicts(bookings), [bookings]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(bookings.map((b) => b.serviceCategory)))],
    [bookings]
  );

  // If viewing detail page /staff/bookings/:id
  if (id) {
    const booking = bookings.find((b) => b.id === id);
    if (!booking) {
      return (
        <div className="bg-white border border-slate-200 rounded-sm p-8 text-center">
          <p className="text-sm text-slate-600">Booking record not found.</p>
          <button
            type="button"
            onClick={() => navigate('/staff/bookings')}
            className="mt-4 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white"
          >
            Back to Bookings
          </button>
        </div>
      );
    }

    const updateBooking = (updates: Partial<PortalBooking>, actionLabel: string) => {
      const now = new Date();
      const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
      setBookings((prev) =>
        prev.map((b) =>
          b.id === booking.id
            ? {
                ...b,
                ...updates,
                history: [
                  { timestamp: stamp, actor: user?.name ?? 'Staff', action: actionLabel },
                  ...b.history,
                ],
              }
            : b
        )
      );
      logActivity(actionLabel, 'Bookings', `${booking.reference}: ${actionLabel}`);
      notify('Booking updated', `${booking.reference} — ${actionLabel}`);
    };

    const isConflict = conflicts.has(booking.id);

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => navigate('/staff/bookings')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Bookings List
        </button>

        <div className="bg-white border border-slate-200 rounded-sm p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500">{booking.reference}</p>
            <h1 className="text-2xl font-bold text-[#0B1D35] mt-0.5">{booking.customerName}</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {booking.pickup} → {booking.destination}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusText status={booking.status} />
            <span className="text-lg font-bold text-[#0B1D35] tabular-nums">
              {formatINR(booking.quotedFare)}
            </span>
          </div>
        </div>

        {isConflict && (
          <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-300 rounded-sm px-4 py-3 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Scheduling conflict detected: the assigned vehicle or driver is also booked on{' '}
              <strong className="tabular-nums">{booking.travelDate}</strong>. Please reassign a backup vehicle or driver.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-sm p-5 space-y-5">
            <h2 className="text-sm font-bold text-[#0B1D35] border-b border-slate-200 pb-3">
              Journey & Customer Summary
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Contact</span>
                <p className="font-semibold text-slate-800 mt-0.5 tabular-nums">
                  {maskPhoneNumber(booking.customerPhone, canViewFullPhone)}
                </p>
              </div>
              <div>
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Service</span>
                <p className="font-semibold text-slate-800 mt-0.5">{booking.serviceCategory}</p>
              </div>
              <div>
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Travel Date</span>
                <p className="font-semibold text-slate-800 mt-0.5 tabular-nums">
                  {booking.travelDate} · {booking.pickupTime}
                </p>
              </div>
              <div>
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Passengers</span>
                <p className="font-semibold text-slate-800 mt-0.5 tabular-nums">{booking.passengers}</p>
              </div>
              <div>
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Coordinator</span>
                <p className="font-semibold text-slate-800 mt-0.5">{booking.assignedEmployeeName}</p>
              </div>
              <div>
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">Quoted Fare</span>
                <p className="font-semibold text-slate-800 mt-0.5 tabular-nums">{formatINR(booking.quotedFare)}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200">
              <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                Internal Desk Notes
              </label>
              <textarea
                rows={3}
                defaultValue={booking.notes}
                onBlur={(e) => {
                  if (e.target.value !== booking.notes) {
                    updateBooking({ notes: e.target.value }, 'Updated internal notes');
                  }
                }}
                className="w-full rounded-sm border border-slate-300 px-3 py-2 text-xs text-slate-800 focus:border-[#102C52] focus:outline-none"
              />
            </div>

            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Booking History Log
              </h3>
              <ul className="space-y-2 text-xs">
                {booking.history.length === 0 ? (
                  <li className="text-slate-400">No history entries recorded yet.</li>
                ) : (
                  booking.history.map((h, i) => (
                    <li key={i} className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                      <span>
                        <strong className="text-slate-800">{h.actor}</strong> — {h.action}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">{h.timestamp}</span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-sm p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#0B1D35] border-b border-slate-200 pb-3">
              Dispatch & Status Controls
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Booking Status
              </label>
              <select
                value={booking.status}
                onChange={(e) =>
                  updateBooking(
                    { status: e.target.value as BookingStatus },
                    `Changed status to ${e.target.value}`
                  )
                }
                className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5 text-xs focus:border-[#102C52] focus:outline-none"
              >
                {BOOKING_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assign Vehicle
              </label>
              <select
                disabled={!canAssign}
                value={booking.vehicleId ?? ''}
                onChange={(e) => {
                  const v = vehicles.find((item) => item.id === e.target.value);
                  updateBooking(
                    {
                      vehicleId: v?.id,
                      vehicleName: v ? `${v.registrationNumber} · ${v.model.replace(' (Demo)', '')}` : undefined,
                    },
                    v ? `Assigned vehicle ${v.registrationNumber}` : 'Cleared vehicle assignment'
                  );
                }}
                className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100 focus:border-[#102C52] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} · {v.category} ({v.availability})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assign Driver
              </label>
              <select
                disabled={!canAssign}
                value={booking.driverId ?? ''}
                onChange={(e) => {
                  const d = drivers.find((item) => item.id === e.target.value);
                  updateBooking(
                    { driverId: d?.id, driverName: d?.name },
                    d ? `Assigned driver ${d.name}` : 'Cleared driver assignment'
                  );
                }}
                className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5 text-xs disabled:bg-slate-100 focus:border-[#102C52] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.availability})
                  </option>
                ))}
              </select>
            </div>

            {!canAssign && (
              <p className="text-[11px] text-slate-500">
                Vehicle & driver assignment requires Admin, Fleet Manager, or Booking Manager privileges.
              </p>
            )}

            <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
              <Link
                to="/staff/invoices"
                className="w-full text-center px-3 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
              >
                Proceed to Billing / Invoice
              </Link>
              <Link
                to="/staff/quotations"
                className="w-full text-center px-3 py-2 text-xs font-semibold rounded-sm border border-slate-300 text-[#102C52] hover:bg-slate-50"
              >
                View Quotations
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // List view
  const scopedBookings =
    user?.role === 'employee'
      ? bookings.filter((b) => b.assignedEmployeeId === user.id)
      : bookings;

  const filtered = scopedBookings.filter((b) => {
    const matchesSearch =
      !search.trim() ||
      b.reference.toLowerCase().includes(search.toLowerCase()) ||
      b.customerName.toLowerCase().includes(search.toLowerCase()) ||
      b.destination.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'All' || b.status === statusFilter;
    const matchesCategory = categoryFilter === 'All' || b.serviceCategory === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim() || !newDestination.trim()) return;
    const now = new Date();
    const ref = `TIC-BK-${String(now.getTime()).slice(-6)}`;
    const matchedCust = customers.find(
      (c) => c.name.toLowerCase() === newCustomerName.trim().toLowerCase()
    );
    const created: PortalBooking = {
      id: `bk-${Date.now()}`,
      reference: ref,
      customerId: matchedCust?.id ?? `cust-${Date.now()}`,
      customerName: newCustomerName.trim(),
      customerPhone: newCustomerPhone.trim() || '9800000000',
      serviceCategory: newCategory,
      pickup: newPickup,
      destination: newDestination.trim(),
      travelDate: newDate,
      pickupTime: newTime,
      passengers: Math.max(1, Number(newPassengers) || 1),
      assignedEmployeeId: user?.id ?? staffUsers[0].id,
      assignedEmployeeName: user?.name ?? staffUsers[0].name,
      quotedFare: Math.max(0, Number(newFare) || 0),
      status: 'New',
      notes: newNotes.trim(),
      history: [
        {
          timestamp: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
          actor: user?.name ?? 'Staff',
          action: 'Created booking record',
        },
      ],
    };
    setBookings((prev) => [created, ...prev]);
    logActivity('Created Booking', 'Bookings', `${ref} for ${created.customerName}`);
    notify('Booking created', `${ref} added to queue.`);
    setCreateOpen(false);
    setNewCustomerName('');
    setNewCustomerPhone('');
    setNewDestination('');
    setNewNotes('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Bookings Management</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track reservations, dispatch status, vehicle/driver assignment, and conflict warnings.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
          >
            <Plus className="h-4 w-4" /> New Booking
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-sm p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by reference, customer, or destination..."
            className="w-full h-9 rounded-sm border border-slate-300 pl-9 pr-3 text-xs focus:border-[#102C52] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-sm border border-slate-300 bg-white px-3 text-xs focus:border-[#102C52] focus:outline-none"
        >
          <option value="All">All Statuses</option>
          {BOOKING_STATUSES.map((st) => (
            <option key={st} value={st}>{st}</option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-sm border border-slate-300 bg-white px-3 text-xs focus:border-[#102C52] focus:outline-none"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All Categories' : cat}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Reference</th>
                <th className="px-4 py-3 text-left font-semibold">Customer</th>
                <th className="px-4 py-3 text-left font-semibold">Route & Date</th>
                <th className="px-4 py-3 text-left font-semibold">Vehicle / Driver</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Fare</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    No bookings match the selected filters.
                  </td>
                </tr>
              ) : (
                paginated.map((bk) => {
                  const hasConflict = conflicts.has(bk.id);
                  return (
                    <tr
                      key={bk.id}
                      className={hasConflict ? 'bg-amber-50/50 hover:bg-amber-50' : 'hover:bg-slate-50/70'}
                    >
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-[#102C52]">
                          {bk.reference}
                        </div>
                        {hasConflict && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 mt-0.5">
                            <AlertTriangle className="h-3 w-3" /> Conflict
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{bk.customerName}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {maskPhoneNumber(bk.customerPhone, canViewFullPhone)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-slate-800">{bk.destination}</div>
                        <div className="text-slate-500 tabular-nums">
                          {bk.travelDate} · {bk.pickupTime}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div>{bk.vehicleName ?? 'Unassigned'}</div>
                        <div className="text-slate-500">{bk.driverName ?? 'Pending driver'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={bk.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                        {formatINR(bk.quotedFare)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/staff/bookings/${bk.id}`}
                          className="text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 text-xs text-slate-600 bg-slate-50/50">
          <span className="tabular-nums">
            Showing {paginated.length} of {filtered.length} bookings
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 border border-slate-300 rounded-sm bg-white disabled:opacity-40"
            >
              Prev
            </button>
            <span className="tabular-nums">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 border border-slate-300 rounded-sm bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create Booking Modal */}
      <PortalModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Booking"
        description="Record a new reservation request (demo local state)."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Customer Name *</label>
              <input
                required
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
              <input
                value={newCustomerPhone}
                onChange={(e) => setNewCustomerPhone(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Service Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5"
              >
                <option>Outstation Travel</option>
                <option>Airport Transfer</option>
                <option>Local Car Rental</option>
                <option>Spiritual Tourism</option>
                <option>Corporate Travel</option>
                <option>Pilgrimage Tours</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pickup Point</label>
              <input
                value={newPickup}
                onChange={(e) => setNewPickup(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Destination / Itinerary *</label>
              <input
                required
                value={newDestination}
                onChange={(e) => setNewDestination(e.target.value)}
                placeholder="e.g. Ayodhya Dham Round Trip"
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Travel Date</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Pickup Time</label>
              <input
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Passengers</label>
              <input
                type="number"
                min={1}
                value={newPassengers}
                onChange={(e) => setNewPassengers(Number(e.target.value))}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quoted Fare (INR)</label>
              <input
                type="number"
                min={0}
                value={newFare}
                onChange={(e) => setNewFare(Number(e.target.value))}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="w-full rounded-sm border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-sm text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold hover:bg-[#0B1D35]"
            >
              Save Booking
            </button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
