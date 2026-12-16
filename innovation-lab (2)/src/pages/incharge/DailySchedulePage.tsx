import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Search,
  X,
  RefreshCw,
  Download,
  AlertCircle,
  LogOut,
  Loader2,
  ClipboardList,
  FileSpreadsheet,
} from 'lucide-react';
import { InChargeLayout } from '../../components/layouts/InChargeLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import {
  formatDisplayDate,
  formatIstTime12h,
  getRelativeIsoDate,
  formatShortDate,
} from '../../utils/dates';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const DailySchedulePage: React.FC = () => {
  const {
    dailySheet,
    dailySheetDate,
    setDailySheetDate,
    loadDailySheet,
    dailySheetLoading,
    dailySheetError,
    openVisits,
    checkOutByLogId,
    saving,
    savingId,
    showToast,
  } = useLab();

  const [query, setQuery] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const quickDates = useMemo(
    () => [
      { value: getRelativeIsoDate(-2), label: formatShortDate(getRelativeIsoDate(-2)) },
      { value: getRelativeIsoDate(-1), label: 'Yesterday' },
      { value: getRelativeIsoDate(0), label: 'Today' },
    ],
    []
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return dailySheet;
    return dailySheet.filter((row) => {
      const name = (row.Name || '').toLowerCase();
      const purpose = (row.Purpose || '').toLowerCase();
      const dateStr = (row.Date || '').toLowerCase();
      return name.includes(q) || purpose.includes(q) || dateStr.includes(q);
    });
  }, [dailySheet, query]);

  const openOnSheet = filteredRows.filter((r) => !r['Check-out']).length;
  const completedOnSheet = filteredRows.filter((r) => Boolean(r['Check-out'])).length;

  const handleCheckOut = async (logId: string) => {
    setActionError(null);
    const res = await checkOutByLogId(logId);
    if (!res.ok) {
      setActionError(res.error || 'Could not save check-out.');
    }
  };

  const handleExportCsv = () => {
    // Preserve exact daily_sheet view column names for Google Sheets linking
    const headers = ['Date', 'Name', 'Check-in', 'Check-out', 'Purpose'];
    const rows = filteredRows.map((r) =>
      [
        escapeCsvCell(r.Date || dailySheetDate),
        escapeCsvCell(r.Name || ''),
        escapeCsvCell(r['Check-in'] ? formatIstTime12h(r['Check-in']) : ''),
        escapeCsvCell(r['Check-out'] ? formatIstTime12h(r['Check-out']) : ''),
        escapeCsvCell(r.Purpose || ''),
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-sheet-${dailySheetDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Daily sheet exported', 'success', `daily-sheet-${dailySheetDate}.csv`);
  };

  return (
    <InChargeLayout
      title="Daily Attendance Sheet"
      subtitle="Reading live daily attendance filtered by Date · Times shown in Asia/Kolkata (IST, 12-hour)"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            {quickDates.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setDailySheetDate(d.value)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  dailySheetDate === d.value
                    ? 'bg-[#091426] text-white'
                    : 'text-slate-600 hover:text-[#091426] hover:bg-slate-50'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={dailySheetDate}
              onChange={(e) => {
                if (e.target.value) setDailySheetDate(e.target.value);
              }}
              aria-label="Filter daily sheet by date"
              className="pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono font-semibold text-[#091426] focus:outline-none focus:border-teal-600"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadDailySheet(dailySheetDate)}
            disabled={dailySheetLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-[#091426]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dailySheetLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link
            to="/admin/sheets"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426] whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-teal-600" />
            <span>Google Sheets</span>
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV ({filteredRows.length})</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {(dailySheetError || actionError) && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Database Error</p>
                <p className="mt-0.5">{actionError || dailySheetError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadDailySheet(dailySheetDate)}
              className="px-3 py-1.5 rounded-lg bg-white border border-red-200 hover:bg-red-100 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {/* Summary Metrics Strip */}
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Selected Date
            </p>
            <p className="mt-1 text-lg font-bold font-mono text-[#091426] tabular-nums">
              {formatDisplayDate(dailySheetDate)}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Rows on Sheet
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-[#091426] tabular-nums">
              {filteredRows.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Still Checked-in
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-emerald-700 tabular-nums">
              {openOnSheet}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Checked-out
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-slate-700 tabular-nums">
              {completedOnSheet}
            </p>
          </div>
        </div>

        {/* Search Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ClipboardList className="w-4 h-4 text-teal-600" />
            <span>
              Exact daily sheet columns preserved for Google Sheets export
            </span>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by Name or Purpose..."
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
        </div>

        {/* Daily Sheet Table — Exact Columns: Date, Name, Check-in, Check-out, Purpose */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Check-in (IST)</th>
                  <th className="py-3 px-4">Check-out (IST)</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {dailySheetLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                        <span>Loading daily sheet for {dailySheetDate}…</span>
                      </span>
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <p className="text-sm font-semibold text-[#091426]">
                        No attendance entries for {formatDisplayDate(dailySheetDate)}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Try another date or check in a student from the Check-In / Out Desk.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => {
                    const isOpen = !row['Check-out'];
                    return (
                      <tr
                        key={`${row.Date}-${row.Name}-${row['Check-in']}-${idx}`}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {row.Date || dailySheetDate}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#091426] whitespace-nowrap">
                          {row.Name || '—'}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          {row['Check-in'] ? formatIstTime12h(row['Check-in']) : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {row['Check-out'] ? formatIstTime12h(row['Check-out']) : '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-700 max-w-md break-words">
                          {row.Purpose || '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusBadge status={isOpen ? 'Checked-in' : 'Checked-out'} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quick Check-Out Panel for Open Visits */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#091426]">
                Currently Open Visits — Quick Check-Out ({openVisits.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Records check-out on the same visit and reloads the daily sheet
              </p>
            </div>
          </div>
          {openVisits.length === 0 ? (
            <div className="px-5 py-6 text-xs text-slate-500">
              All visits are checked out.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {openVisits.map((visit) => {
                const rowBusy = saving && savingId === visit.id;
                return (
                  <div
                    key={visit.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/60"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#091426] truncate">
                        {visit.studentName}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">
                          · {visit.studentPhone}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        <span className="font-mono text-emerald-700 font-semibold">
                          {visit.displayDate} · In {visit.checkInIst} IST
                        </span>{' '}
                        ({visit.durationLabel}) · {visit.purpose}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={rowBusy}
                      onClick={() => void handleCheckOut(visit.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      {rowBusy ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving…</span>
                        </>
                      ) : (
                        <>
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Check Out</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </InChargeLayout>
  );
};
