import type { BillingMode, PortalBooking, PortalInvoice, PortalRole, RolePermissionMatrix } from '../types';

export interface InvoiceMathInput {
  billingMode: BillingMode;
  fixedRate: number;
  startingKm: number;
  endingKm: number;
  minimumKm: number;
  ratePerKm: number;
  driverAllowance: number;
  toll: number;
  parking: number;
  additionalCharges: number;
  discount: number;
  taxPercent: number;
  advanceReceived: number;
}

export interface InvoiceMathResult {
  totalKm: number;
  billableKm: number;
  distanceCharge: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  remainingBalance: number;
}

export function calculateInvoiceTotals(input: InvoiceMathInput): InvoiceMathResult {
  const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const rawKm = Math.max(0, safe(input.endingKm) - safe(input.startingKm));
  const billableKm =
    input.billingMode === 'minimum-km'
      ? Math.max(rawKm, safe(input.minimumKm))
      : rawKm;

  let distanceCharge = 0;
  if (input.billingMode === 'fixed') {
    distanceCharge = safe(input.fixedRate);
  } else {
    distanceCharge = billableKm * safe(input.ratePerKm);
  }

  const extras =
    safe(input.driverAllowance) +
    safe(input.toll) +
    safe(input.parking) +
    safe(input.additionalCharges);

  const grossBeforeDiscount = distanceCharge + extras;
  const discountApplied = Math.min(safe(input.discount), grossBeforeDiscount);
  const subtotal = Math.round((grossBeforeDiscount - discountApplied) * 100) / 100;
  const taxAmount = Math.round(subtotal * (safe(input.taxPercent) / 100) * 100) / 100;
  const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;
  const remainingBalance = Math.max(
    0,
    Math.round((totalAmount - safe(input.advanceReceived)) * 100) / 100
  );

  return {
    totalKm: rawKm,
    billableKm,
    distanceCharge: Math.round(distanceCharge * 100) / 100,
    subtotal,
    taxAmount,
    totalAmount,
    remainingBalance,
  };
}

export function calculateQuotationTotal(
  baseAmount: number,
  additionalCharges: number,
  discount: number,
  taxPercent: number
): number {
  const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const gross = safe(baseAmount) + safe(additionalCharges);
  const net = Math.max(0, gross - Math.min(safe(discount), gross));
  const tax = net * (safe(taxPercent) / 100);
  return Math.round((net + tax) * 100) / 100;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function maskPhoneNumber(phone: string, canViewFull: boolean): string {
  if (canViewFull) return phone;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '••••••';
  return `••••••${digits.slice(-4)}`;
}

export function getDashboardRouteForRole(role: PortalRole): string {
  if (role === 'super-admin') return '/staff/super-admin/dashboard';
  if (role === 'employee') return '/staff/employee/dashboard';
  return '/staff/admin/dashboard';
}

export function detectTripConflicts(bookings: PortalBooking[]): Set<string> {
  const active = bookings.filter((b) =>
    ['Confirmed', 'In Progress', 'Pending'].includes(b.status)
  );
  const conflicts = new Set<string>();

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (a.travelDate !== b.travelDate) continue;
      const sameVehicle = Boolean(a.vehicleId && b.vehicleId && a.vehicleId === b.vehicleId);
      const sameDriver = Boolean(a.driverId && b.driverId && a.driverId === b.driverId);
      if (sameVehicle || sameDriver) {
        conflicts.add(a.id);
        conflicts.add(b.id);
      }
    }
  }
  return conflicts;
}

/**
 * Customer-facing invoice DTO explicitly strips customer mobile number,
 * driver name, and driver mobile number per Travel Info Centre billing policy.
 */
export function buildCustomerFacingInvoiceSnapshot(invoice: PortalInvoice) {
  return {
    billNumber: invoice.billNumber,
    issuedDate: invoice.issuedDate,
    customerName: invoice.customerName,
    customerCompany: invoice.customerCompany,
    vehicleInfo: invoice.vehicleInfo,
    journeyDetails: invoice.journeyDetails,
    travelDate: invoice.travelDate,
    billingMode: invoice.billingMode,
    totalKm: invoice.totalKm,
    minimumKm: invoice.minimumKm,
    ratePerKm: invoice.ratePerKm,
    fixedRate: invoice.fixedRate,
    driverAllowance: invoice.driverAllowance,
    toll: invoice.toll,
    parking: invoice.parking,
    additionalCharges: invoice.additionalCharges,
    discount: invoice.discount,
    taxPercent: invoice.taxPercent,
    subtotal: invoice.subtotal,
    taxAmount: invoice.taxAmount,
    totalAmount: invoice.totalAmount,
    advanceReceived: invoice.advanceReceived,
    remainingBalance: invoice.remainingBalance,
    paymentStatus: invoice.paymentStatus,
  };
}

export function canPerform(
  matrix: RolePermissionMatrix,
  role: PortalRole,
  action: keyof RolePermissionMatrix[PortalRole]
): boolean {
  return Boolean(matrix[role]?.[action]);
}
