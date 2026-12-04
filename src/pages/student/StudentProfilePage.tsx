import React, { useState } from 'react';
import {
  User,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

const DEPARTMENTS = [
  'Computer Science',
  'Mechanical Engineering',
  'Electronics & Comm.',
  'Electrical Engineering',
  'Aerospace Engineering',
  'Artificial Intelligence',
  'Civil Engineering',
  'Mechatronics',
];

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'M.Tech / PG', 'Ph.D'];

export const StudentProfilePage: React.FC = () => {
  const { currentStudent, settings, updateStudentProfile, changeStudentPin } = useLab();

  const [fullName, setFullName] = useState(currentStudent.fullName);
  const [department, setDepartment] = useState(currentStudent.department);
  const [year, setYear] = useState(currentStudent.year);
  const [email, setEmail] = useState(currentStudent.email);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [pinMsg, setPinMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const hasPin = Boolean(currentStudent.pin);
  const loggedHours =
    Math.max(0, currentStudent.totalBookings - currentStudent.noShows) * 2;
  const attendancePct =
    currentStudent.totalBookings > 0
      ? Math.round(
          ((currentStudent.totalBookings - currentStudent.noShows) /
            currentStudent.totalBookings) *
            100
        )
      : 100;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    window.setTimeout(() => {
      const res = updateStudentProfile({ fullName, department, year, email });
      setSavingProfile(false);
      if (res.ok) {
        setProfileMsg({ ok: true, text: 'Profile details updated successfully.' });
      } else {
        setProfileMsg({ ok: false, text: res.error || 'Could not update profile.' });
      }
    }, 180);
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (!/^\d{4}$/.test(newPin)) {
      setPinMsg({ ok: false, text: 'New PIN must be exactly 4 numeric digits.' });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg({ ok: false, text: 'New PIN and confirmation do not match.' });
      return;
    }
    setSavingPin(true);
    window.setTimeout(() => {
      const res = changeStudentPin(currentPin, newPin);
      setSavingPin(false);
      if (res.ok) {
        setCurrentPin('');
        setNewPin('');
        setConfirmPin('');
        setPinMsg({ ok: true, text: 'Your 4-digit security PIN has been updated.' });
      } else {
        setPinMsg({ ok: false, text: res.error || 'Could not update PIN.' });
      }
    }, 180);
  };

  const handleRemovePin = () => {
    setPinMsg(null);
    const res = changeStudentPin(currentPin, '');
    if (res.ok) {
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinMsg({ ok: true, text: 'PIN removed. Sign in using Roll Number only.' });
    } else {
      setPinMsg({ ok: false, text: res.error || 'Enter your current PIN to remove it.' });
    }
  };

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-6">
        {/* Identity Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#091426] text-teal-300 text-base font-bold flex items-center justify-center shrink-0">
              {currentStudent.initials}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#091426] tracking-tight truncate">
                {currentStudent.fullName}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                <span className="font-mono text-[#091426]">
                  {currentStudent.rollNumber}
                </span>{' '}
                · Registered {currentStudent.registeredAt}
              </p>
            </div>
          </div>
          <StatusBadge status={currentStudent.status} />
        </div>

        {/* Account Standing Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Bookings
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {currentStudent.totalBookings}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Logged Lab Hours
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {loggedHours}h
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              No-shows
            </p>
            <p
              className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                currentStudent.noShows > 0 ? 'text-[#E1524B]' : 'text-[#091426]'
              }`}
            >
              {currentStudent.noShows}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Attendance Score
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
              {attendancePct}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Personal Details Form */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <User className="w-4 h-4 text-teal-600" />
              <div>
                <h2 className="text-sm font-bold text-[#091426]">Student Details</h2>
                <p className="text-xs text-slate-500">
                  Keep your academic record accurate for entry pass verification
                </p>
              </div>
            </div>

            {profileMsg && (
              <div
                className={`mt-4 p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                  profileMsg.ok
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {profileMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{profileMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-roll"
                    className="block text-xs font-semibold text-[#091426] mb-1.5"
                  >
                    Roll Number
                  </label>
                  <input
                    id="profile-roll"
                    type="text"
                    value={currentStudent.rollNumber}
                    readOnly
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-mono text-slate-500 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold text-[#091426] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-dept"
                    className="block text-xs font-semibold text-[#091426] mb-1.5"
                  >
                    Department
                  </label>
                  <select
                    id="profile-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                  >
                    {!DEPARTMENTS.includes(department) && (
                      <option value={department}>{department}</option>
                    )}
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="profile-year"
                    className="block text-xs font-semibold text-[#091426] mb-1.5"
                  >
                    Academic Year
                  </label>
                  <select
                    id="profile-year"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                  >
                    {!YEARS.includes(year) && <option value={year}>{year}</option>}
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="block text-xs font-semibold text-[#091426] mb-1.5"
                >
                  College Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#091426] focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{savingProfile ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Security PIN Form */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-teal-600" />
                <div>
                  <h2 className="text-sm font-bold text-[#091426]">
                    {hasPin ? 'Change 4-Digit PIN' : 'Set 4-Digit PIN'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {hasPin ? 'PIN protection enabled' : 'No login PIN set'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPins((s) => !s)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#091426]"
              >
                {showPins ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPins ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            {pinMsg && (
              <div
                className={`mt-4 p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                  pinMsg.ok
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {pinMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{pinMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleSavePin} className="mt-4 space-y-3.5">
              {hasPin && (
                <div>
                  <label
                    htmlFor="pin-current"
                    className="block text-xs font-semibold text-[#091426] mb-1"
                  >
                    Current PIN
                  </label>
                  <input
                    id="pin-current"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={4}
                    value={currentPin}
                    onChange={(e) =>
                      setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    required
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tracking-[0.35em] text-[#091426] focus:outline-none focus:border-teal-600"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="pin-new"
                  className="block text-xs font-semibold text-[#091426] mb-1"
                >
                  New 4-Digit PIN
                </label>
                <input
                  id="pin-new"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) =>
                    setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="••••"
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tracking-[0.35em] text-[#091426] focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="pin-confirm"
                  className="block text-xs font-semibold text-[#091426] mb-1"
                >
                  Confirm New PIN
                </label>
                <input
                  id="pin-confirm"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) =>
                    setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="••••"
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tracking-[0.35em] text-[#091426] focus:outline-none focus:border-teal-600"
                />
              </div>

              <button
                type="submit"
                disabled={savingPin}
                className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {savingPin ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-teal-400" />
                )}
                <span>{hasPin ? 'Update Security PIN' : 'Enable PIN Lock'}</span>
              </button>

              {hasPin && !settings.requirePinForLogin && (
                <button
                  type="button"
                  onClick={handleRemovePin}
                  className="w-full py-2 px-3 rounded-lg border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-slate-600 text-xs font-semibold transition-colors"
                >
                  Remove PIN (require current PIN above)
                </button>
              )}

              {settings.requirePinForLogin && (
                <p className="text-[11px] text-slate-500 pt-1">
                  Lab security policy currently requires a 4-digit PIN for student login.
                </p>
              )}
            </form>
          </section>
        </div>
      </div>
    </StudentLayout>
  );
};
