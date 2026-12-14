import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Armchair,
  Calendar,
  Clock,
  LogOut,
  UserPlus,
  ArrowRight,
  FlaskConical,
  AlertCircle,
  RefreshCw,
  Loader2,
  ClipboardList,
  Megaphone,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { getTodayIsoDate } from '../../utils/dates';

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    students,
    currentStudent,
    setCurrentStudentId,
    bookings,
    openVisits,
    sections,
    notices,
    dataLoading,
    dataError,
    refreshAllData,
    checkOutByLogId,
    saving,
    savingId,
    isStaffAuthenticated,
  } = useLab();

  const activeNotices = notices.filter((n) => n.active);

  const [actionError, setActionError] = useState<string | null>(null);

  const todayIso = getTodayIsoDate();
  const todayVisitsCount = bookings.filter((b) => b.date === todayIso).length;

  const studentBookings = currentStudent
    ? bookings.filter((b) => b.studentId === currentStudent.id)
    : [];

  const openVisit = studentBookings.find((b) => b.status === 'Checked-in') || null;
  const recentHistory = studentBookings
    .filter((b) => b.id !== openVisit?.id)
    .slice(0, 5);

  const handleCheckOut = async (logId: string) => {
    setActionError(null);
    const res = await checkOutByLogId(logId);
    if (!res.ok) {
      setActionError(res.error || 'Failed to check out student.');
    }
  };

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-8">
        {/* Global DB Error Banner */}
        {dataError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Database Error</p>
                <p className="mt-0.5">{dataError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void refreshAllData()}
              disabled={dataLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 hover:bg-red-100 text-red-800 font-semibold disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Active Lab Notices */}
        {activeNotices.length > 0 && (
          <div className="space-y-2.5">
            {activeNotices.map((notice) => (
              <div
                key={notice.id}
                role="status"
                className={`rounded-xl border p-4 flex items-start gap-3 text-xs ${
                  notice.type === 'maintenance'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : notice.type === 'policy'
                    ? 'bg-slate-50 border-slate-300 text-[#091426]'
                    : 'bg-teal-50 border-teal-200 text-teal-900'
                }`}
              >
                <Megaphone className="w-4 h-4 shrink-0 mt-0.5 text-teal-700" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#091426]">{notice.title}</p>
                    <span className="font-mono text-[11px] text-slate-500">
                      {notice.createdAt}
                    </span>
                  </div>
                  <p className="mt-0.5 leading-relaxed">{notice.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Header + Active Student Selector */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500">
              {currentStudent
                ? `${currentStudent.email} · ${currentStudent.phone}`
                : 'Live Attendance Workspace · All times in IST (12-hour)'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#091426] tracking-tight">
              {currentStudent
                ? currentStudent.name
                : dataLoading
                ? 'Loading students…'
                : 'Innovation Lab Check-In Desk'}
            </h1>
            {isStaffAuthenticated && students.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label
                  htmlFor="active-student-select"
                  className="text-xs font-semibold text-slate-600"
                >
                  Active student:
                </label>
                <select
                  id="active-student-select"
                  value={currentStudent?.id || ''}
                  onChange={(e) => {
                    setCurrentStudentId(e.target.value);
                    setActionError(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#091426] focus:outline-none focus:border-teal-600 max-w-xs"
                >
                  {students.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.name} ({stu.phone}){stu.hasOpenVisit ? ' — Checked In' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void refreshAllData()}
                  disabled={dataLoading}
                  title="Refresh attendance data"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isStaffAuthenticated && (
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#091426] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-teal-600" />
                <span>Register Student</span>
              </Link>
            )}
            <Link
              to="/student/book"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <Armchair className="w-4 h-4 text-teal-400" />
              <span>{isStaffAuthenticated ? 'Check In Student' : 'Check In Now'}</span>
            </Link>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {currentStudent ? 'Open Visit' : 'Currently In Lab'}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
              {currentStudent ? (openVisit ? '1 Active' : 'None') : openVisits.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Student Total Visits
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {currentStudent?.totalBookings ?? 0}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Completed Visits
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {currentStudent?.completedVisits ?? 0}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Today&apos;s Lab Visits
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {todayVisitsCount}
            </p>
          </div>
        </div>

        {/* Empty State if no students yet */}
        {!dataLoading && students.length === 0 ? (
          <section className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <h2 className="text-lg font-bold text-[#091426]">No registered students yet</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
              Register your first student to begin logging check-ins, check-outs, and
              viewing the daily attendance sheet.
            </p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 mt-5 px-5 py-2.5 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-sm font-semibold"
            >
              <UserPlus className="w-4 h-4 text-teal-400" />
              <span>Register First Student</span>
            </Link>
          </section>
        ) : (
          /* Lower Two-Column Workspace */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Active Open Visit + Student History */}
            <div className="lg:col-span-7 space-y-6">
              <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-[#091426]">
                    Current Open Visit
                  </h2>
                  <Link
                    to="/student/bookings"
                    className="text-xs font-semibold text-slate-600 hover:text-[#091426] whitespace-nowrap"
                  >
                    All visits ({studentBookings.length})
                  </Link>
                </div>

                {actionError && (
                  <div
                    role="alert"
                    className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{actionError}</span>
                  </div>
                )}

                {openVisit ? (
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                      <div>
                        <h3 className="text-lg font-bold text-[#091426]">
                          {openVisit.studentName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 break-words">
                          {openVisit.purpose}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 mt-1">
                          {openVisit.refCode} · {openVisit.sectionName}
                        </p>
                      </div>
                      <StatusBadge status="Checked-in" />
                    </div>

                    <div className="py-4 flex flex-wrap items-center gap-6 text-xs text-slate-700">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        <span className="font-mono font-medium tabular-nums">
                          {openVisit.displayDate}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <Clock className="w-4 h-4 text-teal-600" />
                        <span className="font-mono font-semibold tabular-nums text-[#091426]">
                          In: {openVisit.checkInIst} IST
                        </span>
                      </span>
                      <span className="text-slate-500 font-mono tabular-nums">
                        Elapsed: {openVisit.durationLabel}
                      </span>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={saving && savingId === openVisit.id}
                        onClick={() => void handleCheckOut(openVisit.id)}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        {saving && savingId === openVisit.id ? (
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
                      <button
                        type="button"
                        onClick={() => navigate(`/student/confirmation/${openVisit.id}`)}
                        className="px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426] transition-colors whitespace-nowrap"
                      >
                        View Pass Slip
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <p className="text-sm font-semibold text-[#091426]">
                      No open visit for {currentStudent?.name || 'this student'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      Start a new visit by entering a purpose. Check-in time and date are
                      set automatically by the server.
                    </p>
                    <Link
                      to="/student/book"
                      className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs font-semibold"
                    >
                      <span>Check In Now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </section>

              {/* Recent History Table */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#091426]">Recent Visits (IST)</h2>
                  <Link
                    to="/student/bookings"
                    className="text-xs font-semibold text-slate-500 hover:text-[#091426]"
                  >
                    Full history
                  </Link>
                </div>
                {recentHistory.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-slate-500">
                    Past completed visits for this student will appear here.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {recentHistory.map((item) => (
                      <div
                        key={item.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/60"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#091426] truncate">
                            {item.purpose}
                          </p>
                          <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums truncate">
                            {item.displayDate} · In {item.checkInIst}
                            {item.checkOutIst ? ` · Out ${item.checkOutIst}` : ''} IST (
                            {item.durationLabel})
                          </p>
                        </div>
                        <StatusBadge status={item.status} />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: All Currently Checked-In Students */}
            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-teal-600" />
                  <h2 className="text-sm font-bold text-[#091426]">
                    {isStaffAuthenticated
                      ? `Inside Lab Now (${openVisits.length})`
                      : `Your Active Visit (${openVisits.length})`}
                  </h2>
                </div>
                {isStaffAuthenticated && (
                  <Link
                    to="/incharge/schedule"
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Daily Sheet →
                  </Link>
                )}
              </div>

              {openVisits.length === 0 ? (
                <p className="text-xs text-slate-500 px-5 py-6">
                  No students currently have an open check-in.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {openVisits.slice(0, 6).map((visit) => {
                    const rowBusy = saving && savingId === visit.id;
                    return (
                      <div
                        key={visit.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#091426] truncate">
                            {visit.studentName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                            In {visit.checkInIst} IST · {visit.durationLabel}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {visit.purpose}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => void handleCheckOut(visit.id)}
                          className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-[11px] font-semibold whitespace-nowrap shrink-0"
                        >
                          {rowBusy ? 'Saving…' : 'Check Out'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        )}

        {/* Lab Bays Live Availability Showcase (Preserved Visual Identity) */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#091426]">
                Innovation Lab Bays
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live workstation estimate adjusted from currently open check-ins
              </p>
            </div>
            <Link
              to="/student/book"
              className="text-xs font-semibold text-[#091426] hover:underline whitespace-nowrap"
            >
              Check in →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {sections.map((sec) => {
              const occupied = sec.totalSeats - sec.freeSeats;
              const pct = Math.round((occupied / sec.totalSeats) * 100);
              return (
                <div
                  key={sec.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                      {sec.imageUrl ? (
                        <img
                          src={sec.imageUrl}
                          alt={sec.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <FlaskConical className="w-8 h-8 text-slate-300" />
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#091426]">{sec.name}</h3>
                        <StatusBadge status={sec.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{sec.description}</p>

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Availability</span>
                          <span className="font-mono font-semibold text-[#091426] tabular-nums">
                            {sec.freeSeats} / {sec.totalSeats} free
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 95
                                ? 'bg-red-600'
                                : pct >= 75
                                ? 'bg-amber-600'
                                : 'bg-[#091426]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 sm:px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 truncate pr-2">
                      {sec.equipment.length} stations
                    </span>
                    <button
                      type="button"
                      disabled={sec.status !== 'Open'}
                      onClick={() => navigate(`/student/book?section=${sec.id}`)}
                      className="font-semibold text-[#091426] hover:underline disabled:text-slate-400 whitespace-nowrap shrink-0"
                    >
                      Check In Here →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </StudentLayout>
  );
};
