import React, { useState } from 'react';
import { Search, ShieldCheck, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const BookingVerificationPage: React.FC = () => {
  const { bookings, updateBookingStatus } = useLab();

  const [lookup, setLookup] = useState('IL-2026-4819');
  const [feedback, setFeedback] = useState<string | null>(null);

  const normalized = lookup.trim().toUpperCase();
  const matchedBooking = bookings.find(
    (b) =>
      b.refCode.toUpperCase() === normalized ||
      b.studentRoll.toUpperCase() === normalized
  );

  const quickArrivals = bookings.filter(
    (b) => b.status === 'Booked' || b.status === 'Manual Pending'
  );

  const handleVerifyCheckIn = () => {
    if (!matchedBooking) return;
    updateBookingStatus(matchedBooking.id, 'Checked-in', 'Verification Desk');
    setFeedback(
      `Verified & checked in ${matchedBooking.studentName} (${matchedBooking.refCode}) to Seat ${matchedBooking.seatNumber}.`
    );
  };

  return (
    <InChargeLayout
      title="Booking Verification"
      subtitle="Verify student pass reference numbers and confirm bay/seat eligibility at lab entry"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Lookup & Verification Card */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
            <label
              htmlFor="verify-lookup"
              className="block text-xs font-bold text-[#0B162C] mb-2"
            >
              Scan or Enter Booking Reference / Roll Number
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="verify-lookup"
                type="text"
                value={lookup}
                onChange={(e) => {
                  setLookup(e.target.value);
                  setFeedback(null);
                }}
                placeholder="e.g., IL-2026-4819 or ME21B042"
                className="w-full pl-10 pr-4 py-3 rounded-xl border-2 border-[#0B162C] text-sm font-mono uppercase text-[#0B162C] focus:outline-none"
              />
            </div>

            {feedback && (
              <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            {matchedBooking ? (
              <div className="mt-5 border border-slate-200 rounded-2xl p-5 bg-slate-50/50 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#0B162C] text-white text-sm font-bold flex items-center justify-center shrink-0">
                      {matchedBooking.studentName
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0B162C]">
                        {matchedBooking.studentName}
                      </h2>
                      <p className="text-xs font-mono text-slate-500">
                        {matchedBooking.studentRoll} · Ref {matchedBooking.refCode}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={matchedBooking.status} />
                </div>

                <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/80 text-xs">
                  <div>
                    <dt className="text-slate-500">Assigned Bay</dt>
                    <dd className="font-bold text-[#0B162C] mt-0.5">
                      {matchedBooking.sectionName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Seat Number</dt>
                    <dd className="font-mono font-bold text-[#0B162C] mt-0.5">
                      {matchedBooking.seatNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Date</dt>
                    <dd className="font-mono font-semibold text-[#0B162C] mt-0.5 tabular-nums">
                      {matchedBooking.displayDate}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Time Slot</dt>
                    <dd className="font-mono font-semibold text-[#0B162C] mt-0.5 tabular-nums">
                      {matchedBooking.slotLabel}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Declared Purpose</dt>
                    <dd className="font-semibold text-[#0B162C] mt-0.5">
                      {matchedBooking.reason}
                    </dd>
                  </div>
                </dl>

                {matchedBooking.status === 'Booked' ||
                matchedBooking.status === 'Manual Pending' ? (
                  <div className="pt-2 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleVerifyCheckIn}
                      className="flex-1 py-3 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verify ID & Check In</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateBookingStatus(matchedBooking.id, 'No-show');
                        setFeedback(
                          `Marked ${matchedBooking.refCode} as No-show.`
                        );
                      }}
                      className="py-3 px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Mark No-show</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
                    Current status is <strong>{matchedBooking.status}</strong>
                    {matchedBooking.checkedInAt
                      ? ` (${matchedBooking.checkedInAt} via ${matchedBooking.checkInMethod})`
                      : '.'}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 p-6 rounded-2xl border border-dashed border-slate-200 text-center">
                <AlertTriangle className="w-6 h-6 text-amber-500 mx-auto" />
                <p className="text-sm font-bold text-[#0B162C] mt-2">
                  No Matching Pass Found
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Check the Reference ID or Roll Number, or select an expected arrival from
                  the right panel.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Expected Arrivals Quick-Select */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-[#0B162C]">
            Expected Arrivals ({quickArrivals.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click a reservation to load it into the verification desk.
          </p>

          <div className="mt-4 space-y-2.5">
            {quickArrivals.map((bk) => (
              <button
                key={bk.id}
                type="button"
                onClick={() => {
                  setLookup(bk.refCode);
                  setFeedback(null);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                  matchedBooking?.id === bk.id
                    ? 'border-2 border-[#0B162C] bg-slate-50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0B162C] truncate">
                    {bk.studentName} ·{' '}
                    <span className="font-mono">{bk.studentRoll}</span>
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                    {bk.refCode} · {bk.sectionName} ({bk.seatNumber})
                  </p>
                </div>
                <StatusBadge status={bk.status} />
              </button>
            ))}
          </div>
        </aside>
      </div>
    </InChargeLayout>
  );
};
