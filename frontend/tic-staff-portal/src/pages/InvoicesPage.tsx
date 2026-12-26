import React, { useMemo, useState } from 'react';
import { Plus, Printer, ShieldCheck } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { BillingMode, PortalInvoice } from '../types';
import {
  buildCustomerFacingInvoiceSnapshot,
  calculateInvoiceTotals,
  canPerform,
  formatINR,
} from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';
import { PortalBrandLogo } from '../components/PortalBrandLogo';

export function InvoicesPage() {
  const { user, permissions, invoices, setInvoices, customers, logActivity, notify } = usePortal();
  const [createOpen, setCreateOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<PortalInvoice | null>(null);

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? '');
  const [vehicleInfo, setVehicleInfo] = useState('UP65 AT 8820 · SUV Class (AC)');
  const [journeyDetails, setJourneyDetails] = useState('');
  const [travelDate, setTravelDate] = useState('2026-12-26');
  const [billingMode, setBillingMode] = useState<BillingMode>('per-km');
  const [fixedRate, setFixedRate] = useState(6500);
  const [startingKm, setStartingKm] = useState(12400);
  const [endingKm, setEndingKm] = useState(12710);
  const [minimumKm, setMinimumKm] = useState(250);
  const [ratePerKm, setRatePerKm] = useState(18);
  const [driverAllowance, setDriverAllowance] = useState(400);
  const [toll, setToll] = useState(320);
  const [parking, setParking] = useState(120);
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [taxPercent, setTaxPercent] = useState(5);
  const [advanceReceived, setAdvanceReceived] = useState(1000);

  const canCreate = user ? canPerform(permissions, user.role, 'create') : false;

  const liveMath = useMemo(
    () =>
      calculateInvoiceTotals({
        billingMode,
        fixedRate,
        startingKm,
        endingKm,
        minimumKm,
        ratePerKm,
        driverAllowance,
        toll,
        parking,
        additionalCharges,
        discount,
        taxPercent,
        advanceReceived,
      }),
    [
      billingMode,
      fixedRate,
      startingKm,
      endingKm,
      minimumKm,
      ratePerKm,
      driverAllowance,
      toll,
      parking,
      additionalCharges,
      discount,
      taxPercent,
      advanceReceived,
    ]
  );

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!journeyDetails.trim()) return;
    const cust = customers.find((c) => c.id === customerId) ?? customers[0];
    const billNumber = `TIC/2026/${1044 + invoices.length}`;
    const paymentStatus: PortalInvoice['paymentStatus'] =
      liveMath.remainingBalance <= 0
        ? 'Paid'
        : advanceReceived > 0
        ? 'Partially Paid'
        : 'Pending';

    const created: PortalInvoice = {
      id: `inv-${Date.now()}`,
      billNumber,
      customerId: cust.id,
      customerName: cust.name,
      customerCompany: cust.companyName,
      vehicleInfo: vehicleInfo.trim(),
      journeyDetails: journeyDetails.trim(),
      travelDate,
      billingMode,
      fixedRate: Number(fixedRate) || 0,
      startingKm: Number(startingKm) || 0,
      endingKm: Number(endingKm) || 0,
      totalKm: liveMath.totalKm,
      minimumKm: Number(minimumKm) || 0,
      ratePerKm: Number(ratePerKm) || 0,
      driverAllowance: Number(driverAllowance) || 0,
      toll: Number(toll) || 0,
      parking: Number(parking) || 0,
      additionalCharges: Number(additionalCharges) || 0,
      discount: Number(discount) || 0,
      taxPercent: Number(taxPercent) || 0,
      subtotal: liveMath.subtotal,
      taxAmount: liveMath.taxAmount,
      totalAmount: liveMath.totalAmount,
      advanceReceived: Number(advanceReceived) || 0,
      remainingBalance: liveMath.remainingBalance,
      paymentStatus,
      issuedDate: new Date().toISOString().slice(0, 10),
    };

    setInvoices((prev) => [created, ...prev]);
    logActivity('Generated Invoice', 'Invoices', `${billNumber} for ${cust.name}`);
    notify('Invoice created', `${billNumber} — Total ${formatINR(created.totalAmount)}.`);
    setCreateOpen(false);
    setJourneyDetails('');
    setPreviewInvoice(created);
  };

  // Strictly sanitized DTO for customer-facing print preview (NO customerPhone, NO driverName, NO driverPhone).
  const safeSnapshot = previewInvoice
    ? buildCustomerFacingInvoiceSnapshot(previewInvoice)
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Invoices & Billing</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Supports fixed tariff, per-km, and minimum-km billing with automatic balance calculation.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
          >
            <Plus className="h-4 w-4" /> Create Invoice
          </button>
        )}
      </div>

      {/* Privacy policy note */}
      <div className="flex items-start gap-2.5 bg-white border border-slate-200 rounded-sm px-4 py-3 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
        <span>
          <strong>Invoice Privacy Policy:</strong> Customer-facing and printable invoices intentionally omit the customer's mobile number, driver's name, and driver's mobile number.
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Bill #</th>
                <th className="px-4 py-3 text-left font-semibold">Customer</th>
                <th className="px-4 py-3 text-left font-semibold">Mode / Journey</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">Balance</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                    {inv.billNumber}
                    <div className="font-sans font-normal text-[11px] text-slate-500 tabular-nums">
                      Issued {inv.issuedDate}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{inv.customerName}</div>
                    {inv.customerCompany && (
                      <div className="text-xs text-slate-500">{inv.customerCompany}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-800">{inv.journeyDetails}</div>
                    <div className="text-slate-500 capitalize">
                      {inv.billingMode.replace('-', ' ')} billing · {inv.travelDate}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatINR(inv.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-amber-800">
                    {formatINR(inv.remainingBalance)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusText status={inv.paymentStatus} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPreviewInvoice(inv)}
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

      {/* Create Invoice Modal */}
      <PortalModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate Travel Invoice"
        description="Calculate fixed, per-km, or minimum-km trip charges accurately."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4 text-xs">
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
              <label className="block font-semibold mb-1">Travel Date</label>
              <input type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Vehicle Info (shown on invoice)</label>
              <input value={vehicleInfo} onChange={(e) => setVehicleInfo(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Journey Details *</label>
              <input required value={journeyDetails} onChange={(e) => setJourneyDetails(e.target.value)} placeholder="e.g. Varanasi – Ayodhya Round Trip" className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <label className="block font-semibold mb-2">Billing Mode</label>
            <div className="grid grid-cols-3 gap-2">
              {(['fixed', 'per-km', 'minimum-km'] as BillingMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setBillingMode(mode)}
                  className={`py-2 px-3 rounded-sm border text-xs font-semibold capitalize ${
                    billingMode === mode
                      ? 'bg-[#102C52] border-[#102C52] text-white'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  {mode.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {billingMode === 'fixed' ? (
              <div>
                <label className="block font-semibold mb-1">Fixed Tariff (INR)</label>
                <input type="number" min={0} value={fixedRate} onChange={(e) => setFixedRate(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
              </div>
            ) : (
              <>
                <div>
                  <label className="block font-semibold mb-1">Starting KM</label>
                  <input type="number" min={0} value={startingKm} onChange={(e) => setStartingKm(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Ending KM</label>
                  <input type="number" min={0} value={endingKm} onChange={(e) => setEndingKm(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
                </div>
                {billingMode === 'minimum-km' && (
                  <div>
                    <label className="block font-semibold mb-1">Minimum KM</label>
                    <input type="number" min={0} value={minimumKm} onChange={(e) => setMinimumKm(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
                  </div>
                )}
                <div>
                  <label className="block font-semibold mb-1">Rate / KM (INR)</label>
                  <input type="number" min={0} value={ratePerKm} onChange={(e) => setRatePerKm(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
                </div>
              </>
            )}
            <div>
              <label className="block font-semibold mb-1">Driver Allowance</label>
              <input type="number" min={0} value={driverAllowance} onChange={(e) => setDriverAllowance(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Toll Charges</label>
              <input type="number" min={0} value={toll} onChange={(e) => setToll(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Parking</label>
              <input type="number" min={0} value={parking} onChange={(e) => setParking(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Additional Charges</label>
              <input type="number" min={0} value={additionalCharges} onChange={(e) => setAdditionalCharges(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Discount</label>
              <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">GST (%)</label>
              <input type="number" min={0} value={taxPercent} onChange={(e) => setTaxPercent(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Advance Received</label>
              <input type="number" min={0} value={advanceReceived} onChange={(e) => setAdvanceReceived(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
          </div>

          {/* Live Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-sm p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-slate-500">Billable KM</span>
              <p className="font-bold text-slate-900 tabular-nums">{liveMath.billableKm} km</p>
            </div>
            <div>
              <span className="text-slate-500">Subtotal</span>
              <p className="font-bold text-slate-900 tabular-nums">{formatINR(liveMath.subtotal)}</p>
            </div>
            <div>
              <span className="text-slate-500">Grand Total</span>
              <p className="font-bold text-[#0B1D35] tabular-nums">{formatINR(liveMath.totalAmount)}</p>
            </div>
            <div>
              <span className="text-slate-500">Remaining Balance</span>
              <p className="font-bold text-amber-800 tabular-nums">{formatINR(liveMath.remainingBalance)}</p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Generate Invoice</button>
          </div>
        </form>
      </PortalModal>

      {/* Customer-Facing Printable Invoice Modal */}
      <PortalModal
        open={Boolean(safeSnapshot)}
        onClose={() => setPreviewInvoice(null)}
        title="Customer-Facing Invoice"
        description="Privacy verified: omits customer phone, driver name, and driver phone."
        maxWidthClass="max-w-2xl"
      >
        {safeSnapshot && (
          <div data-testid="printable-invoice" className="space-y-5 text-xs text-slate-800">
            <div className="flex items-start justify-between border-b border-slate-300 pb-4">
              <div className="flex items-center gap-3.5">
                <PortalBrandLogo className="h-14 w-14" />
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#0B1D35] leading-none">
                    TRAVEL INFO CENTRE
                  </h3>
                  <p className="text-[11px] text-[#C8A65D] font-semibold mt-1">
                    Varanasi, Uttar Pradesh, India
                  </p>
                  <p className="text-[11px] text-slate-500">
                    0542-4543026 · 9795903030 · ticvns@gmail.com
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-[0.14em] text-slate-400 font-semibold">
                  Tax Invoice
                </p>
                <p className="font-mono text-sm font-bold text-[#102C52] mt-0.5">
                  {safeSnapshot.billNumber}
                </p>
                <p className="text-slate-500 tabular-nums mt-0.5">
                  Issued: {safeSnapshot.issuedDate}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Billed To
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {safeSnapshot.customerName}
                </p>
                {safeSnapshot.customerCompany && (
                  <p className="text-slate-600">{safeSnapshot.customerCompany}</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Travel Particulars
                </p>
                <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {safeSnapshot.travelDate}
                </p>
                <p className="text-slate-600">{safeSnapshot.vehicleInfo}</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-sm p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                Journey Description
              </p>
              <p className="font-medium text-slate-900 mt-1">{safeSnapshot.journeyDetails}</p>
              {safeSnapshot.billingMode !== 'fixed' && (
                <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                  Mode: {safeSnapshot.billingMode.replace('-', ' ')} · Total Distance: {safeSnapshot.totalKm} km
                  {safeSnapshot.billingMode === 'minimum-km' ? ` (Min ${safeSnapshot.minimumKm} km)` : ''} @ ₹{safeSnapshot.ratePerKm}/km
                </p>
              )}
            </div>

            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Charge Item</th>
                  <th className="px-3 py-2 text-right font-semibold">Amount (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">
                    {safeSnapshot.billingMode === 'fixed'
                      ? 'Fixed Vehicle Tariff'
                      : `Distance Charge (${safeSnapshot.billingMode === 'minimum-km' ? Math.max(safeSnapshot.totalKm, safeSnapshot.minimumKm) : safeSnapshot.totalKm} km)`}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatINR(
                      safeSnapshot.billingMode === 'fixed'
                        ? safeSnapshot.fixedRate
                        : (safeSnapshot.billingMode === 'minimum-km'
                            ? Math.max(safeSnapshot.totalKm, safeSnapshot.minimumKm)
                            : safeSnapshot.totalKm) * safeSnapshot.ratePerKm
                    )}
                  </td>
                </tr>
                {safeSnapshot.driverAllowance > 0 && (
                  <tr>
                    <td className="px-3 py-2">Driver Allowance</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(safeSnapshot.driverAllowance)}</td>
                  </tr>
                )}
                {safeSnapshot.toll > 0 && (
                  <tr>
                    <td className="px-3 py-2">Toll Charges</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(safeSnapshot.toll)}</td>
                  </tr>
                )}
                {safeSnapshot.parking > 0 && (
                  <tr>
                    <td className="px-3 py-2">Parking Charges</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(safeSnapshot.parking)}</td>
                  </tr>
                )}
                {safeSnapshot.additionalCharges > 0 && (
                  <tr>
                    <td className="px-3 py-2">Additional Charges</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(safeSnapshot.additionalCharges)}</td>
                  </tr>
                )}
                {safeSnapshot.discount > 0 && (
                  <tr>
                    <td className="px-3 py-2 text-emerald-700">Discount</td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-700">- {formatINR(safeSnapshot.discount)}</td>
                  </tr>
                )}
                <tr>
                  <td className="px-3 py-2 font-medium">Subtotal</td>
                  <td className="px-3 py-2 text-right tabular-nums font-medium">{formatINR(safeSnapshot.subtotal)}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">GST ({safeSnapshot.taxPercent}%)</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatINR(safeSnapshot.taxAmount)}</td>
                </tr>
                <tr className="bg-slate-50 font-bold text-[#0B1D35]">
                  <td className="px-3 py-2.5">Grand Total</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(safeSnapshot.totalAmount)}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 text-emerald-800">Advance Received</td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-800">{formatINR(safeSnapshot.advanceReceived)}</td>
                </tr>
                <tr className="font-bold text-amber-900">
                  <td className="px-3 py-2">Remaining Balance Due</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatINR(safeSnapshot.remainingBalance)}</td>
                </tr>
              </tbody>
            </table>

            <div className="flex items-center justify-between pt-2 text-[11px] text-slate-500">
              <span>Status: <strong>{safeSnapshot.paymentStatus}</strong> · Sample Demo Invoice</span>
              <button
                type="button"
                onClick={() => window.print()}
                className="print:hidden inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold"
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
