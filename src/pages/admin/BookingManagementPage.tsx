import React, { useState } from 'react';
import {
  Search,
  Download,
  Check,
  XCircle,
  Eye,
  X,
  RotateCcw,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { Booking, BookingStatus } from '../../types/lab';

const STATUS_FILTERS: Array<'All' | BookingStatus> = [
  'All',
  'Booked',
  'Checked-in',
  'Manual Pending',
  'Cancelled',
  'No-show',
];

export const BookingManagementPage: React.FC = () => {
  const { bookings, sections, updateBookingStatus, cancelBooking } = useLab();

  const [query, setQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  const hasActiveFilters =
    query.trim() !== '' || sectionFilter !== 'all' || statusFilter !== 'All';

  const resetFilters = () => {
    setQuery('');
    setSectionFilter('all');
    setStatusFilter('All');
  };

  const filtered = bookings.filter((b) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      b.refCode.toLowerCase().includes(q) ||
      b.studentRoll.toLowerCase().includes(q) ||
      b.studentName.toLowerCase().includes(q) ||
      b.seatNumber.toLowerCase().includes(q);
    const matchesSection = sectionFilter === 'all' || b.sectionId === sectionFilter;
    const matchesStatus = statusFilter === 'All' || b.status === statusFilter;
    return matchesQuery && matchesSection && matchesStatus;
  });

  const countByStatus = (st: 'All' | BookingStatus) =>
    st === 'All' ? bookings.length : bookings.filter((b) => b.status === st).length;

  const exportCsv = () => {
    const header = [
      'RefCode',
      'StudentName',
      'RollNumber',
      'Section',
      'Seat',
      'Date',
      'Slot',
      'Reason',
      'Status',
      'CheckInMethod',
    ];
    const rows = filtered.map((b) =>
      [
        b.refCode,
        b.studentName,
        b.studentRoll,
        b.sectionName,
        b.seatNumber,
        b.displayDate,
        b.slotLabel,
        `"${b.reason}"`,
        b.status,
        b.checkInMethod || 'None',
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'innolab-bookings.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout
      title="Booking Management"
      subtitle="Search, filter, inspect, and override student seat reservations"
      actions={
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426] whitespace-nowrap transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV ({filtered.length})</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Compact Summary Metrics Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Total Reservations</p>
            <p className="text-xl font-bold font-mono text-[#091426] mt-1 tabular-nums">
              {bookings.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Awaiting Arrival</p>
            <p className="text-xl font-bold font-mono text-blue-700 mt-1 tabular-nums">
              {countByStatus('Booked')}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Checked-In</p>
            <p className="text-xl font-bold font-mono text-emerald-700 mt-1 tabular-nums">
              {countByStatus('Checked-in')}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Manual Pending</p>
            <p className="text-xl font-bold font-mono text-amber-700 mt-1 tabular-nums">
              {countByStatus('Manual Pending')}
            </p>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by booking ref (IL-2026-4819), roll number, seat, or student..."
                className="w-full pl-10 pr-8 py-2.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#091426]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-5 flex items-center gap-2">
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
              >
                <option value="all">All Lab Sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 hover:text-[#091426] whitespace-nowrap shrink-0 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                  statusFilter === st
                    ? 'bg-[#091426] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#091426]'
                }`}
              >
                {st} ({countByStatus(st)})
              </button>
            ))}
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Ref ID</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Section / Seat</th>
                  <th className="py-3 px-4">Date &amp; Slot</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <p className="text-sm font-semibold text-[#091426]">
                        No bookings match your filters
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Try clearing your search or switching the status tab.
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-3 px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426]"
                        >
                          Clear Filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filtered.map((bk) => (
                    <tr key={bk.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-[#091426] whitespace-nowrap">
                        {bk.refCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#091426]">{bk.studentName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {bk.studentRoll}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#091426]">{bk.sectionName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          Seat {bk.seatNumber}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        <p>{bk.displayDate}</p>
                        <p className="text-[11px] text-slate-500">{bk.slotLabel}</p>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={bk.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {bk.status === 'Booked' || bk.status === 'Manual Pending' ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  updateBookingStatus(bk.id, 'Checked-in', 'Manual')
                                }
                                title="Mark Checked-in"
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Check In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'No-show')}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold whitespace-nowrap transition-colors"
                              >
                                No-show
                              </button>
                              <button
                                type="button"
                                onClick={() => cancelBooking(bk.id)}
                                title="Cancel Booking"
                                aria-label={`Cancel booking ${bk.refCode}`}
                                className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(bk)}
                            title="Inspect Details"
                            aria-label={`Inspect booking ${bk.refCode}`}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Inspect Booking Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-[#091426] font-mono">
                  Booking {selectedBooking.refCode}
                </h3>
                <p className="text-xs text-slate-500">
                  Created {selectedBooking.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close details modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Student</dt>
                <dd className="font-semibold text-[#091426] text-right">
                  {selectedBooking.studentName} ({selectedBooking.studentRoll})
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Section &amp; Seat</dt>
                <dd className="font-semibold text-[#091426] text-right">
                  {selectedBooking.sectionName} · {selectedBooking.seatNumber}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Schedule</dt>
                <dd className="font-mono text-[#091426] tabular-nums text-right">
                  {selectedBooking.displayDate} · {selectedBooking.slotLabel}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 shrink-0">Purpose</dt>
                <dd className="font-medium text-[#091426] text-right break-words">
                  {selectedBooking.reason}
                </dd>
              </div>
              {selectedBooking.requestedEquipment &&
                selectedBooking.requestedEquipment.length > 0 && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 shrink-0">Equipment</dt>
                    <dd className="font-medium text-teal-800 text-right">
                      {selectedBooking.requestedEquipment.join(' · ')}
                    </dd>
                  </div>
                )}
              {selectedBooking.teammates && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500 shrink-0">Teammates</dt>
                  <dd className="font-mono text-[#091426] text-right">
                    {selectedBooking.teammates.toUpperCase()}
                  </dd>
                </div>
              )}
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Check-in Method</dt>
                <dd className="font-medium text-[#091426] text-right">
                  {selectedBooking.checkInMethod || 'Not checked in'}
                </dd>
              </div>
              {selectedBooking.notes && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">Notes</dt>
                  <dd className="text-slate-700 text-right">{selectedBooking.notes}</dd>
                </div>
              )}
              <div className="py-2.5 flex justify-between items-center gap-4">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  <StatusBadge status={selectedBooking.status} />
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
