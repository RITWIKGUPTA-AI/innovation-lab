import React, { useState } from 'react';
import { Calendar, Clock, Check, UserX } from 'lucide-react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const DailySchedulePage: React.FC = () => {
  const { bookings, sections, timeSlots, updateBookingStatus } = useLab();

  const [selectedDate, setSelectedDate] = useState('2026-12-02');
  const [sectionFilter, setSectionFilter] = useState('all');

  const dateBookings = bookings.filter((b) => {
    const matchesDate = b.date === selectedDate;
    const matchesSec = sectionFilter === 'all' || b.sectionId === sectionFilter;
    return matchesDate && matchesSec;
  });

  const checkedInToday = dateBookings.filter((b) => b.status === 'Checked-in').length;
  const awaitingToday = dateBookings.filter(
    (b) => b.status === 'Booked' || b.status === 'Manual Pending'
  ).length;

  return (
    <InChargeLayout
      title="Daily Lab Schedule"
      subtitle="Slot-by-slot student roster and live arrival status across all bays"
      actions={
        <div className="flex items-center gap-2">
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono font-semibold text-[#0B162C]"
            />
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Summary & Section Filter */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSectionFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                sectionFilter === 'all'
                  ? 'bg-[#0B162C] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Sections
            </button>
            {sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setSectionFilter(sec.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  sectionFilter === sec.id
                    ? 'bg-[#0B162C] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {sec.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-500">
              Total:{' '}
              <strong className="font-mono text-[#0B162C] tabular-nums">
                {dateBookings.length}
              </strong>
            </span>
            <span className="text-slate-500">
              Checked-in:{' '}
              <strong className="font-mono text-emerald-700 tabular-nums">
                {checkedInToday}
              </strong>
            </span>
            <span className="text-slate-500">
              Awaiting:{' '}
              <strong className="font-mono text-blue-600 tabular-nums">
                {awaitingToday}
              </strong>
            </span>
          </div>
        </div>

        {/* Grouped by Time Slot */}
        <div className="space-y-4">
          {timeSlots.map((slot) => {
            const slotBookings = dateBookings.filter((b) => b.slotId === slot.id);
            return (
              <section
                key={slot.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#0B162C]" />
                    <h2 className="text-sm font-bold font-mono text-[#0B162C] tabular-nums">
                      {slot.label}
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {slotBookings.length} scheduled
                  </span>
                </div>

                {slotBookings.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-slate-500">
                    No reservations in this time slot for the selected filters.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {slotBookings.map((bk) => (
                      <div
                        key={bk.id}
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="px-2.5 py-1.5 rounded-lg bg-slate-100 font-mono text-xs font-bold text-[#0B162C] shrink-0">
                            {bk.seatNumber}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0B162C] truncate">
                              {bk.studentName}{' '}
                              <span className="font-mono text-xs font-normal text-slate-500">
                                · {bk.studentRoll}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {bk.sectionName} · Ref{' '}
                              <span className="font-mono">{bk.refCode}</span> · {bk.reason}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <StatusBadge status={bk.status} />
                          {(bk.status === 'Booked' || bk.status === 'Manual Pending') && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  updateBookingStatus(
                                    bk.id,
                                    'Checked-in',
                                    'Verification Desk'
                                  )
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B162C] hover:bg-[#162442] text-white text-xs font-semibold"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Check In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'No-show')}
                                title="Mark No-show"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                <span>No-show</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </InChargeLayout>
  );
};
