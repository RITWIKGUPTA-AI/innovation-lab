import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Armchair,
  Calendar,
  Clock,
  Crosshair,
  Megaphone,
  ArrowRight,
  FlaskConical,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentStudent, bookings, notices, sections } = useLab();

  const firstName = currentStudent.fullName.split(' ')[0];
  const studentBookings = bookings.filter(
    (b) => b.studentRoll === currentStudent.rollNumber
  );

  const upcomingBookings = studentBookings.filter(
    (b) => b.status === 'Booked' || b.status === 'Manual Pending'
  );
  const nextBooking = upcomingBookings[0];
  const recentHistory = studentBookings
    .filter((b) => b.id !== nextBooking?.id)
    .slice(0, 4);
  const activeNotices = notices.filter((n) => n.active);
  const completedHours = Math.max(0, currentStudent.totalBookings - currentStudent.noShows) * 2;
  const attendancePct =
    currentStudent.totalBookings > 0
      ? Math.round(
          ((currentStudent.totalBookings - currentStudent.noShows) /
            currentStudent.totalBookings) *
            100
        )
      : 100;

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {currentStudent.department} · {currentStudent.year} ·{' '}
              <span className="font-mono text-[#091426]">{currentStudent.rollNumber}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#091426] tracking-tight mt-1">
              Welcome back, {firstName}
            </h1>
          </div>

          <Link
            to="/student/book"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Armchair className="w-4 h-4 text-teal-400" />
            <span>Book a Lab Seat</span>
          </Link>
        </div>

        {/* Personal Lab Summary Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Passes
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
              {upcomingBookings.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Sessions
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
              {completedHours}h
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Attendance Score
            </p>
            <p
              className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                attendancePct >= 90
                  ? 'text-teal-700'
                  : attendancePct >= 75
                  ? 'text-amber-600'
                  : 'text-[#E1524B]'
              }`}
            >
              {attendancePct}%
            </p>
          </div>
        </div>

        {/* Lab Bays Live Availability Showcase */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#091426]">
                Innovation Lab Bays
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live workstation availability across specialized engineering zones
              </p>
            </div>
            <Link
              to="/student/book"
              className="text-xs font-semibold text-[#091426] hover:underline whitespace-nowrap"
            >
              Reserve workstation →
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
                      {sec.equipment.length} stations · {sec.supervisor}
                    </span>
                    <button
                      type="button"
                      disabled={sec.status !== 'Open' || sec.freeSeats === 0}
                      onClick={() => navigate(`/student/book?section=${sec.id}`)}
                      className="font-semibold text-[#091426] hover:underline disabled:text-slate-400 disabled:no-underline whitespace-nowrap shrink-0"
                    >
                      {sec.status !== 'Open'
                        ? sec.status
                        : sec.freeSeats === 0
                        ? 'Bay Full'
                        : 'Select Bay →'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Lower Two-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Upcoming Pass + History */}
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#091426]">
                  Next Upcoming Booking
                </h2>
                <Link
                  to="/student/bookings"
                  className="text-xs font-semibold text-slate-600 hover:text-[#091426] whitespace-nowrap"
                >
                  All bookings ({studentBookings.length})
                </Link>
              </div>

              {nextBooking ? (
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg font-bold text-[#091426]">
                        {nextBooking.sectionName}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                        Ref {nextBooking.refCode} · Seat {nextBooking.seatNumber} ·{' '}
                        {nextBooking.reason}
                      </p>
                    </div>
                    <StatusBadge status={nextBooking.status} />
                  </div>

                  <div className="py-4 flex flex-wrap items-center gap-6 text-xs text-slate-700">
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      <span className="font-mono font-medium tabular-nums">
                        {nextBooking.displayDate}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span className="font-mono font-medium tabular-nums">
                        {nextBooking.slotLabel}
                      </span>
                    </span>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/student/check-in/${nextBooking.id}`)}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>GPS Check-in</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/student/confirmation/${nextBooking.id}`)}
                      className="px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426] transition-colors whitespace-nowrap"
                    >
                      View Slip
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/student/bookings')}
                      className="px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426] transition-colors whitespace-nowrap"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center">
                  <p className="text-sm font-semibold text-[#091426]">
                    No upcoming seat reservations
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Choose a bay and 2-hour slot to generate your next lab pass.
                  </p>
                  <Link
                    to="/student/book"
                    className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-[#091426] text-white text-xs font-semibold"
                  >
                    <span>Book Your First Seat</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </section>

            {/* Recent History Table */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#091426]">Recent Activity</h2>
                <Link
                  to="/student/bookings"
                  className="text-xs font-semibold text-slate-500 hover:text-[#091426]"
                >
                  Full history
                </Link>
              </div>
              {recentHistory.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">
                  Your past lab sessions and attendance records will appear here.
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
                          {item.sectionName}
                        </p>
                        <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums truncate">
                          {item.displayDate} · {item.slotLabel} · Seat {item.seatNumber}
                        </p>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Notices & Lab Guidelines */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
              <Megaphone className="w-4 h-4 text-[#D97706]" />
              <h2 className="text-base font-bold text-[#091426]">Lab Notices</h2>
            </div>

            {activeNotices.length === 0 ? (
              <p className="text-xs text-slate-500 py-6">
                No active maintenance or policy notices today.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeNotices.map((notice) => (
                  <div key={notice.id} className="py-4 first:pt-4 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-xs font-bold text-[#091426]">{notice.title}</h3>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                        {notice.createdAt}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {notice.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </StudentLayout>
  );
};
