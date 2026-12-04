import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, PlusCircle, RotateCw } from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { Booking } from '../../types/lab';
import { getTodayIsoDate } from '../../utils/dates';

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
  const [newDate, setNewDate] = useState(() => getTodayIsoDate());
  const [newSlotId, setNewSlotId] = useState('slot-2');
  const [newReason, setNewReason] = useState('');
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
    setNewReason(booking.reason);
  };

  const confirmChangeSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!changingBooking || newReason.trim().length < 5) return;
    rescheduleBooking(changingBooking.id, newDate, newSlotId, newReason.trim());
    setChangingBooking(null);
  };

  const confirmCancel = () => {
    if (!cancelTarget) return;
    cancelBooking(cancelTarget.id);
    setCancelTarget(null);
  };

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#091426] tracking-tight">
              My Bookings
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage upcoming seat reservations, change time slots, or view past visits
            </p>
          </div>
          <Link
            to="/student/book"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Reservation</span>
          </Link>
        </div>

        {/* Segmented Control */}
        <div className="grid grid-cols-2 p-1 bg-slate-200/70 rounded-lg max-w-sm">
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`py-2 px-3 rounded-md text-xs font-semibold transition-all tabular-nums whitespace-nowrap ${
              activeTab === 'upcoming'
                ? 'bg-white text-[#091426] shadow-xs'
                : 'text-slate-600 hover:text-[#091426]'
            }`}
          >
            Upcoming ({upcomingList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('past')}
            className={`py-2 px-3 rounded-md text-xs font-semibold transition-all tabular-nums whitespace-nowrap ${
              activeTab === 'past'
                ? 'bg-white text-[#091426] shadow-xs'
                : 'text-slate-600 hover:text-[#091426]'
            }`}
          >
            Past ({pastList.length})
          </button>
        </div>

        {/* Bookings List */}
        {displayedList.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-bold text-[#091426]">No {activeTab} bookings</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {activeTab === 'upcoming'
                ? 'Book a seat in Robotics, Drone, or AI bays to see it here.'
                : 'Completed, cancelled, or missed bookings appear here.'}
            </p>
            {activeTab === 'upcoming' && (
              <Link
                to="/student/book"
                className="inline-block mt-4 px-4 py-2 rounded-lg bg-[#091426] text-white text-xs font-semibold"
              >
                Book a Seat
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedList.map((booking, index) => {
              const isUpcoming =
                booking.status === 'Booked' || booking.status === 'Manual Pending';
              const showPrimaryCheckIn = isUpcoming && index === 0;

              return (
                <div
                  key={booking.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-[#091426]">
                          {booking.sectionName}
                        </h2>
                        <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums">
                          {booking.refCode} · Seat {booking.seatNumber}
                        </p>
                      </div>
                      <StatusBadge status={booking.status} />
                    </div>

                    <p className="text-xs font-mono text-slate-700 mt-3 tabular-nums">
                      {booking.displayDate} · {booking.slotLabel}
                    </p>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed break-words">
                      {booking.reason}
                    </p>
                    {booking.requestedEquipment && booking.requestedEquipment.length > 0 && (
                      <p className="text-[11px] text-teal-700 mt-1.5 truncate">
                        Equipment: {booking.requestedEquipment.join(' · ')}
                      </p>
                    )}
                    {booking.teammates && (
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5 truncate">
                        With: {booking.teammates.toUpperCase()}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                    {isUpcoming ? (
                      <>
                        {showPrimaryCheckIn && (
                          <button
                            type="button"
                            onClick={() => navigate(`/student/check-in/${booking.id}`)}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            GPS Check-in
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openChangeModal(booking)}
                          className={`${
                            showPrimaryCheckIn ? '' : 'flex-1'
                          } px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426] transition-colors whitespace-nowrap`}
                        >
                          Change Slot
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancelTarget(booking)}
                          className="px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 transition-colors whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <div className="w-full flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/student/confirmation/${booking.id}`)}
                          className="text-xs font-semibold text-[#091426] hover:underline whitespace-nowrap"
                        >
                          View Slip →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const params = new URLSearchParams({
                              section: booking.sectionId,
                              reason: booking.reason,
                            });
                            navigate(`/student/book?${params.toString()}`);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-teal-700 transition-colors whitespace-nowrap"
                        >
                          <RotateCw className="w-3 h-3" />
                          <span>Book Again</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Change Slot Modal */}
      {changingBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#091426]">Change Booking Slot</h3>
              <button
                type="button"
                onClick={() => setChangingBooking(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={confirmChangeSlot} className="mt-4 space-y-4">
              <p className="text-xs text-slate-500">
                Updating{' '}
                <span className="font-mono font-semibold text-[#091426]">
                  {changingBooking.refCode}
                </span>{' '}
                ({changingBooking.sectionName})
              </p>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  New Date
                </label>
                <input
                  type="date"
                  min={getTodayIsoDate()}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:border-teal-600"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  New Time Slot
                </label>
                <select
                  value={newSlotId}
                  onChange={(e) => setNewSlotId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-teal-600"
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
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#091426]">
                    Purpose of Visit
                  </label>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {newReason.length}/200
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="Write your updated purpose of visit..."
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                />
                {newReason.trim().length > 0 && newReason.trim().length < 5 && (
                  <p className="text-[11px] text-[#E1524B] mt-1">
                    Enter at least 5 characters.
                  </p>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChangingBooking(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Keep Current
                </button>
                <button
                  type="submit"
                  disabled={newReason.trim().length < 5}
                  className="px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 text-white text-xs font-semibold transition-colors"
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
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#091426]">Cancel Seat Booking?</h3>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Are you sure you want to cancel{' '}
              <span className="font-mono font-semibold text-[#091426]">
                {cancelTarget.refCode}
              </span>{' '}
              for {cancelTarget.sectionName} on {cancelTarget.displayDate}?
            </p>
            <div className="flex items-center justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={confirmCancel}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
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
