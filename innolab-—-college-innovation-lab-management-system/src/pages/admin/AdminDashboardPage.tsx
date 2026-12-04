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

export const AdminDashboardPage: React.FC = () => {
  const { bookings, sections, manualRequests, notices, students } = useLab();

  const todaysBookings = bookings.filter((b) => b.date === '2026-12-02');
  const checkedInCount = bookings.filter((b) => b.status === 'Checked-in').length;
  const pendingManual = manualRequests.filter((r) => r.status === 'Pending').length;
  const totalSeats = sections.reduce((sum, s) => sum + s.totalSeats, 0);
  const totalFreeSeats = sections.reduce((sum, s) => sum + s.freeSeats, 0);

  return (
    <AdminLayout
      title="Admin Overview"
      subtitle="Live seat occupancy, check-ins, and lab operations for 02 Dec 2026"
      actions={
        <Link
          to="/admin/bookings"
          className="px-4 py-2 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap transition-colors"
        >
          Manage Bookings
        </Link>
      }
    >
      <div className="space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Today&apos;s Bookings</span>
              <CalendarCheck2 className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold text-[#0B162C] mt-2 tabular-nums">
              {todaysBookings.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Across {sections.length} active lab bays
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Checked-In Total</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-[#0B162C] mt-2 tabular-nums">
              {checkedInCount}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              GPS & desk-verified arrivals
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Manual Check-in Queue</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-[#0B162C] mt-2 tabular-nums">
              {pendingManual}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              <Link to="/incharge/manual-checkin" className="text-[#0B162C] font-medium hover:underline">
                Review at In-Charge Desk →
              </Link>
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Available Seats Now</span>
              <Armchair className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold text-[#0B162C] mt-2 tabular-nums">
              {totalFreeSeats} / {totalSeats}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {students.length} registered students
            </p>
          </div>
        </div>

        {/* Section Occupancy + Notices */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#0B162C]">
                  Live Section Capacity
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time seat availability across Innovation Lab bays
                </p>
              </div>
              <Link
                to="/admin/sections"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B162C] hover:underline"
              >
                <span>Configure</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-4">
              {sections.map((sec) => {
                const occupied = sec.totalSeats - sec.freeSeats;
                const pct = Math.round((occupied / sec.totalSeats) * 100);
                return (
                  <div
                    key={sec.id}
                    className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#0B162C]">{sec.name}</p>
                        <p className="text-xs text-slate-500">{sec.supervisor}</p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-mono font-semibold text-[#0B162C] tabular-nums">
                          {occupied}/{sec.totalSeats} occupied
                        </span>
                        <StatusBadge status={sec.status} />
                      </div>
                    </div>
                    <div className="mt-3 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 90
                            ? 'bg-red-500'
                            : pct >= 70
                            ? 'bg-amber-500'
                            : 'bg-[#0B162C]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#0B162C]">
                  Active Lab Notices
                </h2>
                <Link
                  to="/admin/settings"
                  className="text-xs font-semibold text-[#0B162C] hover:underline"
                >
                  Edit Notices
                </Link>
              </div>
              <div className="space-y-3">
                {notices
                  .filter((n) => n.active)
                  .map((notice) => (
                    <div
                      key={notice.id}
                      className={`p-3.5 rounded-xl border ${
                        notice.type === 'maintenance'
                          ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                          : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <Megaphone className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                        <div>
                          <p className="text-xs font-bold">{notice.title}</p>
                          <p className="text-xs mt-1 opacity-90 leading-relaxed">
                            {notice.message}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
              <Link
                to="/admin/reports"
                className="py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-center text-xs font-semibold text-[#0B162C]"
              >
                View Analytics
              </Link>
              <Link
                to="/admin/slots"
                className="py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-center text-xs font-semibold text-[#0B162C]"
              >
                Manage Slots
              </Link>
            </div>
          </section>
        </div>

        {/* Recent Bookings Table */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h2 className="text-base font-bold text-[#0B162C]">Recent Reservations</h2>
            <Link
              to="/admin/bookings"
              className="text-xs font-semibold text-[#0B162C] hover:underline"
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
                  <th className="py-3 px-4">Section & Seat</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Check-in</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {bookings.slice(0, 6).map((bk) => (
                  <tr key={bk.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-[#0B162C]">
                      {bk.refCode}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0B162C]">{bk.studentName}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {bk.studentRoll}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-[#0B162C]">{bk.sectionName}</span>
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
