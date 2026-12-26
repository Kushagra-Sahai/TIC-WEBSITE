import React from 'react';

const TONE_MAP: Record<string, string> = {
  Confirmed: 'text-emerald-700',
  Completed: 'text-emerald-700',
  Paid: 'text-emerald-700',
  Accepted: 'text-emerald-700',
  Available: 'text-emerald-700',
  Active: 'text-emerald-700',
  Healthy: 'text-emerald-700',
  Operational: 'text-emerald-700',
  Published: 'text-emerald-700',
  Converted: 'text-emerald-700',

  Pending: 'text-amber-700',
  'Pending Approval': 'text-amber-700',
  'Partially Paid': 'text-amber-700',
  'Follow-Up': 'text-amber-700',
  Maintenance: 'text-amber-700',
  'Renewal Due': 'text-amber-700',
  Warning: 'text-amber-700',
  'On Leave': 'text-amber-700',
  Contacted: 'text-[#102C52]',

  New: 'text-sky-700',
  Assigned: 'text-sky-700',
  Sent: 'text-sky-700',
  Quoted: 'text-sky-700',
  'Quotation Sent': 'text-sky-700',
  'In Progress': 'text-[#102C52]',
  'On Trip': 'text-[#102C52]',
  'On Duty': 'text-[#102C52]',

  Cancelled: 'text-red-700',
  Rejected: 'text-red-700',
  Expired: 'text-slate-500',
  Refunded: 'text-red-700',
  Inactive: 'text-slate-500',
  Draft: 'text-slate-500',
  Closed: 'text-slate-500',
  Paused: 'text-slate-500',
};

export function StatusText({ status }: { status: string }) {
  const tone = TONE_MAP[status] ?? 'text-[#1E293B]';
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${tone}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
