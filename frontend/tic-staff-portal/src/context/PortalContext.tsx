import React, { createContext, useContext, useEffect, useState } from 'react';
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
import {
  INITIAL_ACTIVITY,
  INITIAL_BOOKINGS,
  INITIAL_CONTENT_SECTIONS,
  INITIAL_CORPORATE_CLIENTS,
  INITIAL_CUSTOMERS,
  INITIAL_DESTINATIONS,
  INITIAL_DRIVERS,
  INITIAL_ENQUIRIES,
  INITIAL_INVOICES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PACKAGES,
  INITIAL_PAYMENTS,
  INITIAL_PERMISSIONS,
  INITIAL_QUOTATIONS,
  INITIAL_STAFF_USERS,
  INITIAL_SYSTEM_HEALTH,
  INITIAL_TASKS,
  INITIAL_VEHICLES,
} from '../data/mockData';
import {
  authenticateStaff,
  getSharedStaffSession,
  logoutSharedStaffSession,
  type LoginResponse,
} from '../lib/api';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
}

type SafeStaffUser = StaffUser;

interface PortalContextValue {
  user: SafeStaffUser | null;
  authReady: boolean;
  login: (name: string, password: string) => Promise<LoginResponse>;
  logout: () => void;
  updateProfile: (updates: Partial<Pick<SafeStaffUser, 'name' | 'email' | 'phone' | 'shift'>>) => void;

  toasts: ToastMessage[];
  notify: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;

  staffUsers: StaffUser[];
  setStaffUsers: React.Dispatch<React.SetStateAction<StaffUser[]>>;
  permissions: RolePermissionMatrix;
  setPermissions: React.Dispatch<React.SetStateAction<RolePermissionMatrix>>;

  bookings: PortalBooking[];
  setBookings: React.Dispatch<React.SetStateAction<PortalBooking[]>>;
  customers: PortalCustomer[];
  setCustomers: React.Dispatch<React.SetStateAction<PortalCustomer[]>>;
  vehicles: PortalVehicle[];
  setVehicles: React.Dispatch<React.SetStateAction<PortalVehicle[]>>;
  drivers: PortalDriver[];
  setDrivers: React.Dispatch<React.SetStateAction<PortalDriver[]>>;
  enquiries: PortalEnquiry[];
  setEnquiries: React.Dispatch<React.SetStateAction<PortalEnquiry[]>>;
  quotations: PortalQuotation[];
  setQuotations: React.Dispatch<React.SetStateAction<PortalQuotation[]>>;
  invoices: PortalInvoice[];
  setInvoices: React.Dispatch<React.SetStateAction<PortalInvoice[]>>;
  payments: PortalPayment[];
  setPayments: React.Dispatch<React.SetStateAction<PortalPayment[]>>;
  packages: PortalPackageItem[];
  setPackages: React.Dispatch<React.SetStateAction<PortalPackageItem[]>>;
  destinations: PortalDestinationItem[];
  setDestinations: React.Dispatch<React.SetStateAction<PortalDestinationItem[]>>;
  corporateClients: CorporateClient[];
  setCorporateClients: React.Dispatch<React.SetStateAction<CorporateClient[]>>;
  notifications: PortalNotification[];
  setNotifications: React.Dispatch<React.SetStateAction<PortalNotification[]>>;
  activityLog: ActivityLogItem[];
  logActivity: (action: string, module: string, detail: string) => void;
  tasks: StaffTask[];
  setTasks: React.Dispatch<React.SetStateAction<StaffTask[]>>;
  contentSections: ContentSectionItem[];
  setContentSections: React.Dispatch<React.SetStateAction<ContentSectionItem[]>>;
  systemHealth: SystemHealthData;
}

const PortalContext = createContext<PortalContextValue | null>(null);

