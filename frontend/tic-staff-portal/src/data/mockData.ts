import type {
  ActivityLogItem,
  ContentSectionItem,
  CorporateClient,
  PortalBooking,
  PortalCustomer,
  PortalDestinationItem,
  PortalDriver,
  PortalEnquiry,
  PortalInvoice,
  PortalNotification,
  PortalPackageItem,
  PortalPayment,
  PortalQuotation,
  PortalVehicle,
  RolePermissionMatrix,
  StaffTask,
  StaffUser,
  SystemHealthData,
} from '../types';

export const INITIAL_PERMISSIONS: RolePermissionMatrix = {
  'super-admin': { create: true, read: true, update: true, delete: true, approve: true, assign: true, export: true },
  admin: { create: true, read: true, update: true, delete: false, approve: true, assign: true, export: true },
  'booking-manager': { create: true, read: true, update: true, delete: false, approve: false, assign: true, export: true },
  'accounts-manager': { create: true, read: true, update: true, delete: false, approve: true, assign: false, export: true },
  'fleet-manager': { create: true, read: true, update: true, delete: false, approve: false, assign: true, export: false },
  employee: { create: false, read: true, update: true, delete: false, approve: false, assign: false, export: false },
};

// The owner identity is authenticated by the existing server admin endpoint.
// Other staff records are empty until the staff API supplies real accounts.
export const INITIAL_STAFF_USERS: StaffUser[] = [{
  id: 'owner-amit-sahai',
  employeeId: 'TIC-EMP-0001',
  name: 'Amit Sahai',
  email: '',
  phone: '',
  department: 'Executive Management',
  role: 'super-admin',
  roleLabel: 'Super Admin',
  active: true,
  joinedDate: '',
  lastLogin: '',
  shift: 'Full Access',
  passwordDemo: '',
}];

export const INITIAL_CUSTOMERS: PortalCustomer[] = [];
export const INITIAL_VEHICLES: PortalVehicle[] = [];
export const INITIAL_DRIVERS: PortalDriver[] = [];
export const INITIAL_BOOKINGS: PortalBooking[] = [];
export const INITIAL_ENQUIRIES: PortalEnquiry[] = [];
export const INITIAL_QUOTATIONS: PortalQuotation[] = [];
export const INITIAL_INVOICES: PortalInvoice[] = [];
export const INITIAL_PAYMENTS: PortalPayment[] = [];
export const INITIAL_PACKAGES: PortalPackageItem[] = [];
export const INITIAL_DESTINATIONS: PortalDestinationItem[] = [];
export const INITIAL_CORPORATE_CLIENTS: CorporateClient[] = [];
export const INITIAL_NOTIFICATIONS: PortalNotification[] = [];
export const INITIAL_ACTIVITY: ActivityLogItem[] = [];
export const INITIAL_TASKS: StaffTask[] = [];
export const INITIAL_CONTENT_SECTIONS: ContentSectionItem[] = [];

export const INITIAL_SYSTEM_HEALTH: SystemHealthData = {
  apiStatus: 'Degraded',
  mongodbStatus: 'Disconnected',
  uptime: 'Unavailable',
  storageUsedGb: 0,
  storageTotalGb: 0,
  mediaUsedGb: 0,
  lastBackupTime: 'Not available',
  backupStatus: 'Warning',
  diskAlert: 'Live monitoring data is not connected',
};

export const ANALYTICS_MONTHLY_REVENUE: { month: string; revenue: number; bookings: number }[] = [];
export const ANALYTICS_SERVICE_DIST: { name: string; value: number }[] = [];
export const ANALYTICS_DESTINATIONS: { name: string; trips: number }[] = [];
export const ANALYTICS_VEHICLE_UTILIZATION: { vehicle: string; percent: number }[] = [];
export const ANALYTICS_EMPLOYEE_ACTIVITY: { employee: string; bookings: number; enquiries: number }[] = [];
