import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  User,
  Mail,
  Phone,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  FlaskConical,
  MapPin,
  Loader2,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
import { useLab } from '../../context/LabContext';

export const StudentRegistrationPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const { registerStudent, sections, saving, students, isStaffAuthenticated } = useLab();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdName, setCreatedName] = useState<string | null>(null);

  const isBusy = submitting || saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setCreatedName(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      setError('Please enter the student full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    const phoneDigits = cleanPhone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      setError('Please enter a valid phone number (7–15 digits).');
      return;
    }

    setSubmitting(true);
    const result = await registerStudent({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error || 'Unable to register student.');
      return;
    }

    setCreatedName(result.data?.name || cleanName);
    setName('');
    setEmail('');
    setPhone('');
    navigate('/student/book');
  };

  const leftHero = (
    <div className="max-w-xl space-y-6">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tracking-wide">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>Student Registry · Vedam, Gurugram</span>
        </p>

        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.15] drop-shadow-sm">
          Register a student for Innovation Lab access
        </h1>

        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
          Each student is stored once in the permanent Supabase directory with unique
          email and phone verification so check-ins and daily sheets stay accurate.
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
                  {sec.freeSeats}/{sec.totalSeats} free
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5 truncate">{sec.description}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="pt-4 border-t border-white/15 space-y-2 text-xs text-slate-200">
        {isStaffAuthenticated && (
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
            <span>
              Currently registered in database:{' '}
              <strong className="font-mono text-white">{students.length}</strong> students
            </span>
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
          <span>Duplicate email addresses and phone numbers are blocked automatically</span>
        </div>
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
          <span>Saved permanently to PostgreSQL for instant check-in &amp; daily sheets</span>
        </div>
      </div>
    </div>
  );

  const isRlsError = Boolean(
    error &&
      (error.toLowerCase().includes('permission denied') ||
        error.toLowerCase().includes('database policy') ||
        error.toLowerCase().includes('row-level security'))
  );

  return (
    <AuthBackdropLayout
      activeRoute="register"
      showNav={isStaffAuthenticated}
      topAction={
        isStaffAuthenticated
          ? { label: 'Back to Portal', to: '/student/dashboard', variant: 'secondary' }
          : { label: 'Staff & Admin', to: '/admin/login', variant: 'secondary' }
      }
      leftContent={leftHero}
    >
      <section className="bg-white/95 backdrop-blur-xl border border-white/60 shadow-[0_24px_60px_-15px_rgba(9,20,38,0.5)] rounded-2xl p-6 sm:p-8">
        {!isStaffAuthenticated && (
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
              aria-selected={true}
              className="py-2 px-2 rounded-lg text-center text-xs font-semibold bg-[#091426] text-white shadow-xs transition-colors whitespace-nowrap"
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
        )}

        <p className="text-xs font-semibold text-teal-700">Permanent Student Record</p>
        <h2 className="text-2xl font-bold text-[#091426] tracking-tight mt-0.5">
          Student Registration
        </h2>
        <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
          Register directly into the <code className="font-mono text-xs text-[#091426]">students</code> table.
          Inputs are trimmed and emails are saved in lowercase.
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
            <div className="space-y-1.5">
              <p className="font-semibold">Could Not Register Student</p>
              <p className="leading-relaxed">{error}</p>
              {isRlsError && !isStaffAuthenticated && (
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1 font-semibold text-[#091426] underline underline-offset-2 hover:text-teal-700"
                >
                  <span>Sign in as Staff &amp; Admin to register students →</span>
                </Link>
              )}
            </div>
          </motion.div>
        )}

        {createdName && (
          <div className="mt-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{createdName} registered successfully.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="reg-name"
              className="block text-xs font-semibold text-[#091426] mb-1.5"
            >
              Full Name <span className="text-[#E1524B]">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., Divya Krishnan"
                disabled={isBusy}
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 transition-colors"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-xs font-semibold text-[#091426] mb-1.5"
            >
              Email Address <span className="text-[#E1524B]">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., divya.k@college.edu"
                disabled={isBusy}
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 transition-colors"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Must be unique. Saved in lowercase automatically.
            </p>
          </div>

          <div>
            <label
              htmlFor="reg-phone"
              className="block text-xs font-semibold text-[#091426] mb-1.5"
            >
              Phone Number <span className="text-[#E1524B]">*</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., 9876543210"
                disabled={isBusy}
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#091426] placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 transition-colors"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Must be unique (7–15 digits).
            </p>
          </div>

          <motion.button
            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
            type="submit"
            disabled={isBusy}
            className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-400 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {isBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving to Supabase…</span>
              </>
            ) : (
              <>
                <span>Save Student &amp; Proceed to Check-In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </motion.button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
          {isStaffAuthenticated ? (
            <>
              <Link
                to="/admin/students"
                className="text-slate-600 hover:text-[#091426] hover:underline"
              >
                View all students ({students.length})
              </Link>
              <Link
                to="/student/dashboard"
                className="font-semibold text-[#091426] hover:text-teal-700 hover:underline whitespace-nowrap transition-colors"
              >
                Check-In Desk →
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="font-semibold text-teal-700 hover:underline whitespace-nowrap"
              >
                Already registered? Student Login →
              </Link>
              <Link
                to="/admin/login"
                className="text-slate-600 hover:text-[#091426] hover:underline whitespace-nowrap"
              >
                Staff &amp; Admin
              </Link>
            </>
          )}
        </div>
      </section>
    </AuthBackdropLayout>
  );
};
