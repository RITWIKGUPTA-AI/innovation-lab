import React, { useState } from 'react';
import {
  Search,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  X,
  ChevronRight,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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
        <div className="lg:col-span-7">
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <label
              htmlFor="verify-lookup"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
            >
              Scan or Enter Booking Reference / Roll Number
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="verify-lookup"
                type="text"
                value={lookup}
                onChange={(e) => {
                  setLookup(e.target.value);
                  setFeedback(null);
                }}
                placeholder="e.g., IL-2026-4819 or ME21B042"
                className="w-full pl-10 pr-10 py-3 rounded-lg border-2 border-[#091426] text-sm font-mono uppercase text-[#091426] placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:border-teal-600 transition-colors"
              />
              {lookup && (
                <button
                  type="button"
                  onClick={() => {
                    setLookup('');
                    setFeedback(null);
                  }}
                  aria-label="Clear lookup"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-[#091426] hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <AnimatePresence mode="wait">
              {feedback && (
                <motion.div
                  key={feedback}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="mt-4 p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>{feedback}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {matchedBooking ? (
                <motion.div
                  key={matchedBooking.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="mt-6 pt-6 border-t border-slate-100 space-y-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-[#091426] text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {matchedBooking.studentName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-[#091426] truncate">
                          {matchedBooking.studentName}
                        </h2>
                        <p className="text-xs font-mono text-slate-500 truncate mt-0.5">
                          {matchedBooking.studentRoll} · Ref {matchedBooking.refCode}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={matchedBooking.status} />
                  </div>

                  <dl className="grid grid-cols-2 gap-x-6 gap-y-4 pt-5 border-t border-slate-100 text-xs">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Assigned Bay
                      </dt>
                      <dd className="font-bold text-[#091426] mt-1 text-sm">
                        {matchedBooking.sectionName}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Seat Number
                      </dt>
                      <dd className="font-mono font-bold text-[#091426] mt-1 text-sm tabular-nums">
                        {matchedBooking.seatNumber}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Date
                      </dt>
                      <dd className="font-mono font-semibold text-[#091426] mt-1 tabular-nums">
                        {matchedBooking.displayDate}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Time Slot
                      </dt>
                      <dd className="font-mono font-semibold text-[#091426] mt-1 tabular-nums">
                        {matchedBooking.slotLabel}
                      </dd>
                    </div>
                    <div className="col-span-2 pt-3 border-t border-slate-100">
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Declared Purpose
                      </dt>
                      <dd className="font-medium text-[#091426] mt-1 break-words">
                        {matchedBooking.reason}
                      </dd>
                    </div>
                    {matchedBooking.requestedEquipment &&
                      matchedBooking.requestedEquipment.length > 0 && (
                        <div className="col-span-2 pt-3 border-t border-slate-100">
                          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Requested Equipment
                          </dt>
                          <dd className="font-medium text-teal-800 mt-1">
                            {matchedBooking.requestedEquipment.join(' · ')}
                          </dd>
                        </div>
                      )}
                    {matchedBooking.teammates && (
                      <div className="col-span-2 pt-3 border-t border-slate-100">
                        <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Teammates
                        </dt>
                        <dd className="font-mono font-medium text-[#091426] mt-1">
                          {matchedBooking.teammates.toUpperCase()}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {matchedBooking.status === 'Booked' ||
                  matchedBooking.status === 'Manual Pending' ? (
                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleVerifyCheckIn}
                        className="flex-1 py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                      >
                        <ShieldCheck className="w-4 h-4 text-teal-400" />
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
                        className="py-2.5 px-4 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Mark No-show</span>
                      </button>
                    </div>
                  ) : (
                    <div className="pt-4 border-t border-slate-100 text-xs text-slate-600">
                      Current status is{' '}
                      <strong className="text-[#091426]">
                        {matchedBooking.status}
                      </strong>
                      {matchedBooking.checkedInAt
                        ? ` · ${matchedBooking.checkedInAt} via ${matchedBooking.checkInMethod}`
                        : '.'}
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="no-match"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="mt-6 pt-8 pb-4 border-t border-slate-100 text-center"
                >
                  <AlertTriangle className="w-6 h-6 text-amber-500 mx-auto" />
                  <p className="text-sm font-bold text-[#091426] mt-2">
                    No Matching Pass Found
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Check the Reference ID or Roll Number, or select an expected arrival
                    from the right panel.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Panel: Expected Arrivals Quick-Select */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#091426]">Expected Arrivals</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select a reservation to load at the verification desk
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[#091426] tabular-nums">
              {quickArrivals.length}
            </span>
          </div>

          {quickArrivals.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <CheckCircle2 className="w-6 h-6 text-teal-600 mx-auto" />
              <p className="text-xs font-semibold text-[#091426] mt-2">
                All expected arrivals checked in
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {quickArrivals.map((bk) => {
                const isSelected = matchedBooking?.id === bk.id;
                return (
                  <button
                    key={bk.id}
                    type="button"
                    onClick={() => {
                      setLookup(bk.refCode);
                      setFeedback(null);
                    }}
                    className={`w-full text-left px-5 py-3.5 transition-colors flex items-center justify-between gap-3 ${
                      isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#091426] truncate">
                        {bk.studentName}{' '}
                        <span className="font-mono font-normal text-slate-500">
                          · {bk.studentRoll}
                        </span>
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate tabular-nums">
                        {bk.refCode} · {bk.sectionName} · {bk.seatNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={bk.status} />
                      <ChevronRight
                        className={`w-3.5 h-3.5 transition-transform ${
                          isSelected
                            ? 'text-teal-700 translate-x-0.5'
                            : 'text-slate-300'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </InChargeLayout>
  );
};
