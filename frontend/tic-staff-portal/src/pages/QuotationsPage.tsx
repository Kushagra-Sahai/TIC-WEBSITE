import React, { useState } from 'react';
import { Plus, Printer } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PortalQuotation, QuotationStatus } from '../types';
import { calculateQuotationTotal, canPerform, formatINR } from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';
import { PortalBrandLogo } from '../components/PortalBrandLogo';

const QUOTE_STATUSES: QuotationStatus[] = [
  'Draft',
  'Pending Approval',
  'Sent',
  'Accepted',
  'Rejected',
  'Expired',
];

export function QuotationsPage() {
  const { user, permissions, quotations, setQuotations, customers, logActivity, notify } = usePortal();
  const [createOpen, setCreateOpen] = useState(false);
  const [preview, setPreview] = useState<PortalQuotation | null>(null);

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? '');
  const [vehicleLabel, setVehicleLabel] = useState('Toyota Innova Crysta');
  const [journeySummary, setJourneySummary] = useState('');
  const [travelDate, setTravelDate] = useState('2027-01-10');
  const [baseAmount, setBaseAmount] = useState(6500);
  const [additionalCharges, setAdditionalCharges] = useState(500);
  const [discount, setDiscount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(5);

  const canCreate = user ? canPerform(permissions, user.role, 'create') : false;
  const canApprove = user ? canPerform(permissions, user.role, 'approve') : false;

  const liveTotal = calculateQuotationTotal(baseAmount, additionalCharges, discount, taxPercent);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!journeySummary.trim()) return;
    const cust = customers.find((c) => c.id === customerId) ?? customers[0];
    const nextNum = `TIC-QT-2026-${String(44 + quotations.length).padStart(3, '0')}`;
    const item: PortalQuotation = {
      id: `qt-${Date.now()}`,
      quotationNumber: nextNum,
      customerId: cust.id,
      customerName: cust.name,
      vehicleLabel,
      journeySummary: journeySummary.trim(),
      travelDate,
      baseAmount: Number(baseAmount) || 0,
      additionalCharges: Number(additionalCharges) || 0,
      discount: Number(discount) || 0,
      taxPercent: Number(taxPercent) || 0,
      totalAmount: liveTotal,
      status: canApprove ? 'Draft' : 'Pending Approval',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setQuotations((prev) => [item, ...prev]);
    logActivity('Created Quotation', 'Quotations', `${nextNum} for ${cust.name}`);
    notify('Quotation created', `${nextNum} totaling ${formatINR(liveTotal)}.`);
    setCreateOpen(false);
    setJourneySummary('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Quotations</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Prepare structured travel estimates with approval workflow and printable previews.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
          >
            <Plus className="h-4 w-4" /> New Quotation
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Quote #</th>
                <th className="px-4 py-3 text-left font-semibold">Customer</th>
                <th className="px-4 py-3 text-left font-semibold">Journey & Vehicle</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {quotations.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                    {q.quotationNumber}
                    <div className="font-sans font-normal text-slate-500 text-[11px] tabular-nums">{q.createdAt}</div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{q.customerName}</td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-800">{q.journeySummary}</div>
                    <div className="text-slate-500">{q.vehicleLabel} · Travel {q.travelDate}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {canApprove ? (
                      <select
                        value={q.status}
                        onChange={(e) => {
                          const next = e.target.value as QuotationStatus;
                          setQuotations((prev) =>
                            prev.map((item) => (item.id === q.id ? { ...item, status: next } : item))
                          );
                          notify('Quotation updated', `${q.quotationNumber} -> ${next}`);
                        }}
                        className="h-8 rounded-sm border border-slate-300 bg-white px-2 text-xs"
                      >
                        {QUOTE_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    ) : (
                      <StatusText status={q.status} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {formatINR(q.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPreview(q)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]"
                    >
                      <Printer className="h-3.5 w-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Quotation Modal */}
      <PortalModal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Travel Quotation" maxWidthClass="max-w-xl">
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Customer</label>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5">
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Vehicle Class</label>
              <input value={vehicleLabel} onChange={(e) => setVehicleLabel(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Journey Summary *</label>
              <input required value={journeySummary} onChange={(e) => setJourneySummary(e.target.value)} placeholder="e.g. Varanasi – Ayodhya – Prayagraj (3D/2N)" className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Travel Date</label>
              <input type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Base Fare (INR)</label>
              <input type="number" min={0} value={baseAmount} onChange={(e) => setBaseAmount(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Additional Charges (INR)</label>
              <input type="number" min={0} value={additionalCharges} onChange={(e) => setAdditionalCharges(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Discount (INR)</label>
              <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">GST / Tax (%)</label>
              <input type="number" min={0} value={taxPercent} onChange={(e) => setTaxPercent(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-sm px-3 py-2 flex items-center justify-between">
              <span className="font-semibold text-slate-600">Estimated Total</span>
              <span className="text-base font-bold text-[#0B1D35] tabular-nums">{formatINR(liveTotal)}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Save Quotation</button>
          </div>
        </form>
      </PortalModal>

      {/* Printable Quotation Preview */}
      <PortalModal open={Boolean(preview)} onClose={() => setPreview(null)} title="Quotation Preview" maxWidthClass="max-w-2xl">
        {preview && (
          <div className="space-y-5 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <PortalBrandLogo className="h-12 w-12" />
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0B1D35]">TRAVEL INFO CENTRE</h3>
                  <p className="text-[11px] text-slate-500">Varanasi, Uttar Pradesh · ticvns@gmail.com</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Travel Quotation</p>
                <p className="font-mono font-bold text-[#102C52] text-sm">{preview.quotationNumber}</p>
                <p className="text-slate-500 tabular-nums">Date: {preview.createdAt}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] uppercase text-slate-400">Prepared For</p>
                <p className="font-semibold text-sm text-slate-900 mt-0.5">{preview.customerName}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase text-slate-400">Travel Schedule</p>
                <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">{preview.travelDate}</p>
                <p className="text-slate-500">{preview.vehicleLabel}</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-sm p-3">
              <p className="text-[10px] uppercase text-slate-400">Itinerary Summary</p>
              <p className="font-medium text-slate-800 mt-1">{preview.journeySummary}</p>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-1.5">
              <div className="flex justify-between"><span>Base Tariff</span><span className="tabular-nums">{formatINR(preview.baseAmount)}</span></div>
              <div className="flex justify-between"><span>Additional Charges</span><span className="tabular-nums">{formatINR(preview.additionalCharges)}</span></div>
              <div className="flex justify-between"><span>Discount</span><span className="tabular-nums text-emerald-700">- {formatINR(preview.discount)}</span></div>
              <div className="flex justify-between"><span>Tax ({preview.taxPercent}%)</span><span className="tabular-nums">Included</span></div>
              <div className="flex justify-between pt-2 border-t border-slate-300 text-sm font-bold text-[#0B1D35]">
                <span>Total Quoted Amount</span>
                <span className="tabular-nums">{formatINR(preview.totalAmount)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 print:hidden pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold"
              >
                <Printer className="h-4 w-4" /> Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </PortalModal>
    </div>
  );
}
