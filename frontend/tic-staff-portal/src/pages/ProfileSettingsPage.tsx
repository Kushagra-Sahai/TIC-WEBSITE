import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../context/PortalContext';

export function ProfilePage() {
  const { user, updateProfile, logout } = usePortal();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [shift, setShift] = useState(user?.shift ?? '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, email, phone, shift });
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1D35]">My Profile</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          {user?.employeeId} · {user?.roleLabel} · {user?.department}
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-sm p-6 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Shift</label>
            <input value={shift} onChange={(e) => setShift(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/staff/login');
            }}
            className="text-xs font-semibold text-red-700 hover:underline"
          >
            Sign Out of Portal
          </button>
          <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold hover:bg-[#0B1D35]">
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}

export function SettingsPage() {
  const { notify } = usePortal();
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [conflictAlerts, setConflictAlerts] = useState(true);

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd.length < 8) {
      notify('Weak password', 'New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPwd !== confirmPwd) {
      notify('Mismatch', 'New password and confirmation do not match.', 'error');
      return;
    }
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    notify('Password updated (demo)', 'No backend database was updated in demo mode.');
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1D35]">Account & Portal Settings</h1>
        <p className="text-sm text-slate-600 mt-0.5">Security preferences, notifications, and active session info.</p>
      </div>

      <form onSubmit={handlePasswordChange} className="bg-white border border-slate-200 rounded-sm p-6 space-y-4 text-xs">
        <h2 className="text-sm font-bold text-[#0B1D35] border-b border-slate-200 pb-2">Change Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold mb-1">Current</label>
            <input type="password" required value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div>
            <label className="block font-semibold mb-1">New Password</label>
            <input type="password" required value={newPwd} onChange={(e) => setNewPwd(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Confirm</label>
            <input type="password" required value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
        </div>
        <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">
          Update Password
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-sm p-6 space-y-3 text-xs">
        <h2 className="text-sm font-bold text-[#0B1D35] border-b border-slate-200 pb-2">Notification Preferences</h2>
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span>Email summary of daily booking requests</span>
          <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} className="h-4 w-4 accent-[#102C52]" />
        </label>
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span>High-priority vehicle & driver conflict alerts</span>
          <input type="checkbox" checked={conflictAlerts} onChange={(e) => setConflictAlerts(e.target.checked)} className="h-4 w-4 accent-[#102C52]" />
        </label>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm p-6 text-xs space-y-2">
        <h2 className="text-sm font-bold text-[#0B1D35] border-b border-slate-200 pb-2">Active Session (Demo)</h2>
        <p className="text-slate-600">Current browser session · Stored in sessionStorage (cleared on tab close).</p>
      </div>
    </div>
  );
}
