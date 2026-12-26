import React, { useState } from 'react';
import { Bell, CheckCheck, Search } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

export function NotificationsPage() {
  const { notifications, setNotifications, notify } = usePortal();

  const markRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    notify('All caught up', 'All notifications marked as read.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Notification Centre</h1>
          <p className="text-sm text-slate-600 mt-0.5">Dispatch alerts, quotation approvals, and payment reminders.</p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm border border-slate-300 bg-white text-[#102C52] hover:bg-slate-50"
        >
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm divide-y divide-slate-100">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`p-4 flex items-start justify-between gap-4 ${!n.read ? 'bg-amber-50/35' : ''}`}
          >
            <div className="flex items-start gap-3">
              <Bell className={`h-4 w-4 shrink-0 mt-0.5 ${!n.read ? 'text-[#C8A65D]' : 'text-slate-300'}`} />
              <div>
                <p className="text-sm font-semibold text-[#0B1D35]">
                  {n.title} <span className="ml-2 text-[10px] font-medium uppercase text-slate-400">{n.category}</span>
                </p>
                <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-1">{n.time}</p>
              </div>
            </div>
            {!n.read && (
              <button
                type="button"
                onClick={() => markRead(n.id)}
                className="text-xs font-semibold text-[#102C52] hover:underline shrink-0"
              >
                Mark read
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActivityLogPage() {
  const { activityLog } = usePortal();
  const [search, setSearch] = useState('');

  const filtered = activityLog.filter(
    (a) =>
      !search.trim() ||
      a.actor.toLowerCase().includes(search.toLowerCase()) ||
      a.action.toLowerCase().includes(search.toLowerCase()) ||
      a.detail.toLowerCase().includes(search.toLowerCase()) ||
      a.module.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1D35]">Audit & Activity Log</h1>
        <p className="text-sm text-slate-600 mt-0.5">Chronological record of staff actions inside this portal session.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm p-4">
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by actor, module, or action..."
            className="w-full h-9 rounded-sm border border-slate-300 pl-9 pr-3 text-xs focus:border-[#102C52] focus:outline-none"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Timestamp</th>
                <th className="px-4 py-3 text-left font-semibold">Actor</th>
                <th className="px-4 py-3 text-left font-semibold">Module</th>
                <th className="px-4 py-3 text-left font-semibold">Action & Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 tabular-nums text-slate-500 whitespace-nowrap">{a.timestamp}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{a.actor}</div>
                    <div className="text-[11px] text-slate-500">{a.role}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#102C52]">{a.module}</td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-800">{a.action}</span>
                    <span className="text-slate-500"> — {a.detail}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
