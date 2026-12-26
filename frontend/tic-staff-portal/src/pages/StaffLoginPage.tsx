import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { PortalBrandLogo } from '../components/PortalBrandLogo';
import { PortalModal } from '../components/PortalModal';

const loginSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
  password: z.string().min(4, 'Enter your password'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function StaffLoginPage() {
  const { login, notify } = usePortal();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<'invalid' | 'disabled' | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetName, setResetName] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { name: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    const res = await login(values.name, values.password);
    if (!res.ok) {
      setAuthError(res.error ?? 'invalid');
      return;
    }
    notify('Welcome back', `Signed in as ${res.user?.name} (${res.user?.roleLabel}).`);
    navigate(res.redirectTo ?? '/staff/admin/dashboard', { replace: true });
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetName.trim()) return;
    setResetSent(true);
    notify('Reset request logged', 'Super Admin will verify and reissue credentials (demo).', 'default');
  };

  return (
    <div className="min-h-screen bg-[#0B1D35] flex flex-col lg:flex-row">
      {/* Left Brand Column */}
      <aside className="lg:w-[46%] bg-[#0B1D35] text-white px-6 py-6 lg:px-14 lg:py-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-white/65 hover:text-[#C8A65D] transition-colors mb-5 lg:mb-12"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Public Website
          </Link>

          <div className="flex items-center gap-3.5 lg:gap-4 mb-2 lg:mb-8">
            <PortalBrandLogo className="h-12 w-12 lg:h-16 lg:w-16" variant="badge" />
            <div>
              <p className="font-display text-xl lg:text-2xl font-bold tracking-[0.06em] leading-none text-white">
                TRAVEL INFO CENTRE
              </p>
              <p className="text-[10px] lg:text-[11px] font-medium tracking-[0.18em] text-[#C8A65D] uppercase mt-1">
                Internal Operations Portal
              </p>
            </div>
          </div>

          <h1 className="hidden lg:block font-display text-4xl font-semibold text-white leading-[1.15] max-w-md">
            Authorized staff workspace for bookings, dispatch, fleet & billing.
          </h1>
          <p className="hidden lg:block mt-4 text-sm leading-relaxed text-white/70 max-w-md">
            Exclusive portal for Travel Info Centre owners, administrators, dispatchers, and accounts personnel in Varanasi.
          </p>
        </div>

        <div className="hidden lg:block mt-10 pt-6 border-t border-white/10 space-y-3 text-xs text-white/60">
          <div className="flex items-center gap-2.5 text-white/80">
            <ShieldCheck className="h-4 w-4 text-[#C8A65D] shrink-0" />
            <span>Role-based access governed exclusively by Super Admin.</span>
          </div>
          <p>
            No public employee registration is permitted. New staff accounts and password resets are issued internally by administration.
          </p>
        </div>
      </aside>

      {/* Right Sign-In Surface */}
      <main className="flex-1 bg-[#F4F5F7] flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white border border-slate-200 rounded-sm p-7 sm:p-8">
            <div className="flex items-center justify-between gap-2 pb-5 border-b border-slate-200">
              <div>
                <h2 className="text-xl font-bold text-[#0B1D35]">Staff Sign In</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your name and password
                </p>
              </div>
              <Lock className="h-5 w-5 text-[#102C52]" />
            </div>

            {authError === 'invalid' && (
              <div
                role="alert"
                className="mt-5 rounded-sm border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                Invalid name or password. Please verify your credentials and try again.
              </div>
            )}

            {authError === 'disabled' && (
              <div
                role="alert"
                className="mt-5 rounded-sm border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
              >
                This staff account has been deactivated. Contact the Super Admin office in Varanasi to restore access.
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="staff-name"
                  className="block text-xs font-semibold text-[#1E293B] mb-1.5"
                >
                  Name
                </label>
                <input
                  id="staff-name"
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your name"
                  {...register('name')}
                  className="w-full h-10 rounded-sm border border-slate-300 bg-white px-3 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#102C52] focus:outline-none focus:ring-1 focus:ring-[#102C52]"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="password" className="text-xs font-semibold text-[#1E293B]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetSent(false);
                      setResetName('');
                      setForgotOpen(true);
                    }}
                    className="text-xs font-medium text-[#102C52] hover:text-[#C8A65D] transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter password"
                    {...register('password')}
                    className="w-full h-10 rounded-sm border border-slate-300 bg-white pl-3 pr-10 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#102C52] focus:outline-none focus:ring-1 focus:ring-[#102C52]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 rounded-sm bg-[#102C52] text-white text-sm font-semibold hover:bg-[#0B1D35] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? 'Verifying credentials…' : 'Sign In to Portal'}
              </button>
            </form>
          </div>

        </div>
      </main>

      <PortalModal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Reset Request"
        description="Self-service email resets are disabled for internal security."
      >
        {resetSent ? (
          <div className="space-y-4">
            <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-sm p-3">
              Reset request recorded for <strong className="font-semibold">{resetName}</strong>. Please contact Super Admin directly to receive a temporary password.
            </p>
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="px-4 py-2 text-sm font-semibold rounded-sm bg-[#102C52] text-white"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
                Name
              </label>
              <input
                type="text"
                required
                value={resetName}
                onChange={(e) => setResetName(e.target.value)}
                placeholder="Enter your name"
                className="w-full h-10 rounded-sm border border-slate-300 px-3 text-sm focus:border-[#102C52] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
              >
                Submit Request
              </button>
            </div>
          </form>
        )}
      </PortalModal>
    </div>
  );
}
