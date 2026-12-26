import React from 'react';
import { Check, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PermissionAction, PortalRole } from '../types';

const ROLES: { key: PortalRole; label: string }[] = [
  { key: 'super-admin', label: 'Super Admin' },
  { key: 'admin', label: 'Admin' },
  { key: 'booking-manager', label: 'Booking Manager' },
  { key: 'accounts-manager', label: 'Accounts Manager' },
  { key: 'fleet-manager', label: 'Fleet Manager' },
  { key: 'employee', label: 'Employee' },
];

const ACTIONS: PermissionAction[] = [
  'create',
  'read',
  'update',
  'delete',
  'approve',
  'assign',
  'export',
];

export function PermissionsPage() {
  const { permissions, setPermissions, logActivity, notify } = usePortal();

  const toggle = (role: PortalRole, action: PermissionAction) => {
    if (role === 'super-admin') return;
    setPermissions((prev) => ({
      ...prev,
      [role]: { ...prev[role], [action]: !prev[role][action] },
    }));
    logActivity('Updated Permission', 'Permissions', `${role} -> ${action}`);
    notify('Matrix updated', `Updated ${action} permission for ${role}.`);
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A65D]">
          Super Admin Governance
        </p>
        <h1 className="text-2xl font-bold text-[#0B1D35] mt-0.5">Role & Permission Matrix</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Interactive control grid governing Create, Read, Update, Delete, Approve, Assign, and Export rights. Super Admin access is locked on.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Role</th>
                {ACTIONS.map((a) => (
                  <th key={a} className="px-3 py-3 text-center font-semibold">
                    {a}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROLES.map((r) => (
                <tr key={r.key} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 font-semibold text-[#0B1D35] whitespace-nowrap">
                    {r.label}
                  </td>
                  {ACTIONS.map((a) => {
                    const allowed = permissions[r.key][a];
                    const locked = r.key === 'super-admin';
                    return (
                      <td key={a} className="px-3 py-3.5 text-center">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => toggle(r.key, a)}
                          aria-label={`${r.label} ${a} permission`}
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-sm border transition-colors ${
                            allowed
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          } ${locked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:border-[#102C52]'}`}
                        >
                          {allowed ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
