import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { CorporateClient } from '../types';
import { formatINR } from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';

export function CorporatePage() {
  const { corporateClients, setCorporateClients, notify, logActivity } = usePortal();
  const [open, setOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Varanasi');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactPerson.trim()) return;
    const item: CorporateClient = {
      id: `corp-${Date.now()}`,
      companyName: companyName.trim(),
      contactPerson: contactPerson.trim(),
      email: email.trim() || 'corp@example.com',
      phone: phone.trim() || '9800000000',
      city,
      monthlyBilling: 0,
      outstandingBalance: 0,
      activeRequests: 0,
      totalBookings: 0,
      contractStatus: 'Active',
    };
    setCorporateClients((prev) => [item, ...prev]);
    logActivity('Added Corporate Client', 'Corporate', item.companyName);
    notify('Corporate client added', item.companyName);
    setOpen(false);
    setCompanyName('');
    setContactPerson('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Corporate Accounts</h1>
          <p className="text-sm text-slate-600 mt-0.5">Track enterprise mobility contracts, monthly billing, and balances.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white"
        >
          <Plus className="h-4 w-4" /> Add Corporate Client
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Company</th>
                <th className="px-4 py-3 text-left font-semibold">Contact</th>
                <th className="px-4 py-3 text-right font-semibold">Monthly Billing</th>
                <th className="px-4 py-3 text-right font-semibold">Outstanding</th>
                <th className="px-4 py-3 text-right font-semibold">Bookings</th>
                <th className="px-4 py-3 text-left font-semibold">Contract</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {corporateClients.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{c.companyName}</div>
                    <div className="text-xs text-slate-500">{c.city}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-800">{c.contactPerson}</div>
                    <div className="text-slate-500">{c.email}</div>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">{formatINR(c.monthlyBilling)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-amber-800 font-semibold">{formatINR(c.outstandingBalance)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">{c.totalBookings}</td>
                  <td className="px-4 py-3"><StatusText status={c.contractStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PortalModal open={open} onClose={() => setOpen(false)} title="Add Corporate Client">
        <form onSubmit={handleAdd} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Company Name *</label>
            <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Contact Person *</label>
              <input required value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Save</button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
