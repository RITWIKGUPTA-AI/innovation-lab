import React, { useState } from 'react';
import { Search, Download, Check, XCircle, Eye, X } from 'lucide-react';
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
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B162C] whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      }
    >
      <div className="space-y-4">
        {/* Filters Toolbar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by booking ref (IL-2026-4819), roll number, or student..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
              />
            </div>

            <div className="md:col-span-5">
              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-[#0B162C]"
              >
                <option value="all">All Lab Sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[#0B162C] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Ref ID</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Section / Seat</th>
                  <th className="py-3 px-4">Date & Slot</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No bookings match your current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((bk) => (
                    <tr key={bk.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-[#0B162C]">
                        {bk.refCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0B162C]">{bk.studentName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {bk.studentRoll}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0B162C]">{bk.sectionName}</p>
                        <p className="font-mono text-[11px] text-slate-500">
                          Seat {bk.seatNumber}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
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
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold inline-flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Check In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => updateBookingStatus(bk.id, 'No-show')}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                              >
                                No-show
                              </button>
                              <button
                                type="button"
                                onClick={() => cancelBooking(bk.id)}
                                title="Cancel Booking"
                                className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(bk)}
                            title="Inspect Details"
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-[#0B162C]">
                  Booking {selectedBooking.refCode}
                </h3>
                <p className="text-xs text-slate-500">Created {selectedBooking.createdAt}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">Student</dt>
                <dd className="font-semibold text-[#0B162C]">
                  {selectedBooking.studentName} ({selectedBooking.studentRoll})
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">Section & Seat</dt>
                <dd className="font-semibold text-[#0B162C]">
                  {selectedBooking.sectionName} · {selectedBooking.seatNumber}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">Schedule</dt>
                <dd className="font-mono text-[#0B162C]">
                  {selectedBooking.displayDate} · {selectedBooking.slotLabel}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">Purpose</dt>
                <dd className="font-medium text-[#0B162C]">{selectedBooking.reason}</dd>
              </div>
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">Check-in Method</dt>
                <dd className="font-medium text-[#0B162C]">
                  {selectedBooking.checkInMethod || 'Not checked in'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between items-center">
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
