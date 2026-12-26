import type { PortalRole, StaffUser } from '../types';
import { apiUrl } from '../../../src/lib/api';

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
  name: string,
  password: string,
  directory: StaffUser[]
): Promise<LoginResponse> {
  const normalizedName = name.trim().toLocaleLowerCase();

  if (normalizedName === 'amit sahai') {
    try {
      const response = await fetch(apiUrl('/admin/login'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'amit sahai', password }),
      });
      if (!response.ok) return { ok: false, error: 'invalid' };
      const owner = directory.find((item) => item.role === 'super-admin');
      if (!owner) return { ok: false, error: 'disabled' };
      const { passwordDemo: _ignored, ...safeUser } = owner;
      void _ignored;
      return { ok: true, user: safeUser, redirectTo: '/staff/super-admin/dashboard' };
    } catch {
      return { ok: false, error: 'invalid' };
    }
  }

  await new Promise((r) => setTimeout(r, 550));
  const user = directory.find((u) => u.name.trim().toLocaleLowerCase() === normalizedName);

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
