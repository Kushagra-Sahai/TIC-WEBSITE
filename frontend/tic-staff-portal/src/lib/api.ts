import type { PortalRole, StaffUser } from '../types';

export const STAFF_API_CONFIG = {
  baseUrl: '/duty-slip/api',
  mode: 'shared-duty-slip-session' as const,
};

export type SafeStaffUser = StaffUser;

export interface LoginResponse {
  ok: boolean;
  error?: 'invalid' | 'locked' | 'unavailable';
  user?: SafeStaffUser;
  redirectTo?: string;
}

interface DutySlipSessionResponse {
  authenticated?: boolean;
  username?: string;
  displayName?: string;
  role?: 'admin' | 'employee' | null;
}

function portalRole(role: 'admin' | 'employee'): PortalRole {
  return role === 'admin' ? 'admin' : 'employee';
}

function safePortalUser(session: DutySlipSessionResponse): SafeStaffUser | null {
  if (!session.authenticated || !session.role) return null;

  const role = portalRole(session.role);
  const username = (session.username || session.displayName || role).trim();
  const displayName = (session.displayName || username).trim();
  const normalizedId = username.toLocaleUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    id: `duty-slip-${role}-${normalizedId}`,
    employeeId: role === 'admin' ? 'TIC-ADMIN' : `TIC-EMP-${normalizedId || 'USER'}`,
    name: displayName,
    email: '',
    phone: '',
    department: role === 'admin' ? 'Administration' : 'Operations',
    role,
    roleLabel: role === 'admin' ? 'Admin' : 'Employee',
    active: true,
    joinedDate: '',
    lastLogin: new Date().toISOString(),
    shift: role === 'admin' ? 'Full Access' : 'Staff Access',
  };
}

async function readSession(): Promise<LoginResponse> {
  try {
    const response = await fetch(`${STAFF_API_CONFIG.baseUrl}/session`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!response.ok) return { ok: false, error: 'invalid' };
    const payload = (await response.json()) as DutySlipSessionResponse;
    const user = safePortalUser(payload);
    if (!user) return { ok: false, error: 'invalid' };
    return {
      ok: true,
      user,
      redirectTo: user.role === 'employee' ? '/staff/employee/dashboard' : '/staff/admin/dashboard',
    };
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function getSharedStaffSession(): Promise<LoginResponse> {
  return readSession();
}

export async function authenticateStaff(name: string, password: string): Promise<LoginResponse> {
  try {
    const response = await fetch(`${STAFF_API_CONFIG.baseUrl}/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: name.trim(), password }),
    });
    if (response.status === 401) return { ok: false, error: 'invalid' };
    if (response.status === 429) return { ok: false, error: 'locked' };
    if (!response.ok) return { ok: false, error: 'unavailable' };
    return readSession();
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export async function logoutSharedStaffSession(): Promise<void> {
  try {
    await fetch(`${STAFF_API_CONFIG.baseUrl}/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    // Local portal state is cleared even when the server is unreachable.
  }
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
