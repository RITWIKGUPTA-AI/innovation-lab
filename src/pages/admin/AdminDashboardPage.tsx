import React from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  CheckCircle2,
  Users,
  Armchair,
  ArrowUpRight,
  LogOut,
  AlertCircle,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { getTodayDisplayDate, getTodayIsoDate } from '../../utils/dates';

export const AdminDashboardPage: React.FC = () => {
  const {
    bookings,
    openVisits,
    sections,
    students,
    dataLoading,
    dataError,
    refreshAllData,
    checkOutByLogId,
    saving,
    savingId,
  } = useLab();

  const todayIso = getTodayIsoDate();
  const todayDisplay = getTodayDisplayDate();

  const todaysVisits = bookings.filter((b) => b.date === todayIso);
  const completedCount = bookings.filter((b) => b.status === 'Checked-out').length;
  const totalSeats = sections.reduce((sum, s) => sum + s.totalSeats, 0);
  const totalFreeSeats = sections.reduce((sum, s) => sum + s.freeSeats, 0);

  return (
    <AdminLayout
      title="Admin Overview"
      subtitle={`Live Supabase attendance overview for ${todayDisplay} (IST, 12-hour format)`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshAllData()}
            disabled={dataLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link
            to="/incharge/schedule"
            className="px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            Open Daily Sheet
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {dataError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{dataError}</span>
            </div>
            <button
              type="button"
              onClick={() => void refreshAllData()}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Today&apos;s Visits</span>
              <CalendarCheck2 className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {todaysVisits.length}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {bookings.length} total logs in DB
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Currently Checked-In</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="text-2xl font-bold font-mono text-emerald-700 mt-2 tabular-nums">
              {openVisits.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Open rows (check_out is null)
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Completed Visits</span>
              <Users className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {completedCount}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {students.length} registered students
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Est. Available Seats</span>
              <Armchair className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {totalFreeSeats} / {totalSeats}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Across {sections.length} lab bays
            </p>
          </div>
        </div>

        {/* Section Occupancy + Quick Open Visits */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-[#091426]">
                  Live Section Capacity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Adjusted from currently open Supabase check-ins
                </p>
              </div>
              <Link
                to="/admin/sections"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#091426] hover:underline whitespace-nowrap"
              >
                <span>Configure</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {sections.map((sec) => {
                const occupied = sec.totalSeats - sec.freeSeats;
                const pct = Math.round((occupied / sec.totalSeats) * 100);
                return (
                  <div key={sec.id} className="py-4 first:pt-4 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#091426]">{sec.name}</p>
                        <p className="text-xs text-slate-500">{sec.description}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-mono font-semibold text-[#091426] tabular-nums">
                          {occupied}/{sec.totalSeats} occupied
                        </span>
                        <StatusBadge status={sec.status} />
                      </div>
                    </div>
                    <div className="mt-3 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 90
                            ? 'bg-red-600'
                            : pct >= 70
                            ? 'bg-amber-600'
                            : 'bg-[#091426]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h2 className="text-base font-bold text-[#091426]">
                  Open Visits ({openVisits.length})
                </h2>
                <Link
                  to="/incharge/manual-checkin"
                  className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
                >
                  Check-In Desk →
                </Link>
              </div>
              {openVisits.length === 0 ? (
                <p className="text-xs text-slate-500 py-6">
                  No students currently checked in.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {openVisits.slice(0, 5).map((visit) => {
                    const rowBusy = saving && savingId === visit.id;
                    return (
                      <div
                        key={visit.id}
                        className="py-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#091426] truncate">
                            {visit.studentName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                            In {visit.checkInIst} IST · {visit.durationLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => void checkOutByLogId(visit.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[11px] font-semibold disabled:opacity-50 shrink-0"
                        >
                          {rowBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <LogOut className="w-3 h-3" />
                          )}
                          <span>{rowBusy ? '…' : 'Check Out'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
              <Link
                to="/admin/students"
                className="py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-semibold text-[#091426]"
              >
                Students List
              </Link>
              <Link
                to="/admin/reports"
                className="py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-semibold text-[#091426]"
              >
                Live Analytics
              </Link>
            </div>
          </section>
        </div>

        {/* Recent Attendance Logs Table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h2 className="text-base font-bold text-[#091426]">
              Recent Attendance Logs (IST)
            </h2>
            <Link
              to="/admin/bookings"
              className="text-xs font-semibold text-[#091426] hover:underline whitespace-nowrap"
            >
              View all ({bookings.length})
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Check-in (IST)</th>
                  <th className="py-3 px-4">Check-out (IST)</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No attendance logs found in Supabase yet.
                    </td>
                  </tr>
                ) : (
                  bookings.slice(0, 8).map((bk) => (
                    <tr key={bk.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {bk.displayDate}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#091426]">{bk.studentName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {bk.studentEmail}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {bk.checkInIst}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {bk.checkOutIst || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                        {bk.purpose}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={bk.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminLayout>
  );
};
