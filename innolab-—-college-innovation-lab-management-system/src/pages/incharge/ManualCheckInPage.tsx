import React, { useState } from 'react';
import { UserCheck, Check, X, AlertCircle, CheckCircle2 } from 'lucide-react';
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Pending Student Requests Queue */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[#0B162C]">
                  Pending Manual Requests ({pendingQueue.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Students waiting at the entrance after GPS verification issues
                </p>
              </div>
            </div>

            {pendingQueue.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-200 text-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                <p className="text-sm font-bold text-[#0B162C] mt-2">
                  All Manual Requests Cleared
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  New requests from the Student GPS Check-in screen appear here in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingQueue.map((req) => (
                  <div
                    key={req.id}
                    className="border border-slate-200 rounded-2xl p-4 bg-amber-50/40"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#0B162C]">
                          {req.studentName}{' '}
                          <span className="font-mono text-xs font-normal text-slate-500">
                            ({req.studentRoll})
                          </span>
                        </p>
                        <p className="text-xs font-mono text-slate-600 mt-0.5">
                          {req.bookingRef} · {req.sectionName} · Seat {req.seatNumber}
                        </p>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>

                    <div className="mt-3 p-2.5 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-700 flex items-center justify-between gap-2">
                      <span>{req.reason}</span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {req.requestedAt}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleManualRequest(req.id, 'Approved')}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve & Check In</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualRequest(req.id, 'Declined')}
                        className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Override Audit Log */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-[#0B162C]">
                Manual Override History
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {historyLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#0B162C]">
                      {log.studentName}{' '}
                      <span className="font-mono text-slate-500">
                        ({log.bookingRef})
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {log.reason} · {log.requestedAt}
                    </p>
                  </div>
                  <StatusBadge status={log.status} />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Panel: Direct Manual Override Form */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0B162C] flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0B162C]">
                Direct Manual Override
              </h2>
              <p className="text-[11px] text-slate-500">
                Check in a student with a confirmed booking after physical ID check
              </p>
            </div>
          </div>

          {deskResult && (
            <div
              className={`mt-4 p-3 rounded-xl border text-xs flex items-start gap-2 ${
                deskResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {deskResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{deskResult.message}</span>
            </div>
          )}

          <form onSubmit={handleDirectCheckIn} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="manual-ref"
                className="block text-xs font-semibold text-[#0B162C] mb-1.5"
              >
                Booking Reference or Roll Number
              </label>
              <input
                id="manual-ref"
                type="text"
                value={refOrRoll}
                onChange={(e) => setRefOrRoll(e.target.value)}
                placeholder="e.g., IL-2026-4819 or ME21B042"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono uppercase focus:outline-none focus:border-[#0B162C]"
              />
            </div>

            <div>
              <label
                htmlFor="manual-reason"
                className="block text-xs font-semibold text-[#0B162C] mb-1.5"
              >
                Override Reason
              </label>
              <select
                id="manual-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-[#0B162C]"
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
              className="w-full py-3 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              Confirm Manual Check-in
            </button>
          </form>
        </aside>
      </div>
    </InChargeLayout>
  );
};
