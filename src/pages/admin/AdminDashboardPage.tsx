import React from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Armchair,
  ArrowUpRight,
  Megaphone,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { getTodayDisplayDate, getTodayIsoDate } from '../../utils/dates';

export const AdminDashboardPage: React.FC = () => {
  const { bookings, sections, manualRequests, notices, students } = useLab();
  const todayIso = getTodayIsoDate();
  const todayDisplay = getTodayDisplayDate();

  const todaysBookings = bookings.filter((b) => b.date === todayIso);
  const checkedInCount = bookings.filter((b) => b.status === 'Checked-in').length;
  const pendingManual = manualRequests.filter((r) => r.status === 'Pending').length;
  const totalSeats = sections.reduce((sum, s) => sum + s.totalSeats, 0);
  const totalFreeSeats = sections.reduce((sum, s) => sum + s.freeSeats, 0);

  return (
    <AdminLayout
      title="Admin Overview"
      subtitle={`Live seat occupancy, check-ins, and lab operations for ${todayDisplay}`}
      actions={
        <Link
          to="/admin/bookings"
          className="px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap transition-colors"
        >
          Manage Bookings
        </Link>
      }
    >
      <div className="space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Today&apos;s Bookings</span>
              <CalendarCheck2 className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {todaysBookings.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Across {sections.length} active lab bays
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Checked-In Total</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {checkedInCount}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              GPS &amp; desk-verified arrivals
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Pending Manual Queue</span>
              <Clock className="w-4 h-4 text-[#D97706]" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {pendingManual}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              <Link to="/admin/bookings" className="text-[#091426] font-medium hover:underline">
                Inspect in Bookings →
              </Link>
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Available Seats Now</span>
              <Armchair className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {totalFreeSeats} / {totalSeats}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {students.length} registered students
            </p>
          </div>
        </div>

        {/* Section Occupancy + Notices */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-[#091426]">
                  Live Section Capacity
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Real-time seat availability across Innovation Lab bays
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
                        <p className="text-xs text-slate-500">{sec.supervisor}</p>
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
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#D97706]" />
                  <h2 className="text-base font-bold text-[#091426]">
                    Active Lab Notices
                  </h2>
                </div>
                <Link
                  to="/admin/settings"
                  className="text-xs font-semibold text-[#091426] hover:underline whitespace-nowrap"
                >
                  Edit Notices
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {notices
                  .filter((n) => n.active)
                  .map((notice) => (
                    <div key={notice.id} className="py-3.5 first:pt-4 last:pb-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs font-bold text-[#091426]">{notice.title}</p>
                        <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                          {notice.createdAt}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {notice.message}
                      </p>
                    </div>
                  ))}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
              <Link
                to="/admin/reports"
                className="py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-semibold text-[#091426]"
              >
                View Analytics
              </Link>
              <Link
                to="/admin/slots"
                className="py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-center text-xs font-semibold text-[#091426]"
              >
                Manage Slots
              </Link>
            </div>
          </section>
        </div>

        {/* Recent Bookings Table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h2 className="text-base font-bold text-[#091426]">Recent Reservations</h2>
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
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Section &amp; Seat</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Check-in</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {bookings.slice(0, 6).map((bk) => (
                  <tr key={bk.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-[#091426]">
                      {bk.refCode}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#091426]">{bk.studentName}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {bk.studentRoll}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-[#091426]">{bk.sectionName}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="font-mono text-slate-600">{bk.seatNumber}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                      {bk.displayDate} · {bk.slotLabel}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {bk.checkInMethod || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={bk.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminLayout>
  );
};
