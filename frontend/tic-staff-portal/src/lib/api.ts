import type { PortalRole, StaffUser } from '../types';

/**
 * Prepared API integration boundary for future backend connectivity.
 * In this frontend-only build, all operations run against local demo state.
 * Replace base URL & headers when wiring Express/Next.js/MongoDB APIs.
 */
export const STAFF_API_CONFIG = {
  baseUrl: '/api/staff',
  mode: 'demo-local' as 'demo-local' | 'live-api',
};

export interface LoginResponse {
  ok: boolean;
  error?: 'invalid' | 'disabled';
  user?: Omit<StaffUser, 'passwordDemo'>;
  redirectTo?: string;
}

export async function authenticateStaffDemo(
  employeeId: string,
  password: string,
  directory: StaffUser[]
): Promise<LoginResponse> {
  await new Promise((r) => setTimeout(r, 550));
  const normalized = employeeId.trim().toUpperCase();
  const user = directory.find((u) => u.employeeId.toUpperCase() === normalized);

  if (!user || user.passwordDemo !== password) {
    return { ok: false, error: 'invalid' };
  }
  if (!user.active) {
    return { ok: false, error: 'disabled' };
  }

  const roleRedirectMap: Record<PortalRole, string> = {
    'super-admin': '/staff/super-admin/dashboard',
    admin: '/staff/admin/dashboard',
    'booking-manager': '/staff/admin/dashboard',
    'accounts-manager': '/staff/admin/dashboard',
    'fleet-manager': '/staff/admin/dashboard',
    employee: '/staff/employee/dashboard',
  };

  const { passwordDemo: _ignored, ...safeUser } = user;
  void _ignored;
  return { ok: true, user: safeUser, redirectTo: roleRedirectMap[user.role] };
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
