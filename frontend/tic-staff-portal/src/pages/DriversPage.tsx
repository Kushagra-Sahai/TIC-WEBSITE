import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PortalDriver } from '../types';
import { canPerform, maskPhoneNumber } from '../lib/calculations';
import { StatusText } from '../components/StatusText';

function daysUntilExpiry(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  const base = new Date('2026-12-26T00:00:00').getTime();
  return Math.round((target - base) / (1000 * 60 * 60 * 24));
}

export function DriversPage() {
  const { user, permissions, drivers, setDrivers, vehicles, logActivity, notify } = usePortal();
  const canAssign = user ? canPerform(permissions, user.role, 'assign') : false;
  const canViewPhone = user
    ? ['super-admin', 'admin', 'fleet-manager', 'booking-manager'].includes(user.role)
    : false;

  const updateDriver = (id: string, updates: Partial<PortalDriver>, label: string) => {
    setDrivers((prev) => prev.map((d) => (d.id === id ? { ...d, ...updates } : d)));
    logActivity('Updated Driver', 'Drivers', label);
    notify('Driver updated', label);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1D35]">Chauffeur & Driver Roster</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Track availability, vehicle pairings, licence expiry warnings, and trip counts.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Driver</th>
                <th className="px-4 py-3 text-left font-semibold">Contact</th>
                <th className="px-4 py-3 text-left font-semibold">Licence & Expiry</th>
                <th className="px-4 py-3 text-left font-semibold">Assigned Vehicle</th>
                <th className="px-4 py-3 text-left font-semibold">Availability</th>
                <th className="px-4 py-3 text-right font-semibold">Trips / Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drivers.map((d) => {
                const daysLeft = daysUntilExpiry(d.licenceExpiry);
                const expiringSoon = daysLeft <= 45;
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{d.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{d.employeeId} · {d.experienceYears} yrs exp</div>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-700">
                      {maskPhoneNumber(d.phone, canViewPhone)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-mono text-slate-800">{d.licenceNumber}</div>
                      <div className={`tabular-nums mt-0.5 inline-flex items-center gap-1 ${expiringSoon ? 'text-amber-800 font-semibold' : 'text-slate-500'}`}>
                        {expiringSoon && <AlertTriangle className="h-3 w-3" />}
                        Exp {d.licenceExpiry} {expiringSoon ? `(${daysLeft}d left)` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {canAssign ? (
                        <select
                          value={d.assignedVehicleId ?? ''}
                          onChange={(e) => {
                            const v = vehicles.find((veh) => veh.id === e.target.value);
                            updateDriver(
                              d.id,
                              {
                                assignedVehicleId: v?.id,
                                assignedVehicleLabel: v ? `${v.registrationNumber} · ${v.model.replace(' (Demo)', '')}` : undefined,
                              },
                              `${d.name} assigned to ${v ? v.registrationNumber : 'Standby'}`
                            );
                          }}
                          className="h-8 rounded-sm border border-slate-300 bg-white px-2 text-xs max-w-[190px]"
                        >
                          <option value="">Standby / Unassigned</option>
                          {vehicles.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.registrationNumber} · {v.category}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-700">{d.assignedVehicleLabel ?? 'Standby'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {canAssign ? (
                        <select
                          value={d.availability}
                          onChange={(e) =>
                            updateDriver(
                              d.id,
                              { availability: e.target.value as PortalDriver['availability'] },
                              `${d.name} marked ${e.target.value}`
                            )
                          }
                          className="h-8 rounded-sm border border-slate-300 bg-white px-2 text-xs"
                        >
                          <option value="Available">Available</option>
                          <option value="On Duty">On Duty</option>
                          <option value="On Leave">On Leave</option>
                        </select>
                      ) : (
                        <StatusText status={d.availability} />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums">
                      <span className="font-semibold text-slate-900">{d.totalTrips}</span>
                      <span className="text-slate-500"> · {d.rating.toFixed(1)}★</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
