import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Mail,
  Phone,
  AlertCircle,
  ArrowRight,
  MapPin,
  GraduationCap,
  Loader2,
  UserPlus,
  ShieldCheck,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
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
    isAuthenticated,
    isStaffAuthenticated,
    authLoading,
    authError,
    sections,
    settings,
  } = useLab();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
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
    const cleanPhone = phone.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter your registered college email address.');
      return;
    }
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setError('Please enter your registered phone number (7–15 digits).');
      return;
    }

    setSubmitting(true);
    const res = await studentSignIn(cleanEmail, cleanPhone);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Unable to find a matching student account.');
      return;
    }

    navigate(getSafeStudentRedirect(requestedFrom), { replace: true });
  };

  const displayError = error || authError;
  const isRlsError = Boolean(
    displayError &&
      (displayError.toLowerCase().includes('permission denied') ||
        displayError.toLowerCase().includes('database policy') ||
        displayError.toLowerCase().includes('row-level security'))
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
          One unified portal for student check-in, new student registration, and lab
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
          <p className="text-[11px] text-slate-200 mt-0.5">Check in &amp; out</p>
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
        <span>Permanent PostgreSQL Records</span>
        <span aria-hidden="true">·</span>
        <span>IST (12-Hour) Timestamps</span>
        <span aria-hidden="true">·</span>
        <span>Daily Sheet Ready</span>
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
            Enter your registered email and phone number to check in, check out, and view
            your Innovation Lab visit history.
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
              <div className="space-y-1.5">
                <p className="font-semibold">Unable to Sign In</p>
                <p className="leading-relaxed">{displayError}</p>
                {isRlsError && (
                  <Link
                    to="/admin/login"
                    className="inline-flex items-center gap-1 font-semibold text-[#091426] underline underline-offset-2 hover:text-teal-700"
                  >
                    <span>Unlock desk with Staff &amp; Admin login →</span>
                  </Link>
                )}
              </div>
            </motion.div>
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
              <label
                htmlFor="student-phone"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                Registered Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="student-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g., 9876543210"
                  autoComplete="tel"
                  disabled={submitting}
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#091426] placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 disabled:text-slate-400 transition-colors"
                />
              </div>
            </div>

            <motion.button
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-400 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying in Supabase…</span>
                </>
              ) : (
                <>
                  <span>Enter Student Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>
          </form>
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
