import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  FlaskConical,
  MapPin,
  Loader2,
} from 'lucide-react';
import { AuthBackdropLayout } from '../../components/layouts/AuthBackdropLayout';
import { GoogleSignInButton } from '../../components/common/GoogleSignInButton';
import { useLab } from '../../context/LabContext';

export const StudentRegistrationPage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const {
    registerStudent,
    studentSignInWithGoogle,
    sections,
    saving,
    students,
    isStaffAuthenticated,
  } = useLab();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [consentChecked, setConsentChecked] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googlePendingProfile, setGooglePendingProfile] = useState<{
    name: string;
    email: string;
  } | null>(null);
  const [googlePhone, setGooglePhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isBusy = submitting || saving || googleSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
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
    if (!isStaffAuthenticated) {
      if (password.length < 6) {
        setError('Please create a password (at least 6 characters).');
        return;
      }
      if (!consentChecked) {
        setError('Please confirm Innovation Lab permission and accurate contact details.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const pwdToSend = password;
      const result = await registerStudent({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password: isStaffAuthenticated ? undefined : pwdToSend,
      });

      if (!result.ok) {
        setError(result.error || 'Unable to register student.');
        return;
      }

      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      navigate('/student/book', { replace: !isStaffAuthenticated });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleRegister = async () => {
    if (isBusy) return;
    setError(null);
    setGoogleSubmitting(true);
    const res = await studentSignInWithGoogle();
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

    navigate('/student/book', { replace: true });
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
    navigate('/student/book', { replace: true });
  };

  const leftHero = (
    <div className="max-w-xl space-y-6">
      <div className="space-y-3">
        <p className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tracking-wide">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>Student Registry · Vedam, Gurugram</span>
        </p>

        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-[1.15] drop-shadow-sm">
          Create your student account to book a lab slot
        </h1>

        <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
          Register once with your name, email, phone, and password. Your account is saved
          permanently so you can book seats, check in, check out, and track your visit
          history in IST.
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
              Currently registered:{' '}
              <strong className="font-mono text-white">{students.length}</strong> students
            </span>
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
          <span>Instant access to check in &amp; book your workstation right after registering</span>
        </div>
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
          <span>Duplicate email addresses and phone numbers are blocked automatically</span>
        </div>
      </div>
    </div>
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

        <p className="text-xs font-semibold text-teal-700">New Student Account</p>
        <h2 className="text-2xl font-bold text-[#091426] tracking-tight mt-0.5">
          Student Registration
        </h2>
        <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
          {isStaffAuthenticated
            ? 'Add a new student directly to the directory. Inputs are trimmed and emails are saved in lowercase.'
            : 'Register your student account to start booking Innovation Lab slots immediately.'}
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
              <p className="font-semibold">Could Not Complete Registration</p>
              <p className="mt-0.5 leading-relaxed">{error}</p>
            </div>
          </motion.div>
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
                autoComplete="name"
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
                autoComplete="email"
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
                autoComplete="tel"
                disabled={isBusy}
                required
                className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#091426] placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 transition-colors"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Must be unique (7–15 digits).
            </p>
          </div>

          {!isStaffAuthenticated && (
            <>
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-semibold text-[#091426] mb-1.5"
                >
                  Create Password <span className="text-[#E1524B]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="At least 6 characters"
                    autoComplete="new-password"
                    minLength={6}
                    disabled={isBusy}
                    required
                    className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-[#091426] disabled:bg-slate-50 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    disabled={isBusy}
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

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => {
                    setConsentChecked(e.target.checked);
                    if (error) setError(null);
                  }}
                  disabled={isBusy}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#091426] focus:ring-teal-500"
                />
                <span className="leading-relaxed">
                  I agree to follow College Innovation Lab guidelines and save my details
                  for slot booking and attendance records.
                </span>
              </label>
            </>
          )}

          <motion.button
            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
            type="submit"
            disabled={isBusy}
            className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-400 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Account…</span>
              </>
            ) : (
              <>
                <span>
                  {isStaffAuthenticated
                    ? 'Save Student & Proceed to Check-In'
                    : 'Register & Book a Slot'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </motion.button>
        </form>

        {!isStaffAuthenticated && (
          googlePendingProfile ? (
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
                  {googleSubmitting ? 'Saving…' : 'Complete & Book a Slot'}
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
                  onClick={() => void handleGoogleRegister()}
                  loading={googleSubmitting}
                  disabled={submitting || saving}
                  label="Register with Google"
                />
              </div>
            </>
          )
        )}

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
