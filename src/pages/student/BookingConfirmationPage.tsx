import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  FileText,
  LogOut,
  Printer,
  CalendarPlus,
  Copy,
  Check,
  Download,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { formatIstDateTime12h, parseUtcTimestamp } from '../../utils/dates';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

export const BookingConfirmationPage: React.FC = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const {
    bookings,
    settings,
    lastCreatedLogId,
    checkOutByLogId,
    saving,
    savingId,
    showToast,
  } = useLab();

  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const targetId = bookingId || lastCreatedLogId;
  const booking = bookings.find((b) => b.id === targetId) || bookings[0] || null;

  useEffect(() => {
    if (!booking) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(booking.id, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#091426',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [booking]);

  if (!booking) {
    return (
      <StudentLayout
        headerVariant="back"
        backTitle="Visit Pass Slip"
        backSubtitle="No attendance record selected"
        backTo="/student/dashboard"
      >
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="text-lg font-bold text-[#091426]">No Visit Record Found</h1>
          <p className="text-xs text-slate-500 mt-1.5">
            Check in a student first to generate a scannable visit pass slip.
          </p>
          <Link
            to="/student/book"
            className="inline-block mt-4 px-4 py-2 rounded-lg bg-[#091426] text-white text-xs font-semibold"
          >
            Go to Check-In
          </Link>
        </div>
      </StudentLayout>
    );
  }

  const isOpen = booking.status === 'Checked-in';
  const isBusy = saving && savingId === booking.id;

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(booking.refCode);
      setCopied(true);
      showToast('Reference copied', 'info', booking.refCode);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${booking.refCode}-qr-pass.png`;
    link.click();
    showToast('QR pass downloaded', 'success', `${booking.refCode}-qr-pass.png`);
  };

  const handleDownloadSlip = () => {
    const lines = [
      'INNOLAB — ATTENDANCE PASS SLIP',
      '==============================',
      `Log Reference     : ${booking.refCode}`,
      `Log UUID          : ${booking.id}`,
      `Student           : ${booking.studentName}`,
      `Email             : ${booking.studentEmail}`,
      `Phone             : ${booking.studentPhone}`,
      `Date              : ${booking.displayDate}`,
      `Check-in (IST)    : ${booking.checkInIst} IST`,
      `Check-out (IST)   : ${booking.checkOutIst ? `${booking.checkOutIst} IST` : 'Active (Open Visit)'}`,
      `Duration          : ${booking.durationLabel}`,
      `Purpose of Visit  : ${booking.purpose}`,
      `Status            : ${booking.status}`,
      ...(booking.geoDistanceMeters !== undefined
        ? [
            `GPS Distance      : ${booking.geoDistanceMeters}m from lab (±${booking.geoAccuracyMeters ?? 0}m)`,
          ]
        : []),
      ...(booking.geoVerifiedAt
        ? [`GPS Verified At   : ${formatIstDateTime12h(booking.geoVerifiedAt)}`]
        : []),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.refCode}-attendance-slip.txt`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Slip downloaded', 'success', `${booking.refCode}-attendance-slip.txt`);
  };

  const handleDownloadCalendar = () => {
    const start = parseUtcTimestamp(booking.checkInIso) || new Date();
    const end =
      parseUtcTimestamp(booking.checkOutIso) ||
      new Date(start.getTime() + 2 * 60 * 60 * 1000);

    const descParts = [
      `Reference: ${booking.refCode}`,
      `Student: ${booking.studentName} (${booking.studentEmail})`,
      `Purpose: ${booking.purpose}`,
      `Check-in: ${booking.checkInIst} IST`,
      `Check-out: ${booking.checkOutIst ? `${booking.checkOutIst} IST` : 'Open'}`,
    ];

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//InnoLab//Attendance Log//EN',
      'BEGIN:VEVENT',
      `UID:${booking.id}@innolab.edu`,
      `DTSTART:${toIcsUtc(start)}`,
      `DTEND:${toIcsUtc(end)}`,
      `SUMMARY:${escapeIcsText(`${settings.labName}: ${booking.studentName}`)}`,
      `LOCATION:${escapeIcsText(settings.institutionName)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.refCode}-visit.ics`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Calendar invite exported', 'success', `${booking.refCode}-visit.ics`);
  };

  const handleCheckOut = async () => {
    setError(null);
    const res = await checkOutByLogId(booking.id);
    if (!res.ok) {
      setError(res.error || 'Could not check out visit.');
    }
  };

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="Attendance Pass Slip"
      backSubtitle={`Reference ${booking.refCode}`}
      backTo="/student/bookings"
    >
      <div className="max-w-xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  isOpen
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#091426] tracking-tight">
                  {isOpen ? 'Checked In' : 'Visit Completed'}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Saved permanently · Displayed in IST (12-hour)
                </p>
              </div>
            </div>
            <StatusBadge status={booking.status} />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="py-5 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-2.5">
              <div>
                <p className="text-xs font-medium text-slate-500">Log Reference</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-xl sm:text-2xl font-bold font-mono text-[#091426] tabular-nums">
                    {booking.refCode}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyRef()}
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
                <p className="text-xs font-medium text-slate-500">Check-in Time (IST)</p>
                <p className="text-lg font-bold font-mono text-teal-700 tabular-nums">
                  {booking.checkInIst} IST
                </p>
              </div>
            </div>

            {/* Scannable Standard QR Pass */}
            <div className="shrink-0 text-center">
              <div className="p-1.5 rounded-lg border border-slate-200 bg-white inline-block">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`Scannable QR pass for ${booking.refCode}`}
                    className="w-24 h-24 block"
                  />
                ) : (
                  <div className="w-24 h-24 bg-slate-100 animate-pulse rounded" />
                )}
              </div>
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className="no-print mt-1 inline-flex items-center justify-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-teal-700 transition-colors"
              >
                <Download className="w-2.5 h-2.5" />
                <span>Save QR</span>
              </button>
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
              <dt className="text-slate-500 shrink-0">Email</dt>
              <dd className="font-mono text-xs text-[#091426] truncate">
                {booking.studentEmail}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Phone</dt>
              <dd className="font-mono font-semibold text-[#091426]">
                {booking.studentPhone}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Date</dt>
              <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                {booking.displayDate}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Check-in (IST)</dt>
              <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                {booking.checkInIst} IST
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Check-out (IST)</dt>
              <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                {booking.checkOutIst ? `${booking.checkOutIst} IST` : 'Active (Open Visit)'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">Duration</dt>
              <dd className="font-mono text-[#091426] tabular-nums">
                {booking.durationLabel}
              </dd>
            </div>
            <div className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 shrink-0">Purpose of Visit</dt>
              <dd className="font-semibold text-[#091426] sm:text-right break-words">
                {booking.purpose}
              </dd>
            </div>
            {booking.geoDistanceMeters !== undefined && (
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-500 shrink-0">GPS Verification</dt>
                <dd className="font-mono font-semibold text-emerald-700 tabular-nums text-right">
                  {booking.geoDistanceMeters}m from lab (±{booking.geoAccuracyMeters ?? 0}m)
                </dd>
              </div>
            )}
            {booking.geoVerifiedAt && (
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-slate-500 shrink-0">GPS Verified At</dt>
                <dd className="font-mono text-xs text-[#091426] tabular-nums text-right">
                  {formatIstDateTime12h(booking.geoVerifiedAt)}
                </dd>
              </div>
            )}
          </dl>

          <div className="no-print mt-6 pt-5 border-t border-slate-100 space-y-2.5">
            {isOpen ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleCheckOut()}
                className="w-full py-3 px-4 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Check-Out…</span>
                  </>
                ) : (
                  <>
                    <LogOut className="w-4 h-4" />
                    <span>Check Out Now (Same Row)</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/incharge/schedule')}
                className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                View in Daily Sheet →
              </button>
            )}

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
