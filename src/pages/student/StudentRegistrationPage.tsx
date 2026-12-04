import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  IdCard,
  Lock,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  FlaskConical,
  Eye,
  EyeOff,
  MapPin,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
import { useLab } from '../../context/LabContext';

export const StudentRegistrationPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const {
    registerStudent,
    sections,
    settings,
    isStudentAuthenticated,
    isAdminAuthenticated,
    isInChargeAuthenticated,
  } = useLab();

  const [rollNumber, setRollNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [department, setDepartment] = useState('Computer Science');
  const [year, setYear] = useState('3rd Year');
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
    const result = registerStudent({
      rollNumber,
      fullName,
      pin,
      department,
      year,
    });
    if (!result.ok) {
      setError(result.error || 'Unable to register.');
      return;
    }
    navigate('/student/dashboard');
  };

  const leftHero = (
    <div className="max-w-xl space-y-6">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tracking-wide">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>One-Time Pass Setup · Vedam, Gurugram</span>
        </p>

        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.15] drop-shadow-sm">
          Unlock all three specialized Innovation Lab zones
        </h1>

        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
          Register your college roll number once to reserve workstations across our
          Robotics, Drone, and AI bays with instant pass slips.
        </p>
      </div>

      {/* Specialized Bays Frosted List */}
      <div className="space-y-3 pt-2">
        {sections.map((sec, idx) => (
          <motion.div
            key={sec.id}
            initial={prefersReducedMotion ? false : { opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              duration: 0.38,
              delay: 0.1 + idx * 0.07,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="flex items-center gap-4 p-3 rounded-xl bg-[#091426]/60 backdrop-blur-md border border-white/15"
          >
            {sec.imageUrl ? (
              <img
                src={sec.imageUrl}
                alt={sec.name}
                referrerPolicy="no-referrer"
                className="w-20 h-14 rounded-lg object-cover border border-white/15 shrink-0 bg-slate-800"
              />
            ) : (
              <div className="w-20 h-14 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <FlaskConical className="w-5 h-5 text-slate-300" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-white truncate">{sec.name}</p>
                <span className="text-xs font-mono font-semibold text-teal-300 tabular-nums shrink-0">
                  {sec.totalSeats} seats
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 truncate">{sec.description}</p>
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                Lead: {sec.supervisor}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="pt-4 border-t border-white/15 space-y-2 text-xs text-slate-200">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
          <span>
            {settings.geofenceRadiusMeters}-metre GPS check-in within{' '}
            {settings.checkInWindowMinutes} minutes of slot start
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
          <span>
            Instant booking reference, downloadable pass slip, and manual desk fallback
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <AuthBackdropLayout
      activeRoute="register"
      topAction={{ label: 'Sign In', to: '/login', variant: 'secondary' }}
      leftContent={leftHero}
    >
      <section className="bg-white/95 backdrop-blur-xl border border-white/60 shadow-[0_24px_60px_-15px_rgba(9,20,38,0.5)] rounded-2xl p-6 sm:p-8">
        {/* 3-Portal Switcher */}
        <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-lg mb-6 gap-1">
          <Link
            to="/login"
            className="py-2 px-2 rounded-md text-slate-600 hover:text-[#091426] text-xs font-semibold text-center transition-colors whitespace-nowrap"
          >
            Student Login
          </Link>
          <span className="py-2 px-2 rounded-md bg-white text-[#091426] text-xs font-semibold text-center shadow-xs whitespace-nowrap">
            Register
          </span>
          <Link
            to="/admin/login"
            className="py-2 px-2 rounded-md text-slate-600 hover:text-[#091426] text-xs font-semibold text-center transition-colors whitespace-nowrap"
          >
            Staff &amp; Admin
          </Link>
        </div>

        <p className="text-xs font-semibold text-teal-700">One-Time Pass Setup</p>
        <h2 className="text-2xl font-bold text-[#091426] tracking-tight mt-0.5">
          Student Registration
        </h2>
        <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
          Register once with your college roll number to unlock seat reservations across
          Robotics, Drone, and AI bays.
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
              <p className="font-semibold">Registration Notice</p>
              <p className="mt-0.5">{error}</p>
              <Link
                to="/login"
                className="inline-block mt-1.5 font-semibold text-[#091426] underline"
              >
                Go to Student Login →
              </Link>
            </div>
          </motion.div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label
              htmlFor="reg-roll"
              className="block text-xs font-semibold text-[#091426] mb-1.5"
            >
              Roll Number
            </label>
            <div className="relative">
              <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-roll"
                type="text"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g., CS23B104"
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] transition-colors"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-name"
              className="block text-xs font-semibold text-[#091426] mb-1.5"
            >
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Divya Krishnan"
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="reg-dept"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                Department
              </label>
              <select
                id="reg-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426]"
              >
                <option value="Computer Science">Computer Science</option>
                <option value="Mechanical Engineering">Mechanical Engineering</option>
                <option value="Electronics & Comm.">Electronics &amp; Comm.</option>
                <option value="Aerospace Engineering">Aerospace Engineering</option>
                <option value="Electrical Engineering">Electrical Engineering</option>
                <option value="AI & Data Science">AI &amp; Data Science</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="reg-year"
                className="block text-xs font-semibold text-[#091426] mb-1.5"
              >
                Academic Year
              </label>
              <select
                id="reg-year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426]"
              >
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="reg-pin"
                className="block text-xs font-semibold text-[#091426]"
              >
                4-Digit Security PIN
              </label>
              <span className="text-[11px] text-slate-500">
                {settings.requirePinForLogin ? 'Required' : 'Recommended'}
              </span>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Choose a 4-digit PIN"
                required={settings.requirePinForLogin}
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

          <p className="text-xs text-slate-500 leading-relaxed pt-0.5">
            InnoLab stores only your Roll Number, Name, Department, and booking attendance
            history for seat allocation.
          </p>

          <motion.button
            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
            type="submit"
            className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>Create Student Pass &amp; Enter Lab</span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500">Already registered?</span>
          <Link
            to="/login"
            className="font-semibold text-[#091426] hover:text-teal-700 hover:underline whitespace-nowrap transition-colors"
          >
            Sign In Instead →
          </Link>
        </div>
      </section>
    </AuthBackdropLayout>
  );
};
