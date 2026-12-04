import React, { useState } from 'react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ShieldCheck,
  Lock,
  User,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  MapPin,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
import { useLab } from '../../context/LabContext';
import { StaffRole } from '../../types/lab';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const {
    loginAdmin,
    isAdminAuthenticated,
    isInChargeAuthenticated,
    isStudentAuthenticated,
    settings,
  } = useLab();

  const initialRole: StaffRole =
    searchParams.get('role') === 'incharge' ||
    (location.state as { role?: StaffRole } | null)?.role === 'incharge'
      ? 'incharge'
      : 'admin';

  const [role, setRole] = useState<StaffRole>(initialRole);
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAdminAuthenticated) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (isInChargeAuthenticated) {
    return <Navigate to="/incharge/schedule" replace />;
  }
  if (isStudentAuthenticated) {
    return <Navigate to="/student/dashboard" replace />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginAdmin(staffId, password, role);
    if (!res.ok) {
      setError(res.error || 'Invalid credentials.');
      return;
    }
    navigate(res.role === 'admin' ? '/admin/dashboard' : '/incharge/schedule');
  };

  const applyDemoStaff = (targetRole: StaffRole) => {
    setRole(targetRole);
    setStaffId(targetRole === 'admin' ? 'FAC-IL-01' : 'LAB-IC-02');
    setPassword('innolab2026');
    setError(null);
  };

  const leftHero = (
    <div className="max-w-xl space-y-6">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tracking-wide">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>{settings.institutionName} · Operations &amp; Duty Desk</span>
        </p>

        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] drop-shadow-sm">
          Facility capacity controls and live entry verification
        </h1>

        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
          Authorized faculty administrators and duty lab in-charge personnel sign in here
          to manage lab bays, time windows, student access, and manual desk check-ins.
        </p>
      </div>

      <div className="pt-6 border-t border-white/20 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className={`p-4 rounded-xl backdrop-blur-md border transition-colors ${
            role === 'admin'
              ? 'bg-[#091426]/70 border-teal-400/70'
              : 'bg-[#091426]/45 border-white/15'
          }`}
        >
          <p className="text-sm font-semibold text-white">Lab Administrator</p>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            Bay capacities, geofence rules, student restrictions, notices, and analytics
          </p>
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className={`p-4 rounded-xl backdrop-blur-md border transition-colors ${
            role === 'incharge'
              ? 'bg-[#091426]/70 border-teal-400/70'
              : 'bg-[#091426]/45 border-white/15'
          }`}
        >
          <p className="text-sm font-semibold text-white">Lab In-Charge Desk</p>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            Daily slot roster, ID verification lookup, and indoor GPS exception overrides
          </p>
        </motion.div>
      </div>
    </div>
  );

  return (
    <AuthBackdropLayout
      activeRoute="admin"
      topAction={{ label: 'Student Portal', to: '/login', variant: 'secondary' }}
      leftContent={leftHero}
    >
      <section className="bg-white/95 backdrop-blur-xl border border-white/60 shadow-[0_24px_60px_-15px_rgba(9,20,38,0.5)] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
        <div>
          {/* 3-Portal Switcher */}
          <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-lg mb-6 gap-1">
            <Link
              to="/login"
              className="py-2 px-2 rounded-md text-slate-600 hover:text-[#091426] text-xs font-semibold text-center transition-colors whitespace-nowrap"
            >
              Student Login
            </Link>
            <Link
              to="/register"
              className="py-2 px-2 rounded-md text-slate-600 hover:text-[#091426] text-xs font-semibold text-center transition-colors whitespace-nowrap"
            >
              Register
            </Link>
            <span className="py-2 px-2 rounded-md bg-white text-[#091426] text-xs font-semibold text-center shadow-xs whitespace-nowrap">
              Staff &amp; Admin
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-[#091426]">
            <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
            <h2 className="text-2xl font-bold tracking-tight">
              Staff &amp; Admin Sign In
            </h2>
          </div>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            Select your operational role and authenticate with your assigned Staff ID.
          </p>

          {/* Role Toggle */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg mt-5 gap-1">
            <button
              type="button"
              onClick={() => {
                setRole('admin');
                setError(null);
              }}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                role === 'admin'
                  ? 'bg-white text-[#091426] shadow-xs'
                  : 'text-slate-600 hover:text-[#091426]'
              }`}
            >
              Lab Administrator
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('incharge');
                setError(null);
              }}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                role === 'incharge'
                  ? 'bg-white text-[#091426] shadow-xs'
                  : 'text-slate-600 hover:text-[#091426]'
              }`}
            >
              Lab In-Charge
            </button>
          </div>

          {error && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              role="alert"
              className="mt-4 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="staff-id"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                Staff ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-id"
                  type="text"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  placeholder={role === 'admin' ? 'FAC-IL-01' : 'LAB-IC-02'}
                  autoComplete="username"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter staff password"
                  autoComplete="current-password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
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
              className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>
                {role === 'admin'
                  ? 'Sign In to Admin Console'
                  : 'Sign In to In-Charge Desk'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </form>

          {/* Demo Staff Credentials Quick-Fill */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Demo Staff Credentials (Password:{' '}
              <span className="font-mono">innolab2026</span>)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => applyDemoStaff('admin')}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/60 hover:border-teal-500/60 hover:bg-teal-50/40 transition-colors"
              >
                <p className="text-xs font-semibold text-[#091426]">Lab Administrator</p>
                <p className="text-[11px] font-mono text-slate-500">FAC-IL-01</p>
              </button>
              <button
                type="button"
                onClick={() => applyDemoStaff('incharge')}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/60 hover:border-teal-500/60 hover:bg-teal-50/40 transition-colors"
              >
                <p className="text-xs font-semibold text-[#091426]">Lab In-Charge</p>
                <p className="text-[11px] font-mono text-slate-500">LAB-IC-02</p>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500">Booking a seat as a student?</span>
          <Link
            to="/login"
            className="font-semibold text-[#091426] hover:text-teal-700 hover:underline whitespace-nowrap transition-colors"
          >
            Student Login →
          </Link>
        </div>
      </section>
    </AuthBackdropLayout>
  );
};
