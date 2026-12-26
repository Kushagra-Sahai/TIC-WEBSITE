import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input, Label } from '../components/ui/fields';
import { apiUrl } from '../lib/api';

type AdminUser = { username: string; role: string };
type Enquiry = { reference: string; kind: string; status: string; data: Record<string, unknown>; created_at: string };

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init?.headers } });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail || 'Request failed.');
  }
  return response.json() as Promise<T>;
}

export function AdminPage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [items, setItems] = useState<Enquiry[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadEnquiries = useCallback(async () => {
    setError('');
    try { setItems(await adminRequest<Enquiry[]>('/admin/enquiries')); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load enquiries.'); }
  }, []);

  useEffect(() => {
    adminRequest<AdminUser>('/admin/me').then(setUser).catch(() => setUser(null));
  }, []);
  useEffect(() => { if (user) void loadEnquiries(); }, [user, loadEnquiries]);

  const login = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { setUser(await adminRequest<AdminUser>('/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) })); setPassword(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    try { await adminRequest('/admin/logout', { method: 'POST' }); } finally { setUser(null); setItems([]); }
  };

  return (
    <section className="min-h-[70vh] bg-[#F4F5F7] px-5 py-24 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex items-center gap-3"><ShieldCheck className="h-7 w-7 text-[#A8873F]" /><div><h1 className="font-display text-3xl font-semibold">TIC Admin</h1><p className="text-sm text-[#102C52]/65">Self-hosted enquiry management</p></div></div>
        {!user ? (
          <form onSubmit={login} className="max-w-md space-y-5 border border-[#102C52]/10 bg-white p-7">
            <h2 className="font-display text-2xl font-semibold">Sign in</h2>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div><Label htmlFor="admin-user">Username</Label><Input id="admin-user" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required /></div>
            <div><Label htmlFor="admin-password">Password</Label><Input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#102C52]/10 bg-white p-4"><p className="text-sm">Signed in as <strong>{user.username}</strong> · {user.role}</p><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => void loadEnquiries()}><RefreshCw className="h-4 w-4" />Refresh</Button><Button variant="outline" size="sm" onClick={() => void logout()}><LogOut className="h-4 w-4" />Sign out</Button></div></div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="space-y-3">
              {items.map((item) => <article key={item.reference} className="border border-[#102C52]/10 bg-white p-5"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{item.kind} · {item.reference}</h2><span className="text-xs text-[#102C52]/60">{new Date(item.created_at).toLocaleString()}</span></div><p className="mt-1 text-xs text-[#102C52]/55">Status: {item.status}</p><dl className="mt-4 grid gap-2 sm:grid-cols-2">{Object.entries(item.data).map(([key, value]) => <div key={key} className="text-sm"><dt className="text-xs text-[#102C52]/55">{key}</dt><dd className="break-words">{String(value ?? '')}</dd></div>)}</dl></article>)}
              {!items.length && !error && <p className="border border-[#102C52]/10 bg-white p-6 text-sm text-[#102C52]/65">No enquiries have been received yet.</p>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
