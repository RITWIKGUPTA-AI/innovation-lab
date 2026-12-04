import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserCheck,
  LogOut,
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  UserPlus,
} from 'lucide-react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { getTodayIsoDate } from '../../utils/dates';

export const ManualCheckInPage: React.FC = () => {
  const {
    students,
    bookings,
    openVisits,
    checkIn,
    checkOutByLogId,
    saving,
    savingId,
  } = useLab();

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [purpose, setPurpose] = useState('');
  const [deskResult, setDeskResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const effectiveStudentId = selectedStudentId || students[0]?.id || '';
  const selectedStudent = students.find((s) => s.id === effectiveStudentId) || null;
  const completedLogs = bookings.filter((b) => b.status === 'Checked-out').slice(0, 12);
  const todayCount = bookings.filter((b) => b.date === getTodayIsoDate()).length;

  const handleDirectCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || saving) return;
    setDeskResult(null);

    if (!effectiveStudentId) {
      setDeskResult({ ok: false, message: 'Please select a registered student first.' });
      return;
    }
    if (purpose.trim().length < 3) {
      setDeskResult({
        ok: false,
        message: 'Please enter a purpose of visit (at least 3 characters).',
      });
      return;
    }

    setSubmitting(true);
    const res = await checkIn({
      studentId: effectiveStudentId,
      purpose: purpose.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setDeskResult({ ok: false, message: res.error || 'Could not record check-in.' });
      return;
    }

    setDeskResult({
      ok: true,
      message: `${selectedStudent?.name || 'Student'} checked in permanently in Supabase.`,
    });
    setPurpose('');
  };

  const handleCheckOut = async (logId: string, name: string) => {
    setDeskResult(null);
    const res = await checkOutByLogId(logId);
    if (!res.ok) {
      setDeskResult({ ok: false, message: res.error || 'Could not record check-out.' });
      return;
    }
    setDeskResult({
      ok: true,
      message: `${name} checked out (same open row updated with UTC timestamp).`,
    });
  };

  return (
    <InChargeLayout
      title="Check-In / Check-Out Desk"
      subtitle="Front-desk controls backed directly by Supabase students and attendance_logs"
      actions={
        <Link
          to="/register"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426]"
        >
          <UserPlus className="w-3.5 h-3.5 text-teal-600" />
          <span>Register Student</span>
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Summary Metrics Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-3 divide-x divide-slate-100">
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Open Visits Now
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
              {openVisits.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Today&apos;s Visits
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
              {todayCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Registered Students
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {students.length}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Open Visits Queue */}
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#091426]">
                    Open Visits (Active Check-Ins)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rows where <code className="font-mono">check_out IS NULL</code> — click
                    Check Out to close the same row
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums">
                  {openVisits.length}
                </span>
              </div>

              {openVisits.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <CheckCircle2 className="w-7 h-7 text-teal-600 mx-auto" />
                  <p className="text-sm font-bold text-[#091426] mt-2">
                    No Students Currently Checked In
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Use the Direct Check-In form on the right to start a visit.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {openVisits.map((visit) => {
                    const rowBusy = saving && savingId === visit.id;
                    return (
                      <div
                        key={visit.id}
                        className="px-5 py-4 bg-emerald-50/20 hover:bg-emerald-50/40 transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#091426]">
                              {visit.studentName}{' '}
                              <span className="font-mono text-xs font-normal text-slate-500">
                                · {visit.studentPhone}
                              </span>
                            </p>
                            <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                              {visit.studentEmail} · {visit.refCode}
                            </p>
                          </div>
                          <StatusBadge status="Checked-in" />
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                          <span className="break-words">{visit.purpose}</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 font-semibold shrink-0 tabular-nums">
                            <Clock className="w-3 h-3" />
                            In {visit.checkInIst} IST ({visit.durationLabel})
                          </span>
                        </div>

                        <div className="mt-3.5">
                          <button
                            type="button"
                            disabled={rowBusy}
                            onClick={() => void handleCheckOut(visit.id, visit.studentName)}
                            className="w-full py-2 px-3 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            {rowBusy ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Checking Out…</span>
                              </>
                            ) : (
                              <>
                                <LogOut className="w-3.5 h-3.5" />
                                <span>Check Out Now</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Completed Visits */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#091426]">
                  Recently Completed Visits (IST)
                </h2>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {completedLogs.length}
                </span>
              </div>
              {completedLogs.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">
                  No checked-out visits recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {completedLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#091426] truncate">
                          {log.studentName}{' '}
                          <span className="font-mono font-normal text-slate-500">
                            · {log.displayDate}
                          </span>
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums truncate">
                          In {log.checkInIst} · Out {log.checkOutIst} IST (
                          {log.durationLabel})
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {log.purpose}
                        </p>
                      </div>
                      <StatusBadge status="Checked-out" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Panel: Direct Desk Check-In Form */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 lg:sticky lg:top-24">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-9 h-9 rounded-lg bg-[#091426] text-teal-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#091426]">Direct Desk Check-In</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Inserts only <code className="font-mono">student_id</code> and{' '}
                  <code className="font-mono">purpose</code>
                </p>
              </div>
            </div>

            {deskResult && (
              <div
                role="alert"
                className={`mt-4 p-3 rounded-lg border text-xs flex items-start gap-2 ${
                  deskResult.ok
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {deskResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{deskResult.message}</span>
              </div>
            )}

            <form onSubmit={handleDirectCheckIn} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="desk-student"
                  className="block text-xs font-semibold text-[#091426] mb-1.5"
                >
                  Select Student
                </label>
                {students.length === 0 ? (
                  <p className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 border border-slate-200">
                    No students yet.{' '}
                    <Link to="/register" className="font-semibold text-[#091426] underline">
                      Register a student first →
                    </Link>
                  </p>
                ) : (
                  <select
                    id="desk-student"
                    value={effectiveStudentId}
                    onChange={(e) => {
                      setSelectedStudentId(e.target.value);
                      if (deskResult) setDeskResult(null);
                    }}
                    disabled={submitting || saving}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                  >
                    {students.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.name} ({stu.phone})
                        {stu.hasOpenVisit ? ' — Already Checked In' : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label
                  htmlFor="desk-purpose"
                  className="block text-xs font-semibold text-[#091426] mb-1.5"
                >
                  Purpose of Visit <span className="text-[#E1524B]">*</span>
                </label>
                <textarea
                  id="desk-purpose"
                  rows={3}
                  maxLength={250}
                  value={purpose}
                  onChange={(e) => {
                    setPurpose(e.target.value);
                    if (deskResult) setDeskResult(null);
                  }}
                  placeholder="Write student's project or lab goal..."
                  disabled={submitting || saving}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                />
              </div>

              {selectedStudent?.hasOpenVisit && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  {selectedStudent.name} already has an open visit. Check out on the left
                  before checking in again.
                </p>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  saving ||
                  !selectedStudent ||
                  selectedStudent.hasOpenVisit ||
                  purpose.trim().length < 3
                }
                className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {(submitting || saving) && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {submitting
                    ? 'Saving Check-In…'
                    : selectedStudent?.hasOpenVisit
                    ? 'Open Visit Active (Blocked)'
                    : 'Confirm Check-In'}
                </span>
              </button>
            </form>
          </aside>
        </div>
      </div>
    </InChargeLayout>
  );
};
