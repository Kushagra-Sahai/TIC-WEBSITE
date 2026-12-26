import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { detectTripConflicts } from '../lib/calculations';
import { StatusText } from '../components/StatusText';

export function CalendarTripsPage() {
  const { user, bookings } = usePortal();
  const [view, setView] = useState<'monthly' | 'weekly' | 'daily'>('monthly');

  const scoped =
    user?.role === 'employee'
      ? bookings.filter((b) => b.assignedEmployeeId === user.id)
      : bookings;

  const conflicts = useMemo(() => detectTripConflicts(bookings), [bookings]);

  const sortedTrips = useMemo(
    () => [...scoped].sort((a, b) => a.travelDate.localeCompare(b.travelDate)),
    [scoped]
  );

  const visibleTrips = useMemo(() => {
    if (view === 'daily') return sortedTrips.filter((t) => t.travelDate === '2026-12-26');
    if (view === 'weekly') return sortedTrips.filter((t) => t.travelDate >= '2026-12-22' && t.travelDate <= '2026-12-30');
    return sortedTrips;
  }, [sortedTrips, view]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Trip Calendar & Dispatch Schedule</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor upcoming journeys and catch overlapping vehicle or driver assignments.
          </p>
        </div>
        <div className="inline-flex border border-slate-300 rounded-sm overflow-hidden text-xs">
          {(['monthly', 'weekly', 'daily'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView(mode)}
              className={`px-3 py-1.5 font-semibold capitalize ${
                view === mode ? 'bg-[#102C52] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {conflicts.size > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-amber-50 border border-amber-300 rounded-sm px-4 py-3 text-xs text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong>Schedule Conflict Detected:</strong> {conflicts.size} active bookings share an assigned vehicle or driver on the same travel date (highlighted below). Open a booking to assign a backup vehicle.
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Date & Time</th>
                <th className="px-4 py-3 text-left font-semibold">Booking</th>
                <th className="px-4 py-3 text-left font-semibold">Route</th>
                <th className="px-4 py-3 text-left font-semibold">Vehicle / Driver</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleTrips.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    No trips scheduled for this view.
                  </td>
                </tr>
              ) : (
                visibleTrips.map((trip) => {
                  const hasConflict = conflicts.has(trip.id);
                  return (
                    <tr
                      key={trip.id}
                      className={hasConflict ? 'bg-amber-50/70' : 'hover:bg-slate-50/70'}
                    >
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <div className="font-semibold text-slate-900">{trip.travelDate}</div>
                        <div className="text-slate-500">{trip.pickupTime}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-[#102C52]">{trip.reference}</div>
                        <div className="text-xs text-slate-600">{trip.customerName}</div>
                        {hasConflict && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 mt-0.5">
                            <AlertTriangle className="h-3 w-3" /> Vehicle/Driver Overlap
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div>{trip.pickup}</div>
                        <div className="font-medium text-slate-900">→ {trip.destination}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div>{trip.vehicleName ?? 'Unassigned'}</div>
                        <div className="text-slate-500">{trip.driverName ?? 'Pending driver'}</div>
                      </td>
                      <td className="px-4 py-3"><StatusText status={trip.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/staff/bookings/${trip.id}`}
                          className="text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
