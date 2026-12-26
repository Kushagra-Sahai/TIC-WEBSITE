export type PortalRole =
  | 'super-admin'
  | 'admin'
  | 'booking-manager'
  | 'accounts-manager'
  | 'fleet-manager'
  | 'employee';

export type PermissionAction =
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'approve'
  | 'assign'
  | 'export';

export type PermissionModule =
  | 'dashboard'
  | 'bookings'
  | 'customers'
  | 'vehicles'
  | 'drivers'
  | 'enquiries'
  | 'quotations'
  | 'invoices'
  | 'payments'
  | 'packages'
  | 'destinations'
  | 'corporate'
  | 'calendar'
  | 'reports'
  | 'content'
  | 'employees'
  | 'permissions'
  | 'system';

export type RolePermissionMatrix = Record<PortalRole, Record<PermissionAction, boolean>>;

export type BookingStatus =
  | 'New'
  | 'Pending'
  | 'Contacted'
  | 'Quotation Sent'
  | 'Confirmed'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled';

export type EnquiryStatus = 'New' | 'Assigned' | 'Follow-Up' | 'Quoted' | 'Converted' | 'Closed';

export type QuotationStatus = 'Draft' | 'Pending Approval' | 'Sent' | 'Accepted' | 'Rejected' | 'Expired';

export type PaymentStatus = 'Pending' | 'Partially Paid' | 'Paid' | 'Refunded';

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque / Other';

export type BillingMode = 'fixed' | 'per-km' | 'minimum-km';

export interface StaffUser {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  role: PortalRole;
  roleLabel: string;
  active: boolean;
  joinedDate: string;
  lastLogin: string;
  shift: string;
  assignedCount?: number;
  passwordDemo: string; // Frontend demo authentication only; never store plaintext passwords in production.
}

export interface BookingHistoryEntry {
  timestamp: string;
  actor: string;
  action: string;
}

export interface PortalBooking {
  id: string;
  reference: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceCategory: string;
  pickup: string;
  destination: string;
  travelDate: string;
  returnDate?: string;
  pickupTime: string;
  passengers: number;
  vehicleId?: string;
  vehicleName?: string;
  driverId?: string;
  driverName?: string;
  assignedEmployeeId: string;
  assignedEmployeeName: string;
  quotedFare: number;
  status: BookingStatus;
  notes: string;
  history: BookingHistoryEntry[];
}

export interface PortalCustomer {
  id: string;
  name: string;
  companyName?: string;
  email: string;
  phone: string;
  city: string;
  type: 'Individual' | 'Corporate' | 'Pilgrimage Group';
  totalTrips: number;
  outstandingBalance: number;
  notes: string;
  lastTravelDate: string;
}

export interface PortalVehicle {
  id: string;
  registrationNumber: string;
  model: string;
  category: string;
  passengers: number;
  luggage: string;
  ac: boolean;
  amenities: string[];
  rateLocal: string;
  ratePerKm: number;
  availability: 'Available' | 'On Trip' | 'Maintenance' | 'Inactive';
  maintenanceStatus: string;
  lastServiceDate: string;
  odometerKm: number;
  photoLabel: string;
}

export interface PortalDriver {
  id: string;
  employeeId: string;
  name: string;
  phone: string;
  licenceNumber: string;
  licenceExpiry: string;
  assignedVehicleId?: string;
  assignedVehicleLabel?: string;
  availability: 'Available' | 'On Duty' | 'On Leave';
  totalTrips: number;
  rating: number;
  experienceYears: number;
}

export interface PortalEnquiry {
  id: string;
  enquiryCode: string;
  customerName: string;
  phone: string;
  email: string;
  type: string;
  travelDate: string;
  destination: string;
  status: EnquiryStatus;
  assignedEmployeeId: string;
  assignedEmployeeName: string;
  followUpDate: string;
  notes: string;
  createdAt?: string;
}

export interface PortalQuotation {
  id: string;
  quotationNumber: string;
  customerId: string;
  customerName: string;
  bookingRef?: string;
  vehicleLabel: string;
  journeySummary: string;
  travelDate: string;
  baseAmount: number;
  additionalCharges: number;
  discount: number;
  taxPercent: number;
  totalAmount: number;
  status: QuotationStatus;
  createdAt: string;
}

export interface PortalInvoice {
  id: string;
  billNumber: string;
  bookingRef?: string;
  customerId: string;
  customerName: string;
  customerCompany?: string;
  vehicleInfo: string;
  journeyDetails: string;
  travelDate: string;
  billingMode: BillingMode;
  fixedRate: number;
  startingKm: number;
  endingKm: number;
  totalKm: number;
  minimumKm: number;
  ratePerKm: number;
  driverAllowance: number;
  toll: number;
  parking: number;
  additionalCharges: number;
  discount: number;
  taxPercent: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  advanceReceived: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
  issuedDate: string;
}

export interface PortalPayment {
  id: string;
  receiptNumber: string;
  invoiceId: string;
  billNumber: string;
  customerName: string;
  totalAmount: number;
  amountPaid: number;
  remainingBalance: number;
  method: PaymentMethod;
  paymentDate: string;
  status: PaymentStatus;
  referenceNote: string;
  recordedBy: string;
}

export interface PortalPackageItem {
  id: string;
  name: string;
  category: string;
  duration: string;
  destination: string;
  price: number;
  inclusions: string;
  exclusions: string;
  published: boolean;
}

export interface PortalDestinationItem {
  id: string;
  name: string;
  region: string;
  distanceFromVaranasi: string;
  bestSeason: string;
  highlights: string;
  published: boolean;
}

export interface CorporateClient {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  monthlyBilling: number;
  outstandingBalance: number;
  activeRequests: number;
  totalBookings: number;
  contractStatus: 'Active' | 'Renewal Due' | 'Paused';
}

export interface PortalNotification {
  id: string;
  title: string;
  message: string;
  category: 'Booking' | 'Enquiry' | 'Assignment' | 'Quotation' | 'Payment' | 'System';
  time: string;
  read: boolean;
  link?: string;
}

export interface ActivityLogItem {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  module: string;
  detail: string;
}

export interface StaffTask {
  id: string;
  title: string;
  assignedEmployeeId: string;
  dueDate: string;
  priority: 'High' | 'Normal';
  completed: boolean;
}

export interface ContentSectionItem {
  id: string;
  section: string;
  title: string;
  summary: string;
  lastUpdated: string;
  published: boolean;
}

export interface SystemHealthData {
  apiStatus: 'Operational' | 'Degraded';
  mongodbStatus: 'Connected (Demo)' | 'Disconnected';
  uptime: string;
  storageUsedGb: number;
  storageTotalGb: number;
  mediaUsedGb: number;
  lastBackupTime: string;
  backupStatus: 'Healthy' | 'Warning';
  diskAlert: string;
}
