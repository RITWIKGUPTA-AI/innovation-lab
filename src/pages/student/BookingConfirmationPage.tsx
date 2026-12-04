import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  Crosshair,
  Printer,
  CalendarPlus,
  Copy,
  Check,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

function buildPassMatrix(seed: string, size = 15): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const nextBit = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) % 2 === 0;
  };

  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const stampFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      grid[r][c] = nextBit();
    }
  }

  stampFinder(0, 0);
  stampFinder(0, size - 5);
  stampFinder(size - 5, 0);

  return grid;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export const BookingConfirmationPage: React.FC = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { bookings, timeSlots, settings, lastCreatedBookingId } = useLab();
  const [copied, setCopied] = useState(false);

  const targetId = bookingId || lastCreatedBookingId;
  const booking = bookings.find((b) => b.id === targetId) || bookings[0];

  const matrix = useMemo(() => buildPassMatrix(booking.refCode), [booking.refCode]);

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(booking.refCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSlip = () => {
    const lines = [
      'INNOLAB — SEAT CONFIRMATION SLIP',
      '================================',
      `Booking Reference : ${booking.refCode}`,
      `Student           : ${booking.studentName}`,
      `Roll Number       : ${booking.studentRoll}`,
      `Lab Section       : ${booking.sectionName} · Seat ${booking.seatNumber}`,
      `Date              : ${booking.displayDate}`,
      `Time Slot         : ${booking.slotLabel}`,
      `Purpose of Visit  : ${booking.reason}`,
    ];
    if (booking.requestedEquipment && booking.requestedEquipment.length > 0) {
      lines.push(`Equipment Needed  : ${booking.requestedEquipment.join(', ')}`);
    }
    if (booking.teammates) {
      lines.push(`Teammates         : ${booking.teammates.toUpperCase()}`);
    }
    lines.push(
      `Status            : ${booking.status}`,
      '',
      `Check in via GPS within ${settings.checkInWindowMinutes} minutes of your slot start.`
    );

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.refCode}-confirmation.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCalendar = () => {
    const slot = timeSlots.find((s) => s.id === booking.slotId);
    const startHHMM = (slot?.startTime || '09:00').replace(':', '');
    const endHHMM = (slot?.endTime || '11:00').replace(':', '');
    const dateCompact = booking.date.replace(/-/g, '');
    const descParts = [
      `Reference: ${booking.refCode}`,
      `Seat: ${booking.seatNumber}`,
      `Purpose: ${booking.reason}`,
    ];
    if (booking.requestedEquipment?.length) {
      descParts.push(`Equipment: ${booking.requestedEquipment.join(', ')}`);
    }
    if (booking.teammates) {
      descParts.push(`Teammates: ${booking.teammates.toUpperCase()}`);
    }

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//InnoLab//Seat Booking//EN',
      'BEGIN:VEVENT',
      `UID:${booking.refCode}@innolab.edu`,
      `DTSTART:${dateCompact}T${startHHMM}00`,
      `DTEND:${dateCompact}T${endHHMM}00`,
      `SUMMARY:${escapeIcsText(`${settings.labName}: ${booking.sectionName} (Seat ${booking.seatNumber})`)}`,
      `LOCATION:${escapeIcsText(`${booking.sectionName}, ${settings.institutionName}`)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.refCode}-session.ics`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="Seat Pass Confirmation"
      backSubtitle={`Reference ${booking.refCode}`}
      backTo="/student/bookings"
    >
      <div className="max-w-xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#091426] tracking-tight">
                  Seat Confirmed
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Check in via GPS within {settings.checkInWindowMinutes} minutes of slot
                  start
                </p>
              </div>
            </div>
            <StatusBadge status={booking.status} />
          </div>

          <div className="py-5 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div>
                <p className="text-xs font-medium text-slate-500">Booking Reference</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-xl sm:text-2xl font-bold font-mono text-[#091426] tabular-nums">
                    {booking.refCode}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyRef}
                    title="Copy reference code"
                    className="no-print inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-slate-600 transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-teal-600" />
                        <span className="text-teal-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Assigned Seat</p>
                <p className="text-lg font-bold font-mono text-teal-700 tabular-nums">
                  {booking.seatNumber}
                </p>
              </div>
            </div>

            {/* Entry Desk Pass Matrix */}
            <div className="shrink-0 text-center">
              <div className="p-2 rounded-lg border border-slate-200 bg-white inline-block">
                <svg
                  viewBox={`0 0 ${matrix.length} ${matrix.length}`}
                  className="w-20 h-20 text-[#091426]"
                  role="img"
                  aria-label={`Pass code for ${booking.refCode}`}
                >
                  {matrix.map((row, r) =>
                    row.map((on, c) =>
                      on ? (
                        <rect
                          key={`${r}-${c}`}
                          x={c}
                          y={r}
                          width={1}
                          height={1}
                          fill="currentColor"
                        />
                      ) : null
                    )
                  )}
                </svg>
              </div>
              <p className="text-[10px] font-mono text-slate-400 mt-1 uppercase tracking-wider">
                Desk Pass
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-100 text-xs sm:text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Student</dt>
              <dd className="font-semibold text-[#091426] text-right">
                {booking.studentName}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Roll Number</dt>
              <dd className="font-mono font-semibold text-[#091426]">
                {booking.studentRoll}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Engineering Bay</dt>
              <dd className="font-semibold text-[#091426] text-right">
                {booking.sectionName}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Date</dt>
              <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                {booking.displayDate}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Time Slot</dt>
              <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                {booking.slotLabel}
              </dd>
            </div>
            <div className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 shrink-0">Purpose of Visit</dt>
              <dd className="font-semibold text-[#091426] sm:text-right break-words">
                {booking.reason}
              </dd>
            </div>
            {booking.requestedEquipment && booking.requestedEquipment.length > 0 && (
              <div className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-4">
                <dt className="text-slate-500 shrink-0">Equipment Needed</dt>
                <dd className="font-medium text-[#091426] sm:text-right leading-relaxed">
                  {booking.requestedEquipment.join(' · ')}
                </dd>
              </div>
            )}
            {booking.teammates && (
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-500 shrink-0">Teammates</dt>
                <dd className="font-mono font-medium text-[#091426] text-right">
                  {booking.teammates.toUpperCase()}
                </dd>
              </div>
            )}
          </dl>

          <div className="no-print mt-6 pt-5 border-t border-slate-100 space-y-2.5">
            <button
              type="button"
              onClick={() => navigate(`/student/check-in/${booking.id}`)}
              className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Crosshair className="w-4 h-4 text-teal-400" />
              <span>Proceed to GPS Check-in</span>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadCalendar}
                className="py-2.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#091426] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                <span>Calendar</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSlip}
                className="py-2.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#091426] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Slip (.txt)</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#091426] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};
