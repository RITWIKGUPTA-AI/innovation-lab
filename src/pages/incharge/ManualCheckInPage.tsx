import React, { useState } from 'react';
import { UserCheck, Check, X, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

const OVERRIDE_REASONS = [
  'Indoor GPS Drift (> 50m radius)',
  'Browser Location Permission Blocked',
  'Phone Battery Dead — Verified Physical ID',
  'Campus Wi-Fi Location Mismatch',
];

export const ManualCheckInPage: React.FC = () => {
  const {
    manualRequests,
    handleManualRequest,
    createManualWalkInCheckIn,
  } = useLab();

  const [refOrRoll, setRefOrRoll] = useState('');
  const [reason, setReason] = useState(OVERRIDE_REASONS[0]);
  const [deskResult, setDeskResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const pendingQueue = manualRequests.filter((r) => r.status === 'Pending');
  const historyLogs = manualRequests.filter((r) => r.status !== 'Pending');
  const approvedCount = manualRequests.filter((r) => r.status === 'Approved').length;
  const declinedCount = manualRequests.filter((r) => r.status === 'Declined').length;

  const handleDirectCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refOrRoll.trim()) return;
    const res = createManualWalkInCheckIn(refOrRoll, reason);
    setDeskResult(res);
    if (res.ok) setRefOrRoll('');
  };

  return (
    <InChargeLayout
      title="Manual Check-in Desk"
      subtitle="Approve student GPS exception requests and perform verified ID overrides"
    >
      <div className="space-y-6">
        {/* Summary Metrics Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-3 divide-x divide-slate-100">
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pending Queue
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-amber-600 tabular-nums">
              {pendingQueue.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Approved Overrides
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
              {approvedCount}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Declined
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-700 tabular-nums">
              {declinedCount}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Pending Student Requests Queue */}
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#091426]">
                    Pending Manual Requests
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Students waiting at the entrance after GPS verification issues
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-[#091426] tabular-nums">
                  {pendingQueue.length}
                </span>
              </div>

              {pendingQueue.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <CheckCircle2 className="w-7 h-7 text-teal-600 mx-auto" />
                  <p className="text-sm font-bold text-[#091426] mt-2">
                    All Manual Requests Cleared
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    New requests from the Student GPS Check-in screen appear here in real
                    time.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  <AnimatePresence initial={false}>
                    {pendingQueue.map((req) => (
                      <motion.div
                        key={req.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18 }}
                        className="px-5 py-4 bg-amber-50/25 hover:bg-amber-50/40 transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#091426]">
                              {req.studentName}{' '}
                              <span className="font-mono text-xs font-normal text-slate-500">
                                · {req.studentRoll}
                              </span>
                            </p>
                            <p className="text-xs font-mono text-slate-600 mt-0.5 tabular-nums">
                              {req.bookingRef} · {req.sectionName} · Seat {req.seatNumber}
                            </p>
                          </div>
                          <StatusBadge status={req.status} />
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <span>{req.reason}</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {req.requestedAt}
                          </span>
                        </div>

                        <div className="mt-3.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleManualRequest(req.id, 'Approved')}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5 text-teal-400" />
                            <span>Approve & Check In</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleManualRequest(req.id, 'Declined')}
                            className="px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Decline</span>
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </section>

            {/* Recent Override Audit Log */}
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#091426]">
                  Manual Override History
                </h2>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {historyLogs.length}
                </span>
              </div>
              {historyLogs.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">
                  No completed manual overrides yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {historyLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#091426] truncate">
                          {log.studentName}{' '}
                          <span className="font-mono font-normal text-slate-500">
                            · {log.bookingRef}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {log.reason} · {log.requestedAt}
                        </p>
                      </div>
                      <StatusBadge status={log.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Panel: Direct Manual Override Form */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-9 h-9 rounded-lg bg-[#091426] text-teal-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#091426]">
                  Direct Manual Override
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Check in a confirmed booking after physical ID check
                </p>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {deskResult && (
                <motion.div
                  key={deskResult.message}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className={`mt-4 p-3 rounded-lg border text-xs flex items-start gap-2 ${
                    deskResult.ok
                      ? 'bg-teal-50 border-teal-200 text-teal-900'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  {deskResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{deskResult.message}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleDirectCheckIn} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="manual-ref"
                  className="block text-xs font-semibold text-[#091426] mb-1.5"
                >
                  Booking Reference or Roll Number
                </label>
                <div className="relative">
                  <input
                    id="manual-ref"
                    type="text"
                    value={refOrRoll}
                    onChange={(e) => {
                      setRefOrRoll(e.target.value);
                      if (deskResult) setDeskResult(null);
                    }}
                    placeholder="e.g., IL-2026-4819 or ME21B042"
                    required
                    className="w-full px-3.5 pr-9 py-2.5 rounded-lg border border-slate-200 text-sm font-mono uppercase text-[#091426] placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:border-teal-600 transition-colors"
                  />
                  {refOrRoll && (
                    <button
                      type="button"
                      onClick={() => setRefOrRoll('')}
                      aria-label="Clear reference input"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-[#091426]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="manual-reason"
                  className="block text-xs font-semibold text-[#091426] mb-1.5"
                >
                  Override Reason
                </label>
                <select
                  id="manual-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-[#091426] focus:outline-none focus:border-teal-600 transition-colors"
                >
                  {OVERRIDE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Confirm Manual Check-in
              </button>
            </form>
          </aside>
        </div>
      </div>
    </InChargeLayout>
  );
};
