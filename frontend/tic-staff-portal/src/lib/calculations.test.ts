import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerFacingInvoiceSnapshot,
  calculateInvoiceTotals,
  calculateQuotationTotal,
  detectTripConflicts,
  getDashboardRouteForRole,
  maskPhoneNumber,
} from './calculations';
import type { PortalBooking, PortalInvoice } from '../types';

test('calculateInvoiceTotals handles fixed, per-km, and minimum-km billing', () => {
  const fixed = calculateInvoiceTotals({
    billingMode: 'fixed',
    fixedRate: 5000,
    startingKm: 0,
    endingKm: 0,
    minimumKm: 0,
    ratePerKm: 0,
    driverAllowance: 300,
    toll: 200,
    parking: 100,
    additionalCharges: 0,
    discount: 600,
    taxPercent: 5,
    advanceReceived: 2000,
  });
  assert.equal(fixed.subtotal, 5000);
  assert.equal(fixed.taxAmount, 250);
  assert.equal(fixed.totalAmount, 5250);
  assert.equal(fixed.remainingBalance, 3250);

  const perKm = calculateInvoiceTotals({
    billingMode: 'per-km',
    fixedRate: 0,
    startingKm: 1000,
    endingKm: 1300,
    minimumKm: 0,
    ratePerKm: 16,
    driverAllowance: 400,
    toll: 0,
    parking: 0,
    additionalCharges: 0,
    discount: 0,
    taxPercent: 5,
    advanceReceived: 1000,
  });
  assert.equal(perKm.totalKm, 300);
  assert.equal(perKm.distanceCharge, 4800);
  assert.equal(perKm.subtotal, 5200);
  assert.equal(perKm.totalAmount, 5460);
  assert.equal(perKm.remainingBalance, 4460);

  const minKm = calculateInvoiceTotals({
    billingMode: 'minimum-km',
    fixedRate: 0,
    startingKm: 500,
    endingKm: 620,
    minimumKm: 250,
    ratePerKm: 14,
    driverAllowance: 0,
    toll: 0,
    parking: 0,
    additionalCharges: 0,
    discount: 0,
    taxPercent: 0,
    advanceReceived: 0,
  });
  assert.equal(minKm.totalKm, 120);
  assert.equal(minKm.billableKm, 250);
  assert.equal(minKm.totalAmount, 3500);
});

test('calculateQuotationTotal clamps discount and applies tax cleanly', () => {
  assert.equal(calculateQuotationTotal(10000, 2000, 2000, 5), 10500);
  assert.equal(calculateQuotationTotal(5000, 0, 99999, 18), 0);
});

test('getDashboardRouteForRole returns exact role dashboards', () => {
  assert.equal(getDashboardRouteForRole('super-admin'), '/staff/super-admin/dashboard');
  assert.equal(getDashboardRouteForRole('admin'), '/staff/admin/dashboard');
  assert.equal(getDashboardRouteForRole('employee'), '/staff/employee/dashboard');
});

test('maskPhoneNumber masks phone when view permission is restricted', () => {
  assert.equal(maskPhoneNumber('9795903030', true), '9795903030');
  assert.equal(maskPhoneNumber('9795903030', false), '••••••3030');
});

test('detectTripConflicts flags double-booked vehicle or driver on same day', () => {
  const sample: PortalBooking[] = [
    {
      id: 'b1',
      reference: 'TIC-1',
      customerId: 'c1',
      customerName: 'A',
      customerPhone: '111',
      serviceCategory: 'Outstation',
      pickup: 'Varanasi',
      destination: 'Ayodhya',
      travelDate: '2026-12-28',
      pickupTime: '06:00',
      passengers: 4,
      vehicleId: 'v1',
      driverId: 'd1',
      assignedEmployeeId: 'u1',
      assignedEmployeeName: 'Emp',
      quotedFare: 5000,
      status: 'Confirmed',
      notes: '',
      history: [],
    },
    {
      id: 'b2',
      reference: 'TIC-2',
      customerId: 'c2',
      customerName: 'B',
      customerPhone: '222',
      serviceCategory: 'Local',
      pickup: 'VNS',
      destination: 'City',
      travelDate: '2026-12-28',
      pickupTime: '09:00',
      passengers: 3,
      vehicleId: 'v1',
      driverId: 'd2',
      assignedEmployeeId: 'u1',
      assignedEmployeeName: 'Emp',
      quotedFare: 2000,
      status: 'Confirmed',
      notes: '',
      history: [],
    },
  ];
  const conflicts = detectTripConflicts(sample);
  assert.equal(conflicts.has('b1'), true);
  assert.equal(conflicts.has('b2'), true);
});

test('buildCustomerFacingInvoiceSnapshot omits customer phone and driver details', () => {
  const inv: PortalInvoice = {
    id: 'i1',
    billNumber: 'TIC/2026/001',
    customerId: 'c1',
    customerName: 'Ramesh Gupta',
    customerCompany: 'Kashi Exports',
    vehicleInfo: 'UP65 AB 1234 · Innova Crysta',
    journeyDetails: 'Varanasi to Ayodhya',
    travelDate: '2026-12-28',
    billingMode: 'fixed',
    fixedRate: 8000,
    startingKm: 0,
    endingKm: 0,
    totalKm: 0,
    minimumKm: 0,
    ratePerKm: 0,
    driverAllowance: 0,
    toll: 0,
    parking: 0,
    additionalCharges: 0,
    discount: 0,
    taxPercent: 5,
    subtotal: 8000,
    taxAmount: 400,
    totalAmount: 8400,
    advanceReceived: 2000,
    remainingBalance: 6400,
    paymentStatus: 'Partially Paid',
    issuedDate: '2026-12-25',
  };
  const snap = buildCustomerFacingInvoiceSnapshot(inv) as Record<string, unknown>;
  assert.equal('customerPhone' in snap, false);
  assert.equal('driverName' in snap, false);
  assert.equal('driverPhone' in snap, false);
});
