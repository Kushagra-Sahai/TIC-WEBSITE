import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PaymentMethod, PortalPayment } from '../types';
import { canPerform, formatINR } from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';

export function PaymentsPage() {
  const { user, permissions, payments, setPayments, invoices, setInvoices, logActivity, notify } = usePortal();
  const [open, setOpen] = useState(false);

  const openInvoices = invoices.filter((i) => i.remainingBalance > 0);
  const [invoiceId, setInvoiceId] = useState(openInvoices[0]?.id ?? invoices[0]?.id ?? '');
  const [amountPaid, setAmountPaid] = useState(5000);
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [refNote, setRefNote] = useState('');

  const canCreate = user ? canPerform(permissions, user.role, 'create') : false;

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv || amountPaid <= 0) return;

    const paid = Math.min(Number(amountPaid), inv.remainingBalance > 0 ? inv.remainingBalance : inv.totalAmount);
    const nextAdvance = inv.advanceReceived + paid;
    const nextBalance = Math.max(0, Math.round((inv.totalAmount - nextAdvance) * 100) / 100);
    const nextStatus = nextBalance <= 0 ? 'Paid' : 'Partially Paid';

    setInvoices((prev) =>
      prev.map((item) =>
        item.id === inv.id
          ? {
              ...item,
              advanceReceived: nextAdvance,
              remainingBalance: nextBalance,
              paymentStatus: nextStatus,
            }
          : item
      )
    );

    const receipt: PortalPayment = {
      id: `pay-${Date.now()}`,
      receiptNumber: `RCP-2026-${503 + payments.length}`,
      invoiceId: inv.id,
      billNumber: inv.billNumber,
      customerName: inv.customerName,
      totalAmount: inv.totalAmount,
      amountPaid: paid,
      remainingBalance: nextBalance,
      method,
      paymentDate: new Date().toISOString().slice(0, 10),
      status: nextStatus,
      referenceNote: refNote.trim() || `${method} verified locally (demo)`,
      recordedBy: user?.name ?? 'Staff',
    };

    setPayments((prev) => [receipt, ...prev]);
    logActivity('Recorded Payment', 'Payments', `${receipt.receiptNumber} (${formatINR(paid)}) on ${inv.billNumber}`);
    notify('Payment recorded', `${receipt.receiptNumber} updated invoice balance.`);
    setOpen(false);
    setRefNote('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Payments & Receipts</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Offline & bank receipts recorded after manual staff verification. No live payment gateway is connected.
          </p>
        </div>
        {canCreate && openInvoices.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setInvoiceId(openInvoices[0].id);
              setAmountPaid(openInvoices[0].remainingBalance);
              setOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
          >
            <Plus className="h-4 w-4" /> Record Verified Payment
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Receipt #</th>
                <th className="px-4 py-3 text-left font-semibold">Invoice / Customer</th>
                <th className="px-4 py-3 text-left font-semibold">Method & Reference</th>
                <th className="px-4 py-3 text-right font-semibold">Amount Paid</th>
                <th className="px-4 py-3 text-right font-semibold">Balance</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                    {p.receiptNumber}
                    <div className="font-sans font-normal text-[11px] text-slate-500 tabular-nums">{p.paymentDate}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{p.customerName}</div>
                    <div className="font-mono text-[11px] text-slate-500">{p.billNumber}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-800">{p.method}</div>
                    <div className="text-slate-500">{p.referenceNote}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-800">
                    {formatINR(p.amountPaid)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatINR(p.remainingBalance)}
                  </td>
                  <td className="px-4 py-3"><StatusText status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PortalModal
        open={open}
        onClose={() => setOpen(false)}
        title="Record Verified Payment"
        description="Updates linked invoice balance automatically in this demo session."
      >
        <form onSubmit={handleRecord} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Open Invoice</label>
            <select
              value={invoiceId}
              onChange={(e) => {
                setInvoiceId(e.target.value);
                const found = invoices.find((i) => i.id === e.target.value);
                if (found) setAmountPaid(found.remainingBalance);
              }}
              className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5"
            >
              {openInvoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.billNumber} — {i.customerName} (Due {formatINR(i.remainingBalance)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Amount Paid (INR)</label>
              <input
                type="number"
                min={1}
                value={amountPaid}
                onChange={(e) => setAmountPaid(Number(e.target.value))}
                className="w-full h-9 rounded-sm border border-slate-300 px-3"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5"
              >
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Cheque / Other">Cheque / Other</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Reference / Verification Note</label>
            <input
              value={refNote}
              onChange={(e) => setRefNote(e.target.value)}
              placeholder="e.g. NEFT / UPI transaction ref"
              className="w-full h-9 rounded-sm border border-slate-300 px-3"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Record Receipt</button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
