import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, RefreshCw, Search } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { EnquiryStatus, PortalBooking, PortalEnquiry } from '../types';
import { canPerform, maskPhoneNumber } from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { apiUrl } from '../../../src/lib/api';

interface StoredEnquiry {
  reference: string;
  kind: string;
  status: string;
  data: Record<string, unknown>;
  created_at: string;
}

const textValue = (data: Record<string, unknown>, ...keys: string[]) => {
  for (const key of keys) {
    const value = data[key];
    if (typeof value === 'string' || typeof value === 'number') {
      const text = String(value).trim();
      if (text) return text;
    }
  }
  return '';
};

function mapStoredEnquiry(item: StoredEnquiry): PortalEnquiry {
  const data = item.data ?? {};
  const statusMap: Record<string, EnquiryStatus> = {
    new: 'New', assigned: 'Assigned', 'follow-up': 'Follow-Up', quoted: 'Quoted',
    converted: 'Converted', closed: 'Closed',
  };
  const kind = item.kind || 'enquiry';
  const destination = textValue(data, 'destination', 'city', 'package', 'subject');
  return {
    id: item.reference,
    enquiryCode: item.reference,
    customerName: textValue(data, 'customerName', 'guestName', 'name') || 'Name not provided',
    phone: textValue(data, 'phone'),
    email: textValue(data, 'email'),
    type: kind,
    travelDate: textValue(data, 'journeyDate', 'travelDate', 'checkIn'),
    destination: destination || (kind === 'contact' ? 'General enquiry' : 'Not provided'),
    status: statusMap[String(item.status || 'new').toLowerCase()] || 'New',
    assignedEmployeeId: '',
    assignedEmployeeName: 'Unassigned',
    followUpDate: '',
    notes: Object.entries(data)
      .filter(([, value]) => value !== '' && value !== null && value !== undefined)
      .map(([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`)
      .join('\n'),
    createdAt: item.created_at,
  };
}

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New',
  'Assigned',
  'Follow-Up',
  'Quoted',
  'Converted',
  'Closed',
];

export function EnquiriesPage() {
  const navigate = useNavigate();
  const { user, permissions, enquiries, setEnquiries, setBookings, staffUsers, logActivity, notify } = usePortal();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadEnquiries = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await fetch(apiUrl('/admin/enquiries'), { credentials: 'include' });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error('Your admin session is not authorized. Sign out and sign in again.');
        }
        throw new Error(`Could not load enquiries (HTTP ${response.status}).`);
      }
      const records = await response.json() as StoredEnquiry[];
      setEnquiries(records.map(mapStoredEnquiry));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not connect to the enquiry service.');
    } finally {
      setLoading(false);
    }
  }, [setEnquiries]);

  useEffect(() => {
    void loadEnquiries();
  }, [loadEnquiries]);

  const canAssign = user ? canPerform(permissions, user.role, 'assign') : false;
  const canViewPhone = user
    ? ['super-admin', 'admin', 'booking-manager'].includes(user.role)
    : false;

  const scoped =
    user?.role === 'employee'
      ? enquiries.filter((e) => e.assignedEmployeeId === user.id)
      : enquiries;

  const filtered = scoped.filter((e) => {
    const matchSearch =
      !search.trim() ||
      e.enquiryCode.toLowerCase().includes(search.toLowerCase()) ||
      e.customerName.toLowerCase().includes(search.toLowerCase()) ||
      e.destination.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'All' || e.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const convertToBooking = (enq: PortalEnquiry) => {
    const now = new Date();
    const ref = `TIC-BK-${String(now.getTime()).slice(-6)}`;
    const newBooking: PortalBooking = {
      id: `bk-${Date.now()}`,
      reference: ref,
      customerId: `cust-${Date.now()}`,
      customerName: enq.customerName,
      customerPhone: enq.phone,
      serviceCategory: enq.type,
      pickup: 'Varanasi (TBD)',
      destination: enq.destination,
      travelDate: enq.travelDate,
      pickupTime: '08:00 AM',
      passengers: 4,
      assignedEmployeeId: enq.assignedEmployeeId,
      assignedEmployeeName: enq.assignedEmployeeName,
      quotedFare: 0,
      status: 'New',
      notes: `Converted from ${enq.enquiryCode}. ${enq.notes}`,
      history: [
        {
          timestamp: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
          actor: user?.name ?? 'Staff',
          action: `Converted from enquiry ${enq.enquiryCode}`,
        },
      ],
    };
    setBookings((prev) => [newBooking, ...prev]);
    setEnquiries((prev) =>
      prev.map((item) => (item.id === enq.id ? { ...item, status: 'Converted' } : item))
    );
    logActivity('Converted Enquiry', 'Enquiries', `${enq.enquiryCode} -> ${ref}`);
    notify('Converted to Booking', `${enq.enquiryCode} created ${ref}.`);
    navigate(`/staff/bookings/${newBooking.id}`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1D35]">Enquiries & Follow-Ups</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Assign incoming travel enquiries, manage follow-ups, and convert confirmed leads directly into bookings.
        </p>
        <button type="button" onClick={() => void loadEnquiries()} disabled={loading} className="mt-3 inline-flex items-center gap-2 rounded-sm border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#102C52] disabled:opacity-60">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> {loading ? 'Loading enquiries…' : 'Refresh enquiries'}
        </button>
      </div>

      {loadError && <div role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{loadError}</div>}

      <div className="bg-white border border-slate-200 rounded-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, customer, or destination..."
            className="w-full h-9 rounded-sm border border-slate-300 pl-9 pr-3 text-xs focus:border-[#102C52] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-sm border border-slate-300 bg-white px-3 text-xs"
        >
          <option value="All">All Statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Code</th>
                <th className="px-4 py-3 text-left font-semibold">Enquiry</th>
                <th className="px-4 py-3 text-left font-semibold">Destination / Date</th>
                <th className="px-4 py-3 text-left font-semibold">Submitted details</th>
                <th className="px-4 py-3 text-left font-semibold">Assigned Staff</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((enq) => (
                <tr key={enq.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                    {enq.enquiryCode}
                    <div className="text-[11px] text-slate-500 font-sans font-normal mt-0.5 tabular-nums">
                      Submitted: {enq.createdAt ? new Date(enq.createdAt).toLocaleString() : '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{enq.customerName}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {maskPhoneNumber(enq.phone, canViewPhone)} · {enq.type}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-800">{enq.destination}</div>
                    <div className="text-slate-500 tabular-nums">Travel: {enq.travelDate}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {enq.email && <div>{enq.email}</div>}
                    {enq.notes && <details className="mt-1 max-w-sm">
                      <summary className="cursor-pointer text-[#102C52]">View submitted form</summary>
                      <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-slate-600">{enq.notes}</pre>
                    </details>}
                    {!enq.email && !enq.notes && <span className="text-slate-400">No extra details</span>}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {canAssign ? (
                      <select
                        value={enq.assignedEmployeeId}
                        onChange={(e) => {
                          const staff = staffUsers.find((s) => s.id === e.target.value);
                          if (!staff) return;
                          setEnquiries((prev) =>
                            prev.map((item) =>
                              item.id === enq.id
                                ? { ...item, assignedEmployeeId: staff.id, assignedEmployeeName: staff.name }
                                : item
                            )
                          );
                          notify('Enquiry assigned', `${enq.enquiryCode} assigned to ${staff.name}.`);
                        }}
                        className="h-8 rounded-sm border border-slate-300 bg-white px-2 text-xs"
                      >
                        <option value="" disabled>Assign staff…</option>
                        {staffUsers.filter((s) => s.active).map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-slate-700">{enq.assignedEmployeeName}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {enq.status === 'Converted' ? (
                      <StatusText status={enq.status} />
                    ) : (
                      <select
                        value={enq.status}
                        onChange={(e) => {
                          const next = e.target.value as EnquiryStatus;
                          setEnquiries((prev) =>
                            prev.map((item) => (item.id === enq.id ? { ...item, status: next } : item))
                          );
                          notify('Status updated', `${enq.enquiryCode} -> ${next}`);
                        }}
                        className="h-8 rounded-sm border border-slate-300 bg-white px-2 text-xs"
                      >
                        {ENQUIRY_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {enq.status !== 'Converted' && (
                      <button
                        type="button"
                        onClick={() => convertToBooking(enq)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35] whitespace-nowrap"
                      >
                        <ArrowRightLeft className="h-3 w-3" /> Convert
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">{loadError ? 'Enquiries could not be loaded.' : search || statusFilter !== 'All' ? 'No enquiries match your filters.' : 'No enquiries have been received yet.'}</td></tr>
              )}
              {loading && <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-500">Loading submitted enquiries…</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
