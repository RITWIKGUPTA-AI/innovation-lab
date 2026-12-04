import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Loader2,
  LogOut,
  UserPlus,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const StudentProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    students,
    currentStudent,
    setCurrentStudentId,
    updateStudentProfile,
    authUser,
    isStaffAuthenticated,
    signOut,
    signingOut,
    saving,
  } = useLab();

  const [name, setName] = useState(currentStudent?.name || '');
  const [email, setEmail] = useState(currentStudent?.email || '');
  const [phone, setPhone] = useState(currentStudent?.phone || '');
  const [submitting, setSubmitting] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  useEffect(() => {
    setName(currentStudent?.name || '');
    setEmail(currentStudent?.email || '');
    setPhone(currentStudent?.phone || '');
    setProfileMsg(null);
  }, [currentStudent]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent || submitting || saving) return;
    setProfileMsg(null);
    setSubmitting(true);
    const res = await updateStudentProfile(currentStudent.id, {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
    });
    setSubmitting(false);

    if (res.ok) {
      setProfileMsg({
        ok: true,
        text: 'Student record saved permanently to Supabase.',
      });
    } else {
      setProfileMsg({
        ok: false,
        text: res.error || 'Could not update student record.',
      });
    }
  };

  const handleSignOut = async () => {
    const res = await signOut();
    if (res.ok) {
      navigate('/login', { replace: true });
    }
  };

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-6">
        {/* Identity Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-[#091426] text-teal-300 text-base font-bold flex items-center justify-center shrink-0">
              {currentStudent?.initials || authUser?.initials || 'ST'}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#091426] tracking-tight truncate">
                {currentStudent?.name || 'Student Profile'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {currentStudent
                  ? `Registered ${currentStudent.registeredAt}`
                  : 'Select or register a student record'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isStaffAuthenticated && students.length > 0 && (
              <select
                value={currentStudent?.id || ''}
                onChange={(e) => setCurrentStudentId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#091426]"
              >
                {students.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name} ({stu.phone})
                  </option>
                ))}
              </select>
            )}
            {currentStudent && <StatusBadge status={currentStudent.status} />}
          </div>
        </div>

        {/* Account Standing Strip */}
        {currentStudent && (
          <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-3 divide-x divide-slate-100">
            <div className="px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total Visits
              </p>
              <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
                {currentStudent.totalBookings}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Completed
              </p>
              <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
                {currentStudent.completedVisits}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Open Visit
              </p>
              <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
                {currentStudent.hasOpenVisit ? 'Active' : 'None'}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Edit Student Record Form */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <User className="w-4 h-4 text-teal-600" />
                <div>
                  <h2 className="text-sm font-bold text-[#091426]">
                    Student Database Record
                  </h2>
                  <p className="text-xs text-slate-500">
                    Updates <code className="font-mono">students</code> (name, email, phone)
                  </p>
                </div>
              </div>
              {isStaffAuthenticated && (
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add New</span>
                </Link>
              )}
            </div>

            {!currentStudent ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No students registered yet.{' '}
                <Link to="/register" className="font-semibold text-[#091426] underline">
                  Register a student →
                </Link>
              </div>
            ) : (
              <>
                {profileMsg && (
                  <div
                    role="alert"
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
                  <div>
                    <label
                      htmlFor="profile-id"
                      className="block text-xs font-semibold text-[#091426] mb-1.5"
                    >
                      Student ID (UUID)
                    </label>
                    <input
                      id="profile-id"
                      type="text"
                      value={currentStudent.id}
                      readOnly
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono text-slate-500 cursor-not-allowed"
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
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={submitting || saving}
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:border-teal-600 disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="block text-xs font-semibold text-[#091426] mb-1.5"
                    >
                      Email Address (unique)
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={submitting || saving}
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#091426] focus:outline-none focus:border-teal-600 disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-phone"
                      className="block text-xs font-semibold text-[#091426] mb-1.5"
                    >
                      Phone Number (unique)
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={submitting || saving}
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#091426] focus:outline-none focus:border-teal-600 disabled:bg-slate-50"
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting || saving}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      {(submitting || saving) && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>{submitting || saving ? 'Saving…' : 'Save Changes'}</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>

          {/* Staff Auth Session Card */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <div>
                <h2 className="text-sm font-bold text-[#091426]">
                  {isStaffAuthenticated ? 'Staff Auth Session' : 'Student Session'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isStaffAuthenticated
                    ? 'Managed via Supabase Authentication'
                    : 'Verified against your Supabase student record'}
                </p>
              </div>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Signed-in Email</dt>
                <dd className="font-mono font-semibold text-[#091426] truncate">
                  {isStaffAuthenticated
                    ? authUser?.email || '—'
                    : currentStudent?.email || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Session Scope</dt>
                <dd className="text-emerald-700 font-semibold">
                  {isStaffAuthenticated ? 'Staff (persists across refresh)' : 'Own visits only'}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-slate-500 leading-relaxed pt-2 border-t border-slate-100">
              {isStaffAuthenticated
                ? 'Staff passwords and new accounts are managed directly inside the Supabase project dashboard under Authentication → Users.'
                : 'Your profile and check-in logs are stored permanently in Supabase PostgreSQL.'}
            </p>

            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#091426] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
            >
              {signingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>{signingOut ? 'Signing Out…' : 'Logout'}</span>
            </button>
          </section>
        </div>
      </div>
    </StudentLayout>
  );
};
