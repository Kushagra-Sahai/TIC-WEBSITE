import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckSquare, Clock, Square } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { StatusText } from '../components/StatusText';

export function EmployeeDashboardPage() {
  const { user, bookings, enquiries, tasks, setTasks, notifications, activityLog } = usePortal();

  const myBookings = bookings.filter((b) => b.assignedEmployeeId === user?.id);
  const myTodayTrips = myBookings.filter((b) => b.travelDate === '2026-12-26');
  const myUpcoming = myBookings.filter((b) => ['Confirmed', 'In Progress', 'Pending', 'New'].includes(b.status));
  const myEnquiries = enquiries.filter((e) => e.assignedEmployeeId === user?.id);
  const myTasks = tasks.filter((t) => t.assignedEmployeeId === user?.id);

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-white border border-slate-200 rounded-sm p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C8A65D]">
            Staff Workspace · {user?.department}
          </p>
          <h1 className="text-2xl font-bold text-[#0B1D35] mt-1">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            You are viewing only records and tasks assigned directly to <span className="font-mono font-semibold">{user?.employeeId}</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-4 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-6 text-xs text-slate-600">
          <div>
            <div className="text-slate-400 uppercase tracking-wider text-[10px]">Role</div>
            <div className="font-semibold text-[#102C52] mt-0.5">{user?.roleLabel}</div>
          </div>
          <div>
            <div className="text-slate-400 uppercase tracking-wider text-[10px]">Shift</div>
            <div className="font-semibold text-slate-800 mt-0.5 inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-[#C8A65D]" /> {user?.shift}
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Today's Assigned Trips</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1D35] tabular-nums">{myTodayTrips.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Upcoming Assignments</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1D35] tabular-nums">{myUpcoming.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Assigned Enquiries</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1D35] tabular-nums">{myEnquiries.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-sm p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Pending Tasks</p>
          <p className="mt-2 text-2xl font-bold text-[#0B1D35] tabular-nums">
            {myTasks.filter((t) => !t.completed).length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Assigned Trips Table */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-[#0B1D35]">My Assigned Trips</h2>
            <Link to="/staff/bookings" className="text-xs font-semibold text-[#102C52] hover:underline">
              Open Bookings
            </Link>
          </div>
          {myBookings.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No bookings are currently assigned to you.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Ref</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Customer & Destination</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Schedule</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myBookings.map((bk) => (
                    <tr key={bk.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                        <Link to={`/staff/bookings/${bk.id}`} className="hover:underline">{bk.reference}</Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{bk.customerName}</div>
                        <div className="text-xs text-slate-500">{bk.destination}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {bk.travelDate} · {bk.pickupTime}
                      </td>
                      <td className="px-4 py-3"><StatusText status={bk.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Interactive Tasks */}
        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-3">Pending Tasks</h2>
          <ul className="space-y-2.5">
            {myTasks.length === 0 ? (
              <li className="text-xs text-slate-500">No tasks assigned.</li>
            ) : (
              myTasks.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => toggleTask(t.id)}
                    className="w-full flex items-start gap-2.5 text-left p-2.5 rounded-sm border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    {t.completed ? (
                      <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className={`text-xs font-medium ${t.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                        {t.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        Due {t.dueDate} · {t.priority}
                      </p>
                    </div>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* Enquiries, Schedule, Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-3">Assigned Enquiries</h2>
          <ul className="space-y-2.5 text-xs">
            {myEnquiries.length === 0 ? (
              <li className="text-slate-500">No enquiries assigned.</li>
            ) : (
              myEnquiries.map((e) => (
                <li key={e.id} className="border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{e.customerName}</span>
                    <StatusText status={e.status} />
                  </div>
                  <div className="text-slate-500 mt-0.5">{e.destination} · Follow up {e.followUpDate}</div>
                </li>
              ))
            )}
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-3 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#102C52]" /> Weekly Shift Schedule
          </h2>
          <div className="space-y-2 text-xs text-slate-600">
            <div className="flex justify-between border-b border-slate-100 pb-1.5"><span>Mon – Fri</span><span className="font-medium text-slate-800">{user?.shift}</span></div>
            <div className="flex justify-between border-b border-slate-100 pb-1.5"><span>Saturday</span><span className="font-medium text-slate-800">09:00 AM – 03:00 PM</span></div>
            <div className="flex justify-between"><span>Sunday</span><span className="font-medium text-emerald-700">Weekly Off (On-call backup)</span></div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-sm p-5">
          <h2 className="text-sm font-bold text-[#0B1D35] mb-3">Notifications & Activity</h2>
          <ul className="space-y-2 text-xs">
            {notifications.slice(0, 2).map((n) => (
              <li key={n.id} className="border-b border-slate-100 pb-2">
                <div className="font-semibold text-slate-800">{n.title}</div>
                <div className="text-slate-500">{n.time}</div>
              </li>
            ))}
            {activityLog.slice(0, 2).map((a) => (
              <li key={a.id} className="text-slate-600">
                <span className="font-medium text-slate-800">{a.action}</span> — {a.module}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
