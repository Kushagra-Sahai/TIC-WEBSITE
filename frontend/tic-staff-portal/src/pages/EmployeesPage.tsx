import React, { useState } from 'react';
import { KeyRound, ShieldAlert, UserPlus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PortalRole, StaffUser } from '../types';
import { StatusText } from '../components/StatusText';
import { ConfirmDialog, PortalModal } from '../components/PortalModal';

const ROLE_LABELS: Record<PortalRole, string> = {
  'super-admin': 'Super Admin',
  admin: 'Admin',
  'booking-manager': 'Booking Manager',
  'accounts-manager': 'Accounts Manager',
  'fleet-manager': 'Fleet Manager',
  employee: 'Employee',
};

export function EmployeesPage() {
  const { user, staffUsers, setStaffUsers, activityLog, logActivity, notify } = usePortal();
  const isSuperAdmin = user?.role === 'super-admin';

  const [addOpen, setAddOpen] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<StaffUser | null>(null);
  const [resetTarget, setResetTarget] = useState<StaffUser | null>(null);
  const [tempPwd, setTempPwd] = useState('TicStaff@2027');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Reservations Desk');
  const [role, setRole] = useState<PortalRole>('employee');
  const [shift, setShift] = useState('09:00 AM – 06:00 PM');
  const [passwordDemo, setPasswordDemo] = useState('TicStaff@2027');

  const nextEmpNumber = 101 + staffUsers.length;
  const generatedId = `TIC-EMP-${nextEmpNumber}`;

  const availableRoles: PortalRole[] = isSuperAdmin
    ? ['employee', 'booking-manager', 'accounts-manager', 'fleet-manager', 'admin', 'super-admin']
    : ['employee', 'booking-manager', 'accounts-manager', 'fleet-manager'];

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const newStaff: StaffUser = {
      id: `usr-${Date.now()}`,
      employeeId: generatedId,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || '9800000000',
      department,
      role,
      roleLabel: ROLE_LABELS[role],
      active: true,
      joinedDate: new Date().toISOString().slice(0, 10),
      lastLogin: 'Never (Newly Added)',
      shift,
      passwordDemo: passwordDemo.trim() || 'TicStaff@2027',
    };
    setStaffUsers((prev) => [newStaff, ...prev]);
    logActivity('Added Employee', 'Employees', `Created ${newStaff.employeeId} (${newStaff.name} · ${newStaff.roleLabel})`);
    notify('Employee account created', `${newStaff.employeeId} can now sign in with their demo password.`);
    setAddOpen(false);
    setName('');
    setEmail('');
    setPhone('');
  };

  const confirmToggle = () => {
    if (!toggleTarget) return;
    const nextActive = !toggleTarget.active;
    setStaffUsers((prev) =>
      prev.map((s) => (s.id === toggleTarget.id ? { ...s, active: nextActive } : s))
    );
    logActivity(
      nextActive ? 'Activated Account' : 'Deactivated Account',
      'Employees',
      `${toggleTarget.employeeId} (${toggleTarget.name})`
    );
    notify(
      nextActive ? 'Account activated' : 'Account deactivated',
      `${toggleTarget.name} is now ${nextActive ? 'active' : 'disabled'}.`
    );
    setToggleTarget(null);
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || tempPwd.trim().length < 6) return;
    setStaffUsers((prev) =>
      prev.map((s) => (s.id === resetTarget.id ? { ...s, passwordDemo: tempPwd.trim() } : s))
    );
    logActivity('Reset Password', 'Employees', `Reset demo password for ${resetTarget.employeeId}`);
    notify('Password updated', `Temporary password set for ${resetTarget.employeeId} (demo mode).`);
    setResetTarget(null);
  };

  const canManageRow = (row: StaffUser) => {
    if (isSuperAdmin) return true;
    return row.role !== 'super-admin' && row.role !== 'admin';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A65D]">
            {isSuperAdmin ? 'Super Admin Governance' : 'Admin Staff Management'}
          </p>
          <h1 className="text-2xl font-bold text-[#0B1D35] mt-0.5">
            Employees & Staff Accounts
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Add authorized employees, assign departments and roles, reset passwords, or deactivate access. Public registration is disabled.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35] shrink-0"
        >
          <UserPlus className="h-4 w-4" /> Add Employee
        </button>
      </div>

      {!isSuperAdmin && (
        <div className="flex items-start gap-2.5 bg-white border border-slate-200 rounded-sm px-4 py-3 text-xs text-slate-600">
          <ShieldAlert className="h-4 w-4 text-[#C8A65D] shrink-0 mt-0.5" />
          <span>
            As <strong>Admin</strong>, you can add and manage Employees, Booking Managers, Accounts Managers, and Fleet Managers. Only Super Admin can manage Admin or Super Admin accounts.
          </span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Staff</p>
          <p className="mt-1.5 text-2xl font-bold text-[#0B1D35] tabular-nums">{staffUsers.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Accounts</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">
            {staffUsers.filter((s) => s.active).length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Disabled Accounts</p>
          <p className="mt-1.5 text-2xl font-bold text-red-700 tabular-nums">
            {staffUsers.filter((s) => !s.active).length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Next Auto ID</p>
          <p className="mt-1.5 text-xl font-bold font-mono text-[#102C52]">{generatedId}</p>
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Employee ID</th>
                <th className="px-4 py-3 text-left font-semibold">Name & Email</th>
                <th className="px-4 py-3 text-left font-semibold">Department</th>
                <th className="px-4 py-3 text-left font-semibold">Role</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-left font-semibold">Last Login</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffUsers.map((st) => {
                const editable = canManageRow(st);
                return (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                      {st.employeeId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{st.name}</div>
                      <div className="text-xs text-slate-500">{st.email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <div>{st.department}</div>
                      <div className="text-slate-500">{st.shift}</div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[#102C52]">
                      {st.roleLabel}
                    </td>
                    <td className="px-4 py-3">
                      <StatusText status={st.active ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                      {st.lastLogin}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {editable ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setTempPwd('TicStaff@2027');
                              setResetTarget(st);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-300 rounded-sm text-slate-700 hover:bg-slate-50"
                          >
                            <KeyRound className="h-3 w-3" /> Reset
                          </button>
                          <button
                            type="button"
                            disabled={st.id === user?.id}
                            onClick={() => setToggleTarget(st)}
                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm disabled:opacity-40 ${
                              st.active
                                ? 'border border-red-200 text-red-700 hover:bg-red-50'
                                : 'border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {st.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Protected</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Staff Account Activity */}
      <div className="bg-white border border-slate-200 rounded-sm p-5">
        <h2 className="text-sm font-bold text-[#0B1D35] mb-3">Recent Staff Governance Activity</h2>
        <ul className="space-y-2 text-xs">
          {activityLog
            .filter((a) => a.module === 'Employees' || a.module === 'Authentication')
            .slice(0, 5)
            .map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-b-0">
                <span>
                  <strong className="text-slate-800">{a.actor}</strong> — {a.action}: {a.detail}
                </span>
                <span className="text-slate-400 tabular-nums shrink-0">{a.timestamp}</span>
              </li>
            ))}
        </ul>
      </div>

      {/* Add Employee Modal */}
      <PortalModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Employee"
        description={`Auto-generated Employee ID: ${generatedId}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddEmployee} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rohit Tiwari"
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Official Email *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@ticvns-demo.in"
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5"
              >
                <option>Reservations Desk</option>
                <option>Operations & Dispatch</option>
                <option>Fleet & Dispatch</option>
                <option>Accounts & Billing</option>
                <option>Corporate Sales</option>
                <option>Executive Management</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Assigned Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as PortalRole)}
                className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5"
              >
                {availableRoles.map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Work Shift</label>
              <input
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Temporary Password (Demo)</label>
              <input
                required
                minLength={6}
                value={passwordDemo}
                onChange={(e) => setPasswordDemo(e.target.value)}
                className="w-full h-9 rounded-sm border border-slate-300 px-3 font-mono"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Note: In demo mode, accounts are stored only in browser memory and can be tested immediately on the staff login page.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold hover:bg-[#0B1D35]">
              Create Account ({generatedId})
            </button>
          </div>
        </form>
      </PortalModal>

      {/* Deactivate/Activate Confirmation */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={confirmToggle}
        title={toggleTarget?.active ? 'Deactivate Staff Account?' : 'Activate Staff Account?'}
        message={
          toggleTarget?.active
            ? `${toggleTarget.name} (${toggleTarget.employeeId}) will immediately be blocked from signing in.`
            : `Restore portal login access for ${toggleTarget?.name} (${toggleTarget?.employeeId}).`
        }
        confirmLabel={toggleTarget?.active ? 'Deactivate' : 'Activate'}
        destructive={Boolean(toggleTarget?.active)}
      />

      {/* Reset Password Modal */}
      <PortalModal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset Password — ${resetTarget?.employeeId ?? ''}`}
        description={`Assign a new temporary demo password for ${resetTarget?.name ?? ''}.`}
      >
        <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">New Temporary Password</label>
            <input
              required
              minLength={6}
              value={tempPwd}
              onChange={(e) => setTempPwd(e.target.value)}
              className="w-full h-9 rounded-sm border border-slate-300 px-3 font-mono"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 border border-slate-300 rounded-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">
              Update Password
            </button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
