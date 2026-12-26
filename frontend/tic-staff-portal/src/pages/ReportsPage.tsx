import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  ANALYTICS_EMPLOYEE_ACTIVITY,
  ANALYTICS_MONTHLY_REVENUE,
  ANALYTICS_VEHICLE_UTILIZATION,
} from '../data/mockData';
import { exportRowsToCsv } from '../lib/api';
import { formatINR } from '../lib/calculations';

const REPORT_TABS = [
  'Revenue',
  'Monthly Bookings',
  'Customers',
  'Vehicle Utilization',
  'Drivers',
  'Corporate',
  'Outstanding Payments',
  'Employee Performance',
] as const;

type ReportTab = (typeof REPORT_TABS)[number];

export function ReportsPage() {
  const { customers, drivers, corporateClients, invoices, notify } = usePortal();
  const [tab, setTab] = useState<ReportTab>('Revenue');
  const hasReportData = tab === 'Revenue' || tab === 'Monthly Bookings'
    ? ANALYTICS_MONTHLY_REVENUE.length > 0
    : tab === 'Customers'
      ? customers.length > 0
      : tab === 'Vehicle Utilization'
        ? ANALYTICS_VEHICLE_UTILIZATION.length > 0
        : tab === 'Drivers'
          ? drivers.length > 0
          : tab === 'Corporate'
            ? corporateClients.length > 0
            : tab === 'Outstanding Payments'
              ? invoices.length > 0
              : ANALYTICS_EMPLOYEE_ACTIVITY.length > 0;

  const handleExportCsv = () => {
    if (tab === 'Revenue' || tab === 'Monthly Bookings') {
      exportRowsToCsv(
        `tic-${tab.toLowerCase().replace(/\s+/g, '-')}.csv`,
        ['Month', 'Revenue INR', 'Bookings'],
        ANALYTICS_MONTHLY_REVENUE.map((r) => [r.month, r.revenue, r.bookings])
      );
    } else if (tab === 'Customers') {
      exportRowsToCsv(
        'tic-customers.csv',
        ['Name', 'Type', 'City', 'Trips', 'Outstanding INR'],
        customers.map((c) => [c.name, c.type, c.city, c.totalTrips, c.outstandingBalance])
      );
    } else if (tab === 'Vehicle Utilization') {
      exportRowsToCsv(
        'tic-vehicle-utilization.csv',
        ['Vehicle', 'Utilization %'],
        ANALYTICS_VEHICLE_UTILIZATION.map((v) => [v.vehicle, v.percent])
      );
    } else if (tab === 'Drivers') {
      exportRowsToCsv(
        'tic-drivers.csv',
        ['Employee ID', 'Name', 'Availability', 'Total Trips', 'Rating'],
        drivers.map((d) => [d.employeeId, d.name, d.availability, d.totalTrips, d.rating])
      );
    } else if (tab === 'Corporate') {
      exportRowsToCsv(
        'tic-corporate.csv',
        ['Company', 'Contact', 'Monthly Billing INR', 'Outstanding INR', 'Status'],
        corporateClients.map((c) => [c.companyName, c.contactPerson, c.monthlyBilling, c.outstandingBalance, c.contractStatus])
      );
    } else if (tab === 'Outstanding Payments') {
      exportRowsToCsv(
        'tic-outstanding-payments.csv',
        ['Bill #', 'Customer', 'Total INR', 'Advance INR', 'Remaining INR', 'Status'],
        invoices.map((i) => [i.billNumber, i.customerName, i.totalAmount, i.advanceReceived, i.remainingBalance, i.paymentStatus])
      );
    } else {
      exportRowsToCsv(
        'tic-employee-performance.csv',
        ['Employee', 'Bookings', 'Enquiries'],
        ANALYTICS_EMPLOYEE_ACTIVITY.map((e) => [e.employee, e.bookings, e.enquiries])
      );
    }
    notify('CSV exported', `Downloaded ${tab} report.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Reports & Exports</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Reports include recorded business data only.
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!hasReportData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!hasReportData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-sm border border-slate-300 bg-white text-[#102C52] hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Scrollable Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 print:hidden">
        {REPORT_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-xs font-semibold rounded-sm border whitespace-nowrap ${
              tab === t
                ? 'bg-[#102C52] border-[#102C52] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-sm p-5 space-y-5">
        <h2 className="text-sm font-bold text-[#0B1D35]">{tab} Report</h2>
        {!hasReportData && <p className="text-sm text-slate-500">No records available for this report yet.</p>}

        {(tab === 'Revenue' || tab === 'Monthly Bookings') && (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ANALYTICS_MONTHLY_REVENUE}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => (tab === 'Revenue' ? formatINR(Number(val)) : val)} />
                <Bar dataKey={tab === 'Revenue' ? 'revenue' : 'bookings'} fill={tab === 'Revenue' ? '#102C52' : '#C8A65D'} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {tab === 'Vehicle Utilization' && (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ANALYTICS_VEHICLE_UTILIZATION}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="vehicle" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => `${val}%`} />
                <Bar dataKey="percent" fill="#2E5B88" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {tab === 'Outstanding Payments' && (
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2 text-left">Invoice</th>
                <th className="px-3 py-2 text-left">Customer</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-right">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.filter((i) => i.remainingBalance > 0).map((i) => (
                <tr key={i.id}>
                  <td className="px-3 py-2.5 font-mono font-semibold text-[#102C52]">{i.billNumber}</td>
                  <td className="px-3 py-2.5">{i.customerName}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatINR(i.totalAmount)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-bold text-amber-800">{formatINR(i.remainingBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {(tab === 'Customers' || tab === 'Drivers' || tab === 'Corporate' || tab === 'Employee Performance') && (
          <p className="text-xs text-slate-600">
            Click <strong>Export CSV</strong> above to download the full tabular {tab.toLowerCase()} dataset for spreadsheet analysis.
          </p>
        )}
      </div>
    </div>
  );
}
