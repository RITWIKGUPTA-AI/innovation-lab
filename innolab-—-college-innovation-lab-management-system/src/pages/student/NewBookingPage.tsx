import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Calendar } from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { useLab } from '../../context/LabContext';
import { VISIT_PURPOSES } from '../../data/mockData';

export const NewBookingPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentStudent, sections, timeSlots, createBooking } = useLab();

  const [date, setDate] = useState('2026-12-03');
  const [selectedSectionId, setSelectedSectionId] = useState('robotics');
  const [selectedSlotId, setSelectedSlotId] = useState('slot-1');
  const [reason, setReason] = useState(VISIT_PURPOSES[0]);

  const selectedSection =
    sections.find((s) => s.id === selectedSectionId) || sections[0];
  const enabledSlots = timeSlots.filter((t) => t.enabled);
  const selectedSlot =
    enabledSlots.find((t) => t.id === selectedSlotId) || enabledSlots[0];

  const formatSummaryDate = (iso: string) => {
    const [y, m, d] = iso.split('-');
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return `${d} ${months[Number(m) - 1] || 'Dec'} ${y}`;
  };

  const handleBookSeat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSection || !selectedSlot) return;
    const booking = createBooking({
      date,
      sectionId: selectedSection.id,
      slotId: selectedSlot.id,
      reason,
    });
    navigate(`/student/confirmation/${booking.id}`);
  };

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="Book a Lab Seat"
      backSubtitle="Select date, lab section, and time slot"
      backTo="/student/dashboard"
    >
      <form onSubmit={handleBookSeat} className="space-y-6">
        {/* Student Identity Strip */}
        <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0B162C]">
            <User className="w-4 h-4 text-slate-400" />
            <span>{currentStudent.fullName}</span>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
            {currentStudent.rollNumber}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form Steps */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Date */}
            <div>
              <label
                htmlFor="booking-date"
                className="block text-xs font-bold text-[#0B162C] mb-2"
              >
                1. Date
              </label>
              <div className="relative">
                <input
                  id="booking-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#0B162C] bg-white text-sm font-medium text-[#0B162C] focus:outline-none"
                />
                <Calendar className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none hidden" />
              </div>
            </div>

            {/* 2. Lab Section */}
            <div>
              <span className="block text-xs font-bold text-[#0B162C] mb-2">
                2. Lab Section
              </span>
              <div className="space-y-2.5">
                {sections.map((sec) => {
                  const isSelected = sec.id === selectedSectionId;
                  const isFull = sec.freeSeats === 0 || sec.status !== 'Open';

                  let badgeStyle = 'bg-emerald-50 text-emerald-700';
                  let dotColor = 'bg-emerald-500';
                  let badgeText = `${sec.freeSeats} / ${sec.totalSeats} free`;

                  if (sec.status === 'Maintenance') {
                    badgeStyle = 'bg-amber-50 text-amber-700';
                    dotColor = 'bg-amber-500';
                    badgeText = 'Maintenance';
                  } else if (sec.status === 'Closed' || sec.freeSeats === 0) {
                    badgeStyle = 'bg-red-50 text-red-600';
                    dotColor = 'bg-red-500';
                    badgeText = `0 / ${sec.totalSeats} full`;
                  } else if (sec.freeSeats <= 4) {
                    badgeStyle = 'bg-amber-50 text-amber-700';
                    dotColor = 'bg-amber-500';
                    badgeText = `${sec.freeSeats} / ${sec.totalSeats} left`;
                  }

                  return (
                    <button
                      key={sec.id}
                      type="button"
                      disabled={isFull}
                      onClick={() => setSelectedSectionId(sec.id)}
                      className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isFull
                          ? 'bg-slate-50 border-slate-200 opacity-65 cursor-not-allowed'
                          : isSelected
                          ? 'bg-white border-2 border-[#0B162C]'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0B162C]">
                          {sec.shortName}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {sec.description}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 tabular-nums ${badgeStyle}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                        {badgeText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Available Time Slot */}
            <div>
              <span className="block text-xs font-bold text-[#0B162C] mb-2">
                3. Available Time Slot
              </span>
              <div className="space-y-2">
                {enabledSlots.map((slot) => {
                  const isSelected = slot.id === selectedSlotId;
                  const seatsLeft =
                    slot.seatsLeftBySection[selectedSectionId] ?? slot.defaultCapacity;
                  const full = seatsLeft === 0;

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={full}
                      onClick={() => setSelectedSlotId(slot.id)}
                      className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                        full
                          ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'bg-white border-2 border-[#0B162C]'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-mono font-semibold text-[#0B162C] tabular-nums">
                        {slot.label}
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isSelected ? 'text-[#0B162C]' : 'text-slate-500'
                        }`}
                      >
                        {full
                          ? 'Full'
                          : isSelected
                          ? 'Selected'
                          : `${seatsLeft} seats left`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Purpose of Visit */}
            <div>
              <label
                htmlFor="booking-purpose"
                className="block text-xs font-bold text-[#0B162C] mb-2"
              >
                4. Purpose of Visit
              </label>
              <select
                id="booking-purpose"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
              >
                {VISIT_PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Summary Card */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-6">
            <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/70">
              <h2 className="text-sm font-bold text-[#0B162C] mb-3">
                Booking Summary
              </h2>
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Section</dt>
                  <dd className="font-semibold text-[#0B162C]">
                    {selectedSection?.shortName}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Date</dt>
                  <dd className="font-mono font-semibold text-[#0B162C] tabular-nums">
                    {formatSummaryDate(date)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Time Slot</dt>
                  <dd className="font-mono font-semibold text-[#0B162C] tabular-nums">
                    {selectedSlot?.label}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Reason</dt>
                  <dd className="font-semibold text-[#0B162C] text-right">
                    {reason}
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-5 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-sm font-semibold transition-colors"
            >
              Book Seat
            </button>
          </div>
        </div>
      </form>
    </StudentLayout>
  );
};
