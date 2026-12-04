import React, { useState } from 'react';
import {
  Search,
  Download,
  LogOut,
  Eye,
  X,
  RotateCcw,
  RefreshCw,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { Booking } from '../../types/lab';
import { formatIstDateTime12h } from '../../utils/dates';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const BookingManagementPage: React.FC = () => {
  const {
    bookings,
    checkOutByLogId,
    refreshAllData,
    dataLoading,
    dataError,
    saving,
    savingId,
    showToast,
  } = useLab();

  const [query, setQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Checked-in' | 'Checked-out'>(
    'All'
  );
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  const hasActiveFilters =
    query.trim() !== '' || dateFilter !== '' || statusFilter !== 'All';

  const resetFilters = () => {
    setQuery('');
    setDateFilter('');
    setStatusFilter('All');
  };

  const filtered = bookings.filter((b) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      b.refCode.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q) ||
      b.studentName.toLowerCase().includes(q) ||
      b.studentEmail.toLowerCase().includes(q) ||
      b.studentPhone.toLowerCase().includes(q) ||
      b.purpose.toLowerCase().includes(q);
    const matchesDate = !dateFilter || b.date === dateFilter;
    const matchesStatus = statusFilter === 'All' || b.status === statusFilter;
    return matchesQuery && matchesDate && matchesStatus;
  });

  const openCount = bookings.filter((b) => b.status === 'Checked-in').length;
  const completedCount = bookings.filter((b) => b.status === 'Checked-out').length;

  const exportCsv = () => {
    const header = [
      'id',
      'log_date',
      'name',
      'email',
      'phone',
      'check_in_ist',
      'check_out_ist',
      'purpose',
      'status',
    ];
    const rows = filtered.map((b) =>
      [
        escapeCsvCell(b.id),
        escapeCsvCell(b.date),
        escapeCsvCell(b.studentName),
        escapeCsvCell(b.studentEmail),
        escapeCsvCell(b.studentPhone),
        escapeCsvCell(`${b.checkInIst} IST`),
        escapeCsvCell(b.checkOutIst ? `${b.checkOutIst} IST` : ''),
        escapeCsvCell(b.purpose),
        escapeCsvCell(b.status),
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'attendance-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exported', 'success', `${filtered.length} attendance rows exported.`);
  };

  return (
    <AdminLayout
      title="Attendance Logs"
      subtitle="Full history from Supabase attendance_logs displayed in Asia/Kolkata (IST, 12-hour format)"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshAllData()}
            disabled={dataLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-[#091426] whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filtered.length})</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {dataError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{dataError}</span>
          </div>
        )}

        {/* Summary Metrics Bar */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Total Logs</p>
            <p className="text-xl font-bold font-mono text-[#091426] mt-1 tabular-nums">
              {bookings.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Open (Checked-in)</p>
            <p className="text-xl font-bold font-mono text-emerald-700 mt-1 tabular-nums">
              {openCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Checked-out</p>
            <p className="text-xl font-bold font-mono text-slate-700 mt-1 tabular-nums">
              {completedCount}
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
                placeholder="Search by student name, email, phone, purpose, or ref..."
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
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by log_date"
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-mono text-[#091426] focus:outline-none focus:border-[#091426]"
              />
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
            {(['All', 'Checked-in', 'Checked-out'] as const).map((st) => {
              const count =
                st === 'All'
                  ? bookings.length
                  : st === 'Checked-in'
                  ? openCount
                  : completedCount;
              return (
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
                  {st} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Check-in (IST)</th>
                  <th className="py-3 px-4">Check-out (IST)</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <p className="text-sm font-semibold text-[#091426]">
                        No attendance logs match your filters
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
                  filtered.map((bk) => {
                    const rowBusy = saving && savingId === bk.id;
                    return (
                      <tr key={bk.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {bk.displayDate}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#091426]">{bk.studentName}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {bk.studentPhone}
                          </p>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          {bk.checkInIst}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {bk.checkOutIst || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                          {bk.purpose}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge status={bk.status} />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {bk.status === 'Checked-in' && (
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => void checkOutByLogId(bk.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 text-red-700 font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                              >
                                {rowBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <LogOut className="w-3.5 h-3.5" />
                                )}
                                <span>{rowBusy ? 'Saving…' : 'Check Out'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedBooking(bk)}
                              title="Inspect row details"
                              aria-label={`Inspect log ${bk.refCode}`}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Inspect Log Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-[#091426] font-mono">
                  {selectedBooking.refCode}
                </h3>
                <p className="text-[11px] font-mono text-slate-400 break-all">
                  {selectedBooking.id}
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
                  {selectedBooking.studentName}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-mono text-[#091426] text-right truncate">
                  {selectedBooking.studentEmail}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-mono text-[#091426] text-right">
                  {selectedBooking.studentPhone}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">log_date</dt>
                <dd className="font-mono text-[#091426]">{selectedBooking.date}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Check-in (IST)</dt>
                <dd className="font-mono font-semibold text-emerald-700 text-right">
                  {formatIstDateTime12h(selectedBooking.checkInIso)}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Check-out (IST)</dt>
                <dd className="font-mono text-[#091426] text-right">
                  {selectedBooking.checkOutIso
                    ? formatIstDateTime12h(selectedBooking.checkOutIso)
                    : 'NULL (Open Visit)'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">Duration</dt>
                <dd className="font-mono text-[#091426]">
                  {selectedBooking.durationLabel}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500 shrink-0">Purpose</dt>
                <dd className="font-medium text-[#091426] text-right break-words">
                  {selectedBooking.purpose}
                </dd>
              </div>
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