const SESSION_KEY = 'tic_staff_portal_user_v2';

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SafeStaffUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>(INITIAL_STAFF_USERS);
  const [permissions, setPermissions] = useState<RolePermissionMatrix>(INITIAL_PERMISSIONS);
  const [bookings, setBookings] = useState<PortalBooking[]>(INITIAL_BOOKINGS);
  const [customers, setCustomers] = useState<PortalCustomer[]>(INITIAL_CUSTOMERS);
  const [vehicles, setVehicles] = useState<PortalVehicle[]>(INITIAL_VEHICLES);
  const [drivers, setDrivers] = useState<PortalDriver[]>(INITIAL_DRIVERS);
  const [enquiries, setEnquiries] = useState<PortalEnquiry[]>(INITIAL_ENQUIRIES);
  const [quotations, setQuotations] = useState<PortalQuotation[]>(INITIAL_QUOTATIONS);
  const [invoices, setInvoices] = useState<PortalInvoice[]>(INITIAL_INVOICES);
  const [payments, setPayments] = useState<PortalPayment[]>(INITIAL_PAYMENTS);
  const [packages, setPackages] = useState<PortalPackageItem[]>(INITIAL_PACKAGES);
  const [destinations, setDestinations] = useState<PortalDestinationItem[]>(INITIAL_DESTINATIONS);
  const [corporateClients, setCorporateClients] = useState<CorporateClient[]>(INITIAL_CORPORATE_CLIENTS);
  const [notifications, setNotifications] = useState<PortalNotification[]>(INITIAL_NOTIFICATIONS);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>(INITIAL_ACTIVITY);
  const [tasks, setTasks] = useState<StaffTask[]>(INITIAL_TASKS);
  const [contentSections, setContentSections] = useState<ContentSectionItem[]>(INITIAL_CONTENT_SECTIONS);
  const [systemHealth, setSystemHealth] = useState<SystemHealthData>(INITIAL_SYSTEM_HEALTH);

  useEffect(() => {
    let active = true;
    let fleetTimer: ReturnType<typeof setInterval> | undefined;
    const refreshSharedFleet = async () => {
      try {
        const [carsResponse, driversResponse] = await Promise.all([
          fetch('/duty-slip/api/cars', { credentials: 'include', cache: 'no-store' }),
          fetch('/duty-slip/api/drivers', { credentials: 'include', cache: 'no-store' }),
        ]);
        if (!carsResponse.ok || !driversResponse.ok) return;
        const [carData, driverData] = await Promise.all([carsResponse.json(), driversResponse.json()]);
        if (!active) return;
        setVehicles((carData.cars || []).map((car: { car_number: string; model?: string; isActive?: boolean; providerId?: string; providerName?: string; category?: string; passengers?: number; luggage?: string; ac?: boolean; amenities?: string[]; rateLocal?: string; ratePerKm?: number; availability?: PortalVehicle['availability']; maintenanceStatus?: string; lastServiceDate?: string; odometerKm?: number; photoLabel?: string }) => ({
          id: `duty-slip-car-${car.car_number}`, providerId: car.providerId, registrationNumber: car.car_number,
          model: car.model || 'Model not recorded', category: car.category || car.providerName || 'Duty Slip Fleet',
          passengers: car.passengers || 4, luggage: car.luggage || 'Not recorded', ac: car.ac || false, amenities: car.amenities || [],
          rateLocal: car.rateLocal || 'Not recorded', ratePerKm: car.ratePerKm || 0,
          availability: car.availability || (car.isActive === false ? 'Inactive' as const : 'Available' as const),
          maintenanceStatus: car.maintenanceStatus || 'Managed in Duty Slip fleet',
          lastServiceDate: car.lastServiceDate || '', odometerKm: car.odometerKm || 0, photoLabel: car.photoLabel || 'Fleet vehicle',
        })));
        setDrivers((driverData.drivers || []).map((driver: { id: string; name: string; contactNumber?: string; isActive?: boolean }) => ({
          id: `duty-slip-driver-${driver.id}`, employeeId: 'Duty Slip Driver', name: driver.name,
          phone: driver.contactNumber || '', licenceNumber: 'Not recorded', licenceExpiry: 'Not recorded',
          availability: driver.isActive === false ? 'On Leave' as const : 'Available' as const, totalTrips: 0, rating: 0, experienceYears: 0,
        })));
      } catch {
        // Keep the last shared snapshot visible if the network is briefly unavailable.
      }
    };
    getSharedStaffSession()
      .then((res) => {
        if (!active) return;
        setUser(res.ok ? res.user ?? null : null);
        if (res.ok && res.user) {
          void refreshSharedFleet();
          fleetTimer = setInterval(refreshSharedFleet, 10000);
          window.addEventListener('focus', refreshSharedFleet);
          try {
            sessionStorage.setItem(SESSION_KEY, JSON.stringify(res.user));
          } catch {
            // The server session remains authoritative if storage is unavailable.
          }
        } else {
          try {
            sessionStorage.removeItem(SESSION_KEY);
          } catch {
            // Ignore unavailable browser storage.
          }
        }
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
      if (fleetTimer) clearInterval(fleetTimer);
      window.removeEventListener('focus', refreshSharedFleet);
    };
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const notify = (
    title: string,
    description?: string,
    variant: ToastMessage['variant'] = 'success'
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
    setTimeout(() => dismissToast(id), 3800);
  };

  const logActivity = (action: string, module: string, detail: string) => {
    const now = new Date();
    const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
    setActivityLog((prev) => [
      {
        id: `act-${Date.now()}`,
        timestamp: stamp,
        actor: user?.name ?? 'System',
        role: user?.roleLabel ?? 'Staff',
        action,
        module,
        detail,
      },
      ...prev,
    ]);
  };

  const login = async (name: string, password: string): Promise<LoginResponse> => {
    const res = await authenticateStaff(name, password);
    if (res.ok && res.user) {
      setUser(res.user);
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(res.user));
      } catch {
        // ignore storage errors
      }
      logActivity('Signed In', 'Authentication', `${res.user.employeeId} accessed ${res.user.roleLabel} portal`);
    }
    return res;
  };

  const logout = () => {
    setUser(null);
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    void logoutSharedStaffSession();
    notify('Signed out', 'Your staff portal session has ended.', 'default');
  };

  const updateProfile = (updates: Partial<Pick<SafeStaffUser, 'name' | 'email' | 'phone' | 'shift'>>) => {
    if (!user) return;
    const nextUser = { ...user, ...updates };
    setUser(nextUser);
    setStaffUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...updates } : u)));
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore
    }
    logActivity('Updated Profile', 'Profile', `Updated profile details for ${user.employeeId}`);
    notify('Profile updated', 'Changes saved locally for this demo session.');
  };

  return (
    <PortalContext.Provider
      value={{
        user,
        authReady,
        login,
        logout,
        updateProfile,
        toasts,
        notify,
        dismissToast,
        staffUsers,
        setStaffUsers,
        permissions,
        setPermissions,
        bookings,
        setBookings,
        customers,
        setCustomers,
        vehicles,
        setVehicles,
        drivers,
        setDrivers,
        enquiries,
        setEnquiries,
        quotations,
        setQuotations,
        invoices,
        setInvoices,
        payments,
        setPayments,
        packages,
        setPackages,
        destinations,
        setDestinations,
        corporateClients,
        setCorporateClients,
        notifications,
        setNotifications,
        activityLog,
        logActivity,
        tasks,
        setTasks,
        contentSections,
        setContentSections,
        systemHealth,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used within PortalProvider');
  }
  return ctx;
}
