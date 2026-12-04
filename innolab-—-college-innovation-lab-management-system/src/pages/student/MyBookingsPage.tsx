import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { Booking } from '../../types/lab';

export const MyBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    currentStudent,
    bookings,
    timeSlots,
    cancelBooking,
    rescheduleBooking,
  } = useLab();

  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [changingBooking, setChangingBooking] = useState<Booking | null>(null);
  const [newDate, setNewDate] = useState('2026-12-03');
  const [newSlotId, setNewSlotId] = useState('slot-2');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  const studentBookings = bookings.filter(
    (b) => b.studentRoll === currentStudent.rollNumber
  );

  const upcomingList = studentBookings.filter(
    (b) => b.status === 'Booked' || b.status === 'Manual Pending'
  );
  const pastList = studentBookings.filter(
    (b) => b.status !== 'Booked' && b.status !== 'Manual Pending'
  );

  const displayedList = activeTab === 'upcoming' ? upcomingList : pastList;

  const openChangeModal = (booking: Booking) => {
    setChangingBooking(booking);
    setNewDate(booking.date);
    setNewSlotId(booking.slotId);
  };

  const confirmChangeSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!changingBooking) return;
    rescheduleBooking(changingBooking.id, newDate, newSlotId);
    setChangingBooking(null);
  };

  const confirmCancel = () => {
    if (!cancelTarget) return;
    cancelBooking(cancelTarget.id);
    setCancelTarget(null);
  };

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-5">
        {/* Title Row matching Stitch */}
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl sm:text-2xl font-bold text-[#0B162C] tracking-tight">
            My Bookings
          </h1>
          <Link
            to="/student/book"
            className="text-xs sm:text-sm font-semibold text-[#0B162C] hover:underline whitespace-nowrap"
          >
            + New Seat
          </Link>
        </div>

        {/* Segmented Control: Upcoming (N) | Past (M) */}
        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/70 max-w-md">
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all tabular-nums ${
              activeTab === 'upcoming'
                ? 'bg-white text-[#0B162C] shadow-xs'
                : 'text-slate-500 hover:text-[#0B162C]'
            }`}
          >
            Upcoming ({upcomingList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('past')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all tabular-nums ${
              activeTab === 'past'
                ? 'bg-white text-[#0B162C] shadow-xs'
                : 'text-slate-500 hover:text-[#0B162C]'
            }`}
          >
            Past ({pastList.length})
          </button>
        </div>

        {/* Bookings List */}
        {displayedList.length === 0 ? (
          <div className="border border-dashed border-slate-200 rounded-2xl p-8 text-center">
            <p className="text-sm font-semibold text-[#0B162C]">
              No {activeTab} bookings
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {activeTab === 'upcoming'
                ? 'Book a seat in Robotics, Drone, or AI bays to see it here.'
                : 'Completed, cancelled, or missed bookings appear here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {displayedList.map((booking, index) => {
              const isUpcoming =
                booking.status === 'Booked' || booking.status === 'Manual Pending';
              const showPrimaryCheckIn = isUpcoming && index === 0;

              return (
                <div
                  key={booking.id}
                  className="border border-slate-200 rounded-2xl p-4 bg-white flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-[#0B162C]">
                          {booking.sectionName}
                        </h2>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">
                          {booking.refCode} · Seat {booking.seatNumber}
                        </p>
                      </div>
                      <StatusBadge status={booking.status} />
                    </div>

                    <p className="text-xs font-mono text-slate-600 mt-3 tabular-nums">
                      {booking.displayDate} · {booking.slotLabel}
                    </p>
                  </div>

                  {isUpcoming && (
                    <div className="pt-2 flex items-center gap-2">
                      {showPrimaryCheckIn ? (
                        <>
                          <button
                            type="button"
                            onClick={() => navigate(`/student/check-in/${booking.id}`)}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#0B162C] hover:bg-[#162442] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            Check In
                          </button>
                          <button
                            type="button"
                            onClick={() => openChangeModal(booking)}
                            className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B162C] transition-colors whitespace-nowrap"
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelTarget(booking)}
                            className="px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-600 transition-colors whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openChangeModal(booking)}
                            className="flex-1 py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0B162C] transition-colors whitespace-nowrap"
                          >
                            Change Slot
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelTarget(booking)}
                            className="px-3.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-600 transition-colors whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Change Slot Modal */}
      {changingBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#0B162C]">
                Change Booking Slot
              </h3>
              <button
                type="button"
                onClick={() => setChangingBooking(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={confirmChangeSlot} className="mt-4 space-y-4">
              <p className="text-xs text-slate-500">
                Updating{' '}
                <span className="font-mono font-semibold text-[#0B162C]">
                  {changingBooking.refCode}
                </span>{' '}
                ({changingBooking.sectionName})
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  New Date
                </label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  New Time Slot
                </label>
                <select
                  value={newSlotId}
                  onChange={(e) => setNewSlotId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {timeSlots
                    .filter((t) => t.enabled)
                    .map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {slot.label}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChangingBooking(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Keep Current
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0B162C] text-white text-xs font-semibold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#0B162C]">Cancel Seat Booking?</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Are you sure you want to cancel{' '}
              <span className="font-mono font-semibold text-[#0B162C]">
                {cancelTarget.refCode}
              </span>{' '}
              for {cancelTarget.sectionName} on {cancelTarget.displayDate}?
            </p>
            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                Cancel Booking
              </button>
            </div>
          </div>
        </div>
      )}
    </StudentLayout>
  );
};
