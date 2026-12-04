import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  IdCard,
  Lock,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  MapPin,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
import { useLab } from '../../context/LabContext';

const SAVED_ROLL_KEY = 'innolab_saved_roll';

function readSavedRoll(): string {
  try {
    return window.localStorage.getItem(SAVED_ROLL_KEY) || '';
  } catch {
    return '';
  }
}

export const StudentLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const {
    loginStudent,
    isStudentAuthenticated,
    isAdminAuthenticated,
    isInChargeAuthenticated,
    sections,
    settings,
  } = useLab();

  const [rollNumber, setRollNumber] = useState<string>(() => readSavedRoll());
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState<string | null>(null);

  if (isStudentAuthenticated) {
    return <Navigate to="/student/dashboard" replace />;
  }
  if (isAdminAuthenticated) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (isInChargeAuthenticated) {
    return <Navigate to="/incharge/schedule" replace />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginStudent(rollNumber, pin);
    if (!res.ok) {
      setError(res.error || 'Sign in failed.');
      return;
    }
    try {
      if (rememberDevice) {
        window.localStorage.setItem(SAVED_ROLL_KEY, rollNumber.trim().toUpperCase());
      } else {
        window.localStorage.removeItem(SAVED_ROLL_KEY);
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
    navigate('/student/dashboard');
  };

  const applyDemoAccount = (demoRoll: string, demoPin: string) => {
    setRollNumber(demoRoll);
    setPin(demoPin);
    setError(null);
  };

  const totalSeats = sections.reduce((sum, s) => sum + s.totalSeats, 0);
  const totalFree = sections.reduce((sum, s) => sum + s.freeSeats, 0);

  const leftHero = (
    <div className="max-w-xl space-y-6">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tracking-wide">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>{settings.institutionName} · Vedam, Gurugram</span>
        </p>

        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12] drop-shadow-sm">
          Reserve bench seats and check in inside the Innovation Lab
        </h1>

        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
          Sign in with your college roll number to book workstations across Robo Station,
          Drone Dock, and AI Zone, verify location within {settings.geofenceRadiusMeters}{' '}
          metres, and manage active lab passes.
        </p>
      </div>

      {/* Live Unboxed Facility Occupancy Strip */}
      <div className="pt-6 border-t border-white/20">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <span className="text-xs font-medium text-slate-300">
            Live Workstation Capacity
          </span>
          <span className="text-xs font-mono font-semibold text-teal-300 tabular-nums">
            {totalFree} available of {totalSeats} seats
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {sections.map((sec, idx) => {
            const occupied = sec.totalSeats - sec.freeSeats;
            const pct = Math.round((occupied / sec.totalSeats) * 100);
            return (
              <motion.div
                key={sec.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.38,
                  delay: 0.12 + idx * 0.06,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="p-3.5 rounded-xl bg-[#091426]/55 backdrop-blur-md border border-white/15"
              >
                <p className="text-sm font-semibold text-white truncate">{sec.name}</p>
                <p className="text-xs font-mono text-slate-300 tabular-nums mt-0.5">
                  {sec.freeSeats} free / {sec.totalSeats} seats
                </p>
                <div className="mt-2.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                  <motion.div
                    initial={prefersReducedMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: 0.65,
                      delay: 0.22 + idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ width: `${pct}%`, transformOrigin: 'left center' }}
                    className={`h-full rounded-full ${
                      pct >= 95
                        ? 'bg-[#E1524B]'
                        : pct >= 70
                        ? 'bg-amber-400'
                        : 'bg-teal-400'
                    }`}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-slate-300/90 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>{settings.geofenceRadiusMeters}m GPS Geofence</span>
        <span aria-hidden="true">·</span>
        <span>{settings.checkInWindowMinutes}-min Check-in Window</span>
        <span aria-hidden="true">·</span>
        <span>Printable Seat Passes</span>
      </p>
    </div>
  );

  return (
    <AuthBackdropLayout
      activeRoute="login"
      topAction={{ label: 'New Student Pass', to: '/register', variant: 'primary' }}
      leftContent={leftHero}
    >
      <section className="bg-white/95 backdrop-blur-xl border border-white/60 shadow-[0_24px_60px_-15px_rgba(9,20,38,0.5)] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
        <div>
          {/* 3-Portal Switcher */}
          <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-lg mb-6 gap-1">
            <span className="py-2 px-2 rounded-md bg-white text-[#091426] text-xs font-semibold text-center shadow-xs whitespace-nowrap">
              Student Login
            </span>
            <Link
              to="/register"
              className="py-2 px-2 rounded-md text-slate-600 hover:text-[#091426] text-xs font-semibold text-center transition-colors whitespace-nowrap"
            >
              Register
            </Link>
            <Link
              to="/admin/login"
              className="py-2 px-2 rounded-md text-slate-600 hover:text-[#091426] text-xs font-semibold text-center transition-colors whitespace-nowrap"
            >
              Staff &amp; Admin
            </Link>
          </div>

          <h2 className="text-2xl font-bold text-[#091426] tracking-tight">
            Sign in to InnoLab
          </h2>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            Authentication is required before accessing seat booking, passes, or lab
            schedules.
          </p>

          {error && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div>
                <p className="font-semibold">Authentication Failed</p>
                <p className="mt-0.5 leading-relaxed">{error}</p>
              </div>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-roll"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                College Roll Number
              </label>
              <div className="relative">
                <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-roll"
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="e.g., ME21B042"
                  autoComplete="username"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <label
                  htmlFor="login-pin"
                  className="block text-xs font-semibold text-[#091426]"
                >
                  4-Digit PIN
                </label>
                <span className="text-[11px] text-slate-500 whitespace-nowrap">
                  Required for PIN-protected passes
                </span>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Enter 4-digit PIN"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tracking-widest placeholder:tracking-normal placeholder:font-sans text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-[#091426] transition-colors"
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#091426] focus:ring-[#091426]"
              />
              <span>Remember my roll number on this workstation</span>
            </label>

            <motion.button
              whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
              type="submit"
              className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Sign In to Student Portal</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </form>

          {/* Quick Demo Credentials Fill (Still Requires Explicit Submit) */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Demo Student Credentials
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => applyDemoAccount('ME21B042', '1234')}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/60 hover:border-teal-500/60 hover:bg-teal-50/40 transition-colors"
              >
                <p className="text-xs font-semibold text-[#091426]">Rahul Sharma</p>
                <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                  ME21B042 · PIN 1234
                </p>
              </button>
              <button
                type="button"
                onClick={() => applyDemoAccount('CS22B104', '4321')}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/60 hover:border-teal-500/60 hover:bg-teal-50/40 transition-colors"
              >
                <p className="text-xs font-semibold text-[#091426]">Ananya Verma</p>
                <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                  CS22B104 · PIN 4321
                </p>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500">First visit to InnoLab?</span>
          <Link
            to="/register"
            className="font-semibold text-[#091426] hover:text-teal-700 hover:underline whitespace-nowrap transition-colors"
          >
            Register Student Pass →
          </Link>
        </div>
      </section>
    </AuthBackdropLayout>
  );
};
