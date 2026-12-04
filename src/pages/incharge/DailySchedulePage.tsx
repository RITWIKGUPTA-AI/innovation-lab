import React, { useMemo, useState } from 'react';
import { Calendar, Clock, Check, UserX, Search, X, RotateCcw } from 'lucide-react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { getTodayIsoDate, getUpcomingDateOptions } from '../../utils/dates';

export const DailySchedulePage: React.FC = () => {
  const { bookings, sections, timeSlots, updateBookingStatus } = useLab();

  const quickDates = useMemo(() => getUpcomingDateOptions(3, 0), []);
  const [selectedDate, setSelectedDate] = useState(() => getTodayIsoDate());
  const [sectionFilter, setSectionFilter] = useState('all');
  const [query, setQuery] = useState('');

  const bookingsOnDate = useMemo(
    () => bookings.filter((b) => b.date === selectedDate),
    [bookings, selectedDate]
  );

  const dateBookings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookingsOnDate.filter((b) => {
      const matchesSec = sectionFilter === 'all' || b.sectionId === sectionFilter;
      if (!matchesSec) return false;
      if (!q) return true;
      return (
        b.studentName.toLowerCase().includes(q) ||
        b.studentRoll.toLowerCase().includes(q) ||
        b.refCode.toLowerCase().includes(q) ||
        b.seatNumber.toLowerCase().includes(q) ||
        b.sectionName.toLowerCase().includes(q)
      );
    });
  }, [bookingsOnDate, sectionFilter, query]);

  const checkedInToday = dateBookings.filter((b) => b.status === 'Checked-in').length;
  const awaitingToday = dateBookings.filter(
    (b) => b.status === 'Booked' || b.status === 'Manual Pending'
  ).length;
  const noShowToday = dateBookings.filter((b) => b.status === 'No-show').length;

  const hasActiveFilters = sectionFilter !== 'all' || query.trim().length > 0;

  return (
    <InChargeLayout
      title="Daily Lab Schedule"
      subtitle="Slot-by-slot student roster and live arrival status across all bays"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            {quickDates.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setSelectedDate(d.value)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedDate === d.value
                    ? 'bg-[#091426] text-white'
                    : 'text-slate-600 hover:text-[#091426] hover:bg-slate-50'
                }`}
              >
                {d.shortTag}
              </button>
            ))}
          </div>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Select schedule date"
              className="pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono font-semibold text-[#091426] focus:outline-none focus:border-teal-600"
            />
          </div>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Summary Metrics Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Scheduled
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {dateBookings.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Checked-in
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-teal-700 tabular-nums">
              {checkedInToday}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Awaiting Arrival
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {awaitingToday}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              No-show
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#E1524B] tabular-nums">
              {noShowToday}
            </p>
          </div>
        </div>

        {/* Section Filter & Live Search Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSectionFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                sectionFilter === 'all'
                  ? 'bg-[#091426] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#091426]'
              }`}
            >
              All Sections{' '}
              <span
                className={`ml-1 font-mono tabular-nums ${
                  sectionFilter === 'all' ? 'text-teal-300' : 'text-slate-400'
                }`}
              >
                {bookingsOnDate.length}
              </span>
            </button>
            {sections.map((sec) => {
              const count = bookingsOnDate.filter((b) => b.sectionId === sec.id).length;
              const active = sectionFilter === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSectionFilter(sec.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#091426] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#091426]'
                  }`}
                >
                  {sec.name}{' '}
                  <span
                    className={`ml-1 font-mono tabular-nums ${
                      active ? 'text-teal-300' : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search student, roll, seat, ref..."
                className="w-full pl-8 pr-8 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-[#091426] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-[#091426]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSectionFilter('all');
                  setQuery('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-[#091426] hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Grouped by Time Slot */}
        <div className="space-y-4">
          {timeSlots.map((slot) => {
            const slotBookings = dateBookings.filter((b) => b.slotId === slot.id);
            const slotCheckedIn = slotBookings.filter(
              (b) => b.status === 'Checked-in'
            ).length;
            const ratio =
              slotBookings.length > 0
                ? Math.round((slotCheckedIn / slotBookings.length) * 100)
                : 0;

            return (
              <section
                key={slot.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-teal-600 shrink-0" />
                    <h2 className="text-sm font-bold font-mono text-[#091426] tabular-nums">
                      {slot.label}
                    </h2>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
                    <span>
                      <strong className="font-mono text-[#091426]">
                        {slotBookings.length}
                      </strong>{' '}
                      scheduled
                    </span>
                    {slotBookings.length > 0 && (
                      <>
                        <span className="text-slate-300">·</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-teal-700 font-semibold">
                            {slotCheckedIn}/{slotBookings.length} arrived
                          </span>
                          <div className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full bg-teal-600 transition-all duration-300"
                              style={{ width: `${ratio}%` }}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>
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
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-12 py-1.5 rounded-lg bg-slate-100 text-center font-mono text-xs font-bold text-[#091426] shrink-0 tabular-nums">
                            {bk.seatNumber}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#091426] truncate">
                              {bk.studentName}{' '}
                              <span className="font-mono text-xs font-normal text-slate-500">
                                · {bk.studentRoll}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500 truncate mt-0.5">
                              {bk.sectionName} · Ref{' '}
                              <span className="font-mono text-slate-600">
                                {bk.refCode}
                              </span>{' '}
                              · {bk.reason}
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
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#091426] hover:bg-[#132544] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Check In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'No-show')}
                                title="Mark No-show"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-slate-600 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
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
