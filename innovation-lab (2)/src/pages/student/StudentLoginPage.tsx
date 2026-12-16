import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  MapPin,
  GraduationCap,
  Loader2,
  UserPlus,
  ShieldCheck,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
import { GoogleSignInButton } from '../../components/common/GoogleSignInButton';
import { useLab } from '../../context/LabContext';

function getSafeStudentRedirect(from: unknown): string {
  if (
    typeof from === 'string' &&
    from.startsWith('/student/') &&
    !from.startsWith('//')
  ) {
    return from;
  }
  return '/student/dashboard';
}

export const StudentLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const {
    studentSignIn,
    studentSignInWithGoogle,
    requestPasswordReset,
    isAuthenticated,
    isStaffAuthenticated,
    authLoading,
    authError,
    sections,
    settings,
  } = useLab();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googlePendingProfile, setGooglePendingProfile] = useState<{
    name: string;
    email: string;
  } | null>(null);
  const [googlePhone, setGooglePhone] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestedFrom = (location.state as { from?: string } | null)?.from;

  if (!authLoading && isAuthenticated) {
    if (
      isStaffAuthenticated &&
      typeof requestedFrom === 'string' &&
      requestedFrom.startsWith('/') &&
      !requestedFrom.startsWith('//') &&
      requestedFrom !== '/login' &&
      requestedFrom !== '/admin/login'
    ) {
      return <Navigate to={requestedFrom} replace />;
    }
    return <Navigate to={getSafeStudentRedirect(requestedFrom)} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter your registered email address.');
      return;
    }
    if (!cleanPassword) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const res = await studentSignIn(cleanEmail, cleanPassword);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Invalid email or password.');
      return;
    }

    setPassword('');
    navigate(getSafeStudentRedirect(requestedFrom), { replace: true });
  };

  const handleGoogleSignIn = async () => {
    if (submitting || googleSubmitting) return;
    setError(null);
    setGoogleSubmitting(true);
    const res = await studentSignInWithGoogle();
    if (res.redirecting) {
      return;
    }
    setGoogleSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Google sign-in failed.');
      return;
    }

    if (res.data?.needsPhoneCompletion && res.data.googleProfile) {
      setGooglePendingProfile({
        name: res.data.googleProfile.name,
        email: res.data.googleProfile.email,
      });
      return;
    }

    navigate(getSafeStudentRedirect(requestedFrom), { replace: true });
  };

  const handleCompleteGooglePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googlePendingProfile || googleSubmitting) return;
    setError(null);
    setGoogleSubmitting(true);
    const res = await studentSignInWithGoogle({
      phone: googlePhone,
      name: googlePendingProfile.name,
    });
    setGoogleSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not complete registration.');
      return;
    }

    setGooglePendingProfile(null);
    setGooglePhone('');
    navigate(getSafeStudentRedirect(requestedFrom), { replace: true });
  };

  const handleForgotPassword = async () => {
    if (resetting || submitting) return;
    setError(null);
    setResetMessage(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter your registered email above first to receive a password reset link.');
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
  const showLegacyNotice = Boolean(
    displayError &&
      displayError.toLowerCase().includes('invalid email or password')
  );
  const totalSeats = sections.reduce((sum, s) => sum + s.totalSeats, 0);

  const leftHero = (
    <div className="max-w-xl space-y-6">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tracking-wide">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>{settings.institutionName} · Vedam, Gurugram</span>
        </p>

        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] drop-shadow-sm">
          Innovation Lab check-in, registration, and live attendance
        </h1>

        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
          One unified portal for student slot booking, new student registration, and lab
          staff &amp; admin management across Robo Station, Drone Dock, and AI Zone.
        </p>
      </div>

      {/* Quick Portal Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          to="/login"
          className="p-3.5 rounded-xl bg-white/15 backdrop-blur-md border border-teal-300/60 text-left transition-colors"
        >
          <GraduationCap className="w-4 h-4 text-teal-300 mb-1.5" />
          <p className="text-xs font-bold text-white">Student Login</p>
          <p className="text-[11px] text-slate-200 mt-0.5">Book slot &amp; check in</p>
        </Link>
        <Link
          to="/register"
          className="p-3.5 rounded-xl bg-[#091426]/55 hover:bg-[#091426]/75 backdrop-blur-md border border-white/15 text-left transition-colors"
        >
          <UserPlus className="w-4 h-4 text-teal-300 mb-1.5" />
          <p className="text-xs font-bold text-white">Registration</p>
          <p className="text-[11px] text-slate-300 mt-0.5">Create student account</p>
        </Link>
        <Link
          to="/admin/login"
          className="p-3.5 rounded-xl bg-[#091426]/55 hover:bg-[#091426]/75 backdrop-blur-md border border-white/15 text-left transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-teal-300 mb-1.5" />
          <p className="text-xs font-bold text-white">Staff &amp; Admin</p>
          <p className="text-[11px] text-slate-300 mt-0.5">Daily sheet &amp; console</p>
        </Link>
      </div>

      {/* Facility Zones Overview */}
      <div className="pt-5 border-t border-white/20">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <span className="text-xs font-medium text-slate-300">
            Specialized Engineering Zones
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
              <p className="text-[11px] text-slate-300 mt-1 truncate">
                {sec.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-300/90 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>Permanent Student Records</span>
        <span aria-hidden="true">·</span>
        <span>IST (12-Hour) Timestamps</span>
        <span aria-hidden="true">·</span>
        <span>Live Daily Sheet Sync</span>
      </p>
    </div>
  );

  return (
    <AuthBackdropLayout
      activeRoute="login"
      showNav={false}
      topAction={{ label: 'Staff & Admin', to: '/admin/login', variant: 'secondary' }}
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
              aria-selected={true}
              className="py-2 px-2 rounded-lg text-center text-xs font-semibold bg-[#091426] text-white shadow-xs transition-colors whitespace-nowrap"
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
              aria-selected={false}
              className="py-2 px-2 rounded-lg text-center text-xs font-semibold text-slate-600 hover:text-[#091426] hover:bg-white/70 transition-colors whitespace-nowrap"
            >
              Staff &amp; Admin
            </Link>
          </div>

          <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 mb-2">
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>Student Portal</span>
          </div>

          <h2 className="text-2xl font-bold text-[#091426] tracking-tight">
            Student Sign In
          </h2>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            Sign in with your registered email and password to book a lab slot, check in,
            check out, and view your visit history.
          </p>

          {displayError && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div>
                <p className="font-semibold">Unable to Sign In</p>
                <p className="mt-0.5 leading-relaxed">{displayError}</p>
                {showLegacyNotice && (
                  <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                    Registered before the recent database upgrade? Your older account
                    isn&apos;t migrated yet — please{' '}
                    <Link
                      to="/register"
                      className="font-semibold text-teal-700 hover:underline"
                    >
                      register once
                    </Link>{' '}
                    to activate your login.
                  </p>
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

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="student-email"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                Registered Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="student-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="student@college.edu"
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
                  htmlFor="student-password"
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
                  id="student-password"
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
                  <span>Enter Student Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>
          </form>

          {googlePendingProfile ? (
            <form
              onSubmit={handleCompleteGooglePhone}
              className="mt-5 p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-3"
            >
              <div>
                <p className="text-xs font-bold text-[#091426]">
                  Complete your student profile
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Signed in as <strong>{googlePendingProfile.email}</strong>. Enter your
                  phone number once to finish registration.
                </p>
              </div>
              <input
                type="tel"
                value={googlePhone}
                onChange={(e) => setGooglePhone(e.target.value)}
                placeholder="10-digit mobile number"
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-[#091426]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={googleSubmitting}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs font-semibold"
                >
                  {googleSubmitting ? 'Saving…' : 'Complete & Enter Portal'}
                </button>
                <button
                  type="button"
                  onClick={() => setGooglePendingProfile(null)}
                  className="py-2 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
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
            </>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
          <Link
            to="/register"
            className="font-semibold text-teal-700 hover:underline whitespace-nowrap"
          >
            New student? Register →
          </Link>
          <Link
            to="/admin/login"
            className="text-slate-600 hover:text-[#091426] hover:underline whitespace-nowrap"
          >
            Staff / Admin Login
          </Link>
        </div>
      </section>
    </AuthBackdropLayout>
  );
};
