import React, { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PortalCustomer } from '../types';
import { canPerform, formatINR, maskPhoneNumber } from '../lib/calculations';
import { PortalModal } from '../components/PortalModal';
import { StatusText } from '../components/StatusText';

export function CustomersPage() {
  const { user, permissions, customers, setCustomers, bookings, logActivity, notify } = usePortal();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selected, setSelected] = useState<PortalCustomer | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Varanasi');
  const [type, setType] = useState<PortalCustomer['type']>('Individual');
  const [notes, setNotes] = useState('');

  const canCreate = user ? canPerform(permissions, user.role, 'create') : false;
  const canViewFullPhone = user
    ? ['super-admin', 'admin', 'booking-manager', 'accounts-manager'].includes(user.role)
    : false;

  const filtered = customers.filter((c) => {
    const matchSearch =
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.city.toLowerCase().includes(search.toLowerCase()) ||
      (c.companyName ?? '').toLowerCase().includes(search.toLowerCase());
    const matchType = typeFilter === 'All' || c.type === typeFilter;
    return matchSearch && matchType;
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: PortalCustomer = {
      id: `cust-${Date.now()}`,
      name: name.trim(),
      companyName: companyName.trim() || undefined,
      email: email.trim() || 'pending@example.com',
      phone: phone.trim() || '9800000000',
      city: city.trim() || 'Varanasi',
      type,
      totalTrips: 0,
      outstandingBalance: 0,
      notes: notes.trim(),
      lastTravelDate: '—',
    };
    setCustomers((prev) => [item, ...prev]);
    logActivity('Added Customer', 'Customers', item.name);
    notify('Customer saved', `${item.name} added to directory.`);
    setCreateOpen(false);
    setName('');
    setCompanyName('');
    setEmail('');
    setPhone('');
    setNotes('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Customer Directory</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Individual travellers, pilgrimage groups, and corporate client profiles. Phone visibility respects role permissions.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
          >
            <Plus className="h-4 w-4" /> Add Customer
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, company, or city..."
            className="w-full h-9 rounded-sm border border-slate-300 pl-9 pr-3 text-xs focus:border-[#102C52] focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 rounded-sm border border-slate-300 bg-white px-3 text-xs"
        >
          <option value="All">All Types</option>
          <option value="Individual">Individual</option>
          <option value="Corporate">Corporate</option>
          <option value="Pilgrimage Group">Pilgrimage Group</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Customer</th>
                <th className="px-4 py-3 text-left font-semibold">Type</th>
                <th className="px-4 py-3 text-left font-semibold">Contact</th>
                <th className="px-4 py-3 text-left font-semibold">City</th>
                <th className="px-4 py-3 text-right font-semibold">Trips</th>
                <th className="px-4 py-3 text-right font-semibold">Balance</th>
                <th className="px-4 py-3 text-right font-semibold">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    {c.companyName && <div className="text-xs text-slate-500">{c.companyName}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{c.type}</td>
                  <td className="px-4 py-3 text-xs">
                    <div className="tabular-nums text-slate-800">{maskPhoneNumber(c.phone, canViewFullPhone)}</div>
                    <div className="text-slate-500">{c.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{c.city}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">{c.totalTrips}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {formatINR(c.outstandingBalance)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(c)}
                      className="text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Profile Modal */}
      <PortalModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? 'Customer Profile'}
        description={selected?.companyName ?? `${selected?.type} · ${selected?.city}`}
        maxWidthClass="max-w-xl"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pb-4 border-b border-slate-200">
              <div>
                <span className="text-slate-400 uppercase text-[10px]">Phone</span>
                <p className="font-semibold tabular-nums mt-0.5">
                  {maskPhoneNumber(selected.phone, canViewFullPhone)}
                </p>
              </div>
              <div>
                <span className="text-slate-400 uppercase text-[10px]">Total Trips</span>
                <p className="font-semibold tabular-nums mt-0.5">{selected.totalTrips}</p>
              </div>
              <div>
                <span className="text-slate-400 uppercase text-[10px]">Outstanding</span>
                <p className="font-semibold tabular-nums text-amber-800 mt-0.5">
                  {formatINR(selected.outstandingBalance)}
                </p>
              </div>
            </div>
            <div>
              <p className="font-semibold text-slate-700 mb-1">Travel Notes</p>
              <p className="text-slate-600 bg-slate-50 border border-slate-200 rounded-sm p-3">
                {selected.notes || 'No notes recorded.'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-700 mb-2">Recent Booking History</p>
              <ul className="space-y-2">
                {bookings.filter((b) => b.customerId === selected.id).length === 0 ? (
                  <li className="text-slate-400">No linked bookings yet.</li>
                ) : (
                  bookings
                    .filter((b) => b.customerId === selected.id)
                    .map((b) => (
                      <li key={b.id} className="flex items-center justify-between border border-slate-200 rounded-sm p-2.5">
                        <div>
                          <div className="font-mono font-semibold text-[#102C52]">{b.reference}</div>
                          <div className="text-slate-500">{b.destination} · {b.travelDate}</div>
                        </div>
                        <StatusText status={b.status} />
                      </li>
                    ))
                )}
              </ul>
            </div>
          </div>
        )}
      </PortalModal>

      {/* Add Customer Modal */}
      <PortalModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Customer Profile"
      >
        <form onSubmit={handleAdd} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Full Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Company (optional)</label>
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Type</label>
              <select value={type} onChange={(e) => setType(e.target.value as PortalCustomer['type'])} className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5">
                <option value="Individual">Individual</option>
                <option value="Corporate">Corporate</option>
                <option value="Pilgrimage Group">Pilgrimage Group</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-sm border border-slate-300 px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Save</button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
