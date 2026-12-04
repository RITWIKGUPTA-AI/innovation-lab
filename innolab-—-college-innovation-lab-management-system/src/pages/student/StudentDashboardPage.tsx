import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Armchair,
  Calendar,
  Clock,
  Crosshair,
  Megaphone,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentStudent, bookings, notices } = useLab();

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
    .slice(0, 3);
  const activeNotices = notices.filter((n) => n.active);

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0B162C] tracking-tight">
              Welcome back, {firstName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {currentStudent.fullName} · Roll No{' '}
              <span className="font-mono font-medium text-slate-700">
                {currentStudent.rollNumber}
              </span>
            </p>
          </div>

          <Link
            to="/student/book"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Armchair className="w-4 h-4" />
            <span>Book a Lab Seat</span>
          </Link>
        </div>

        {/* Responsive 2-column grid on desktop, single column on mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left / Main column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Upcoming Booking Section */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#0B162C]">Upcoming Booking</h2>
                <Link
                  to="/student/bookings"
                  className="text-xs font-medium text-slate-500 hover:text-[#0B162C]"
                >
                  View all
                </Link>
              </div>

              {nextBooking ? (
                <div className="border border-slate-200 rounded-2xl p-4 sm:p-5 bg-white">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[#0B162C]">
                        {nextBooking.sectionName}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        Ref: {nextBooking.refCode} · Seat {nextBooking.seatNumber}
                      </p>
                    </div>
                    <StatusBadge status={nextBooking.status} />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {nextBooking.date === '2026-12-02'
                          ? 'Today, 02 Dec'
                          : nextBooking.displayDate}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{nextBooking.slotLabel}</span>
                    </span>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/student/check-in/${nextBooking.id}`)}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>GPS Check-in</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/student/bookings')}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B162C] transition-colors whitespace-nowrap"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border border-dashed border-slate-200 rounded-2xl p-6 text-center">
                  <p className="text-sm font-semibold text-[#0B162C]">
                    No upcoming seat bookings
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Reserve a seat in Robotics, Drone, or AI bays to get started.
                  </p>
                  <Link
                    to="/student/book"
                    className="inline-flex items-center gap-1.5 mt-3 px-4 py-2 rounded-lg bg-[#0B162C] text-white text-xs font-semibold"
                  >
                    Book a Lab Seat
                  </Link>
                </div>
              )}
            </section>

            {/* Recent History Section */}
            <section>
              <h2 className="text-sm font-bold text-[#0B162C] mb-3">Recent History</h2>
              <div className="space-y-2.5">
                {recentHistory.map((item) => (
                  <div
                    key={item.id}
                    className="border border-slate-200 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 bg-white"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B162C] truncate">
                        {item.sectionName}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums truncate">
                        {item.displayDate.replace(' 2026', '')} · {item.slotLabel}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right column: Lab Notices */}
          <div className="lg:col-span-5 space-y-4">
            <section>
              <h2 className="text-sm font-bold text-[#0B162C] mb-3">Lab Notices</h2>
              <div className="space-y-3">
                {activeNotices.map((notice) => (
                  <div
                    key={notice.id}
                    className={`rounded-2xl p-4 border ${
                      notice.type === 'maintenance'
                        ? 'bg-amber-50/80 border-amber-200/90 text-amber-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Megaphone
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          notice.type === 'maintenance'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      />
                      <div>
                        <h3 className="text-xs font-bold">{notice.title}</h3>
                        <p className="text-xs mt-1 leading-relaxed opacity-90">
                          {notice.message}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};
