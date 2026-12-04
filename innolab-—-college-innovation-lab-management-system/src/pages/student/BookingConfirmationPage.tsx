import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, FileText } from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { useLab } from '../../context/LabContext';

export const BookingConfirmationPage: React.FC = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { bookings, lastCreatedBookingId } = useLab();

  const targetId = bookingId || lastCreatedBookingId;
  const booking =
    bookings.find((b) => b.id === targetId) || bookings[0];

  const handleDownloadSlip = () => {
    const content = [
      'INNOLAB — SEAT CONFIRMATION SLIP',
      '================================',
      `Booking Reference : ${booking.refCode}`,
      `Student           : ${booking.studentName}`,
      `Roll Number       : ${booking.studentRoll}`,
      `Lab Section       : ${booking.sectionName} · Seat ${booking.seatNumber}`,
      `Date              : ${booking.displayDate}`,
      `Time Slot         : ${booking.slotLabel}`,
      `Reason            : ${booking.reason}`,
      `Status            : ${booking.status}`,
      '',
      'Check in via GPS within 15 minutes of your slot start.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.refCode}-confirmation.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <StudentLayout headerVariant="brand">
      <div className="max-w-lg mx-auto py-4 sm:py-6 text-center">
        <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>

        <h1 className="text-2xl font-bold text-[#0B162C] tracking-tight mt-4">
          Seat Confirmed
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
          Your Innovation Lab seat is reserved. Check in via GPS within 15 minutes of your
          slot start.
        </p>

        {/* Reference & Details Card matching Stitch */}
        <div className="mt-6 border border-slate-200 rounded-2xl p-5 bg-white text-left">
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl py-4 px-4 text-center">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Booking Reference
            </p>
            <p className="text-xl sm:text-2xl font-bold font-mono text-[#0B162C] mt-1 tracking-tight tabular-nums">
              {booking.refCode}
            </p>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-xs sm:text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Student</dt>
              <dd className="font-semibold text-[#0B162C]">{booking.studentName}</dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Roll Number</dt>
              <dd className="font-mono font-semibold text-[#0B162C]">
                {booking.studentRoll}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Section</dt>
              <dd className="font-semibold text-[#0B162C] text-right">
                {booking.sectionName} · Seat {booking.seatNumber}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Date</dt>
              <dd className="font-mono font-semibold text-[#0B162C] tabular-nums">
                {booking.displayDate}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Time Slot</dt>
              <dd className="font-mono font-semibold text-[#0B162C] tabular-nums">
                {booking.slotLabel}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Reason</dt>
              <dd className="font-semibold text-[#0B162C] text-right">
                {booking.reason}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={handleDownloadSlip}
            className="w-full py-3 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0B162C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <FileText className="w-4 h-4 text-slate-500" />
            <span>Download Confirmation Slip</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/student/bookings')}
            className="w-full py-3 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            View My Bookings
          </button>
        </div>
      </div>
    </StudentLayout>
  );
};
