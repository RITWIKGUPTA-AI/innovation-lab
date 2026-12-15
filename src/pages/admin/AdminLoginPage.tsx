import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Mail,
  Lock,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  MapPin,
  ShieldCheck,
  Loader2,
  LayoutDashboard,
  ClipboardList,
  GraduationCap,
  UserPlus,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
import { GoogleSignInButton } from '../../components/common/GoogleSignInButton';
import { useLab } from '../../context/LabContext';

type StaffDestination = 'admin' | 'incharge';

function getSafeStaffRedirect(from: unknown, destination: StaffDestination): string {
  if (
    typeof from === 'string' &&
    from.startsWith('/') &&
    !from.startsWith('//') &&
    from !== '/login' &&
    from !== '/admin/login' &&
    from !== '/register'
  ) {
    return from;
  }
  return destination === 'incharge' ? '/incharge/schedule' : '/admin/dashboard';
}

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const {
    signIn,
    signInWithGoogle,
    requestPasswordReset,
    isStaffAuthenticated,
    authLoading,
    authError,
    sections,
    settings,
  } = useLab();

  const requestedFrom = (location.state as { from?: string } | null)?.from;
  const initialDest: StaffDestination =
    typeof requestedFrom === 'string' && requestedFrom.startsWith('/incharge')
      ? 'incharge'
      : 'admin';

  const [destination, setDestination] = useState<StaffDestination>(initialDest);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!authLoading && isStaffAuthenticated) {
    return <Navigate to={getSafeStaffRedirect(requestedFrom, destination)} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    if (!cleanEmail) {
      setError('Please enter your staff email address.');
      return;
    }
    if (!cleanPassword) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const res = await signIn(cleanEmail, cleanPassword);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Invalid email or password.');
      return;
    }

    navigate(getSafeStaffRedirect(requestedFrom, destination), { replace: true });
  };

  const handleGoogleSignIn = async (forceRedirect = false) => {
    if (submitting || googleSubmitting) return;
    setError(null);
    setGoogleSubmitting(true);
    const res = await signInWithGoogle(forceRedirect ? { forceRedirect: true } : undefined);
    if (res.redirecting) {
      return;
    }
    setGoogleSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Google sign-in failed.');
      return;
    }
    navigate(getSafeStaffRedirect(requestedFrom, destination), { replace: true });
  };

  const handleForgotPassword = async () => {
    if (resetting || submitting) return;
    setError(null);
    setResetMessage(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter your staff email above first to receive a password reset link.');
      return;
    }
    setResetting(true);
    const res = await requestPasswordReset(cleanEmail);
    setResetting(false);
    if (!res.ok) {
      setError(res.error || 'Could not send password reset email.');
      return;
    }
    setResetMessage('If an account exists for that email, a reset link has been sent.');
  };

  const displayError = error || authError;
  const totalSeats = sections.reduce((sum, s) => sum + s.totalSeats, 0);

  const leftHero = (
    <div className="max-w-xl space-y-6">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tracking-wide">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>{settings.institutionName} · Vedam, Gurugram</span>
        </p>

        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] drop-shadow-sm">
          Staff desk, daily sheet, and admin console
        </h1>

        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
          Sign in with your staff account to verify check-ins, manage the student
          directory, inspect analytics, and export the live daily attendance sheet in IST.
        </p>
      </div>

      {/* Quick Portal Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          to="/login"
          className="p-3.5 rounded-xl bg-[#091426]/55 hover:bg-[#091426]/75 backdrop-blur-md border border-white/15 text-left transition-colors"
        >
          <GraduationCap className="w-4 h-4 text-teal-300 mb-1.5" />
          <p className="text-xs font-bold text-white">Student Login</p>
          <p className="text-[11px] text-slate-300 mt-0.5">Check in &amp; out</p>
        </Link>
        <Link
          to="/register"
          className="p-3.5 rounded-xl bg-[#091426]/55 hover:bg-[#091426]/75 backdrop-blur-md border border-white/15 text-left transition-colors"
        >
          <UserPlus className="w-4 h-4 text-teal-300 mb-1.5" />
          <p className="text-xs font-bold text-white">Registration</p>
          <p className="text-[11px] text-slate-300 mt-0.5">New student profile</p>
        </Link>
        <Link
          to="/admin/login"
          className="p-3.5 rounded-xl bg-white/15 backdrop-blur-md border border-teal-300/60 text-left transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-teal-300 mb-1.5" />
          <p className="text-xs font-bold text-white">Staff &amp; Admin</p>
          <p className="text-[11px] text-slate-200 mt-0.5">Daily sheet &amp; console</p>
        </Link>
      </div>

      {/* Facility Zones Overview */}
      <div className="pt-5 border-t border-white/20">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <span className="text-xs font-medium text-slate-300">
            Managed Engineering Bays
          </span>
          <span className="text-xs font-mono font-semibold text-teal-300 tabular-nums">
            {totalSeats} total workstations
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {sections.map((sec, idx) => (
            <motion.div
              key={sec.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.38,
                delay: 0.1 + idx * 0.06,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="p-3 rounded-xl bg-[#091426]/55 backdrop-blur-md border border-white/15"
            >
              <p className="text-sm font-semibold text-white truncate">{sec.name}</p>
              <p className="text-xs font-mono text-teal-300 tabular-nums mt-0.5">
                {sec.totalSeats} seats
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-300/90 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>Staff Auth Protected</span>
        <span aria-hidden="true">·</span>
        <span>Session Persists Across Refresh</span>
        <span aria-hidden="true">·</span>
        <span>IST (12-Hour) Daily Sheet</span>
      </p>
    </div>
  );

  return (
    <AuthBackdropLayout
      activeRoute="admin"
      showNav={false}
      topAction={{ label: 'Student Login', to: '/login', variant: 'secondary' }}
      leftContent={leftHero}
    >
      <section className="bg-white/95 backdrop-blur-xl border border-white/60 shadow-[0_24px_60px_-15px_rgba(9,20,38,0.5)] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
        <div>
          {/* All Three Portals Switcher */}
          <div
            role="tablist"
            aria-label="Choose access mode"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 mb-6"
          >
            <Link
              to="/login"
              role="tab"
              aria-selected={false}
              className="py-2 px-2 rounded-lg text-center text-xs font-semibold text-slate-600 hover:text-[#091426] hover:bg-white/70 transition-colors whitespace-nowrap"
            >
              Student Login
            </Link>
            <Link
              to="/register"
              role="tab"
              aria-selected={false}
              className="py-2 px-2 rounded-lg text-center text-xs font-semibold text-slate-600 hover:text-[#091426] hover:bg-white/70 transition-colors whitespace-nowrap"
            >
              Register
            </Link>
            <Link
              to="/admin/login"
              role="tab"
              aria-selected={true}
              className="py-2 px-2 rounded-lg text-center text-xs font-semibold bg-[#091426] text-white shadow-xs transition-colors whitespace-nowrap"
            >
              Staff &amp; Admin
            </Link>
          </div>

          <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 mb-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Staff &amp; Admin Access</span>
          </div>

          <h2 className="text-2xl font-bold text-[#091426] tracking-tight">
            Staff &amp; Admin Login
          </h2>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            Sign in with your authorized email and password. Once logged in you can switch
            between Admin, Lab In-Charge, and the Student Check-In Desk.
          </p>

          {/* Starting Desk Toggle */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDestination('admin')}
              disabled={submitting}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                destination === 'admin'
                  ? 'border-[#091426] bg-[#091426]/5 text-[#091426]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-teal-700" />
              <span>Admin Console</span>
            </button>
            <button
              type="button"
              onClick={() => setDestination('incharge')}
              disabled={submitting}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                destination === 'incharge'
                  ? 'border-[#091426] bg-[#091426]/5 text-[#091426]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 text-teal-700" />
              <span>Lab In-Charge</span>
            </button>
          </div>

          {displayError && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              role="alert"
              className="mt-4 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Sign In Error</p>
                <p className="mt-0.5 leading-relaxed break-words">{displayError}</p>
                {displayError.toLowerCase().includes('popup') && (
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignIn(true)}
                    disabled={submitting || googleSubmitting}
                    className="mt-2 font-semibold text-[#091426] underline hover:text-teal-700"
                  >
                    Try Google redirect sign-in instead →
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {resetMessage && (
            <div
              role="status"
              className="mt-4 p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900"
            >
              {resetMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="staff-email"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                Staff Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="staff@college.edu"
                  autoComplete="email"
                  disabled={submitting}
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 disabled:text-slate-400 transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="staff-password"
                  className="block text-xs font-semibold text-[#091426]"
                >
                  Password
                </label>
                <button
                  type="button"
                  disabled={resetting || submitting}
                  onClick={() => void handleForgotPassword()}
                  className="text-xs font-semibold text-teal-700 hover:underline disabled:opacity-50"
                >
                  {resetting ? 'Sending…' : 'Forgot password?'}
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  disabled={submitting}
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 disabled:text-slate-400 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={submitting}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-[#091426] transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <motion.button
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              type="submit"
              disabled={submitting || googleSubmitting}
              className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-400 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing In…</span>
                </>
              ) : (
                <>
                  <span>
                    Sign In to {destination === 'incharge' ? 'Daily Sheet Desk' : 'Admin Console'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              or
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="flex justify-center">
            <GoogleSignInButton
              onClick={() => void handleGoogleSignIn()}
              loading={googleSubmitting}
              disabled={submitting}
              label="Sign in with Google"
            />
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
          Staff sign-up is disabled. Staff accounts are provisioned by the lab
          administrator.
        </div>
      </section>
    </AuthBackdropLayout>
  );
};
