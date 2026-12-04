import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Download,
  TrendingUp,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { useLab } from '../../context/LabContext';
import {
  formatShortDate,
  formatWeekdayShort,
  getIstHour24,
  getRelativeIsoDate,
  parseUtcTimestamp,
} from '../../utils/dates';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const HOUR_BUCKETS = [
  { label: '06:00 AM – 09:00 AM', min: 6, max: 9 },
  { label: '09:00 AM – 12:00 PM', min: 9, max: 12 },
  { label: '12:00 PM – 03:00 PM', min: 12, max: 15 },
  { label: '03:00 PM – 06:00 PM', min: 15, max: 18 },
  { label: '06:00 PM – 09:00 PM', min: 18, max: 21 },
  { label: 'Other Hours (IST)', min: -1, max: -1 },
];

export const ReportsAnalyticsPage: React.FC = () => {
  const { bookings, students, showToast } = useLab();
  const prefersReducedMotion = useReducedMotion();
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const cutoffIso = useMemo(() => getRelativeIsoDate(-(rangeDays - 1)), [rangeDays]);

  const scopedLogs = useMemo(
    () => bookings.filter((b) => b.date >= cutoffIso),
    [bookings, cutoffIso]
  );

  const openCount = scopedLogs.filter((b) => b.status === 'Checked-in').length;
  const completedLogs = scopedLogs.filter((b) => b.status === 'Checked-out');

  const avgDurationLabel = useMemo(() => {
    const minsList: number[] = [];
    for (const log of completedLogs) {
      const start = parseUtcTimestamp(log.checkInIso);
      const end = parseUtcTimestamp(log.checkOutIso);
      if (start && end && end.getTime() >= start.getTime()) {
        minsList.push(Math.round((end.getTime() - start.getTime()) / 60000));
      }
    }
    if (minsList.length === 0) return '—';
    const avg = Math.round(minsList.reduce((a, b) => a + b, 0) / minsList.length);
    if (avg < 60) return `${avg}m`;
    const h = Math.floor(avg / 60);
    const m = avg % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }, [completedLogs]);

  const uniqueStudentsVisited = useMemo(
    () => new Set(scopedLogs.map((b) => b.studentId)).size,
    [scopedLogs]
  );

  // Daily visit trend (always show last 7 days in bar chart, or last 10 for wider window)
  const chartDaysCount = rangeDays === 7 ? 7 : 10;
  const dailySeries = useMemo(() => {
    const counts = new Map<string, { open: number; completed: number }>();
    for (const b of bookings) {
      const entry = counts.get(b.date) || { open: 0, completed: 0 };
      if (b.status === 'Checked-in') entry.open += 1;
      else entry.completed += 1;
      counts.set(b.date, entry);
    }

    const list: Array<{
      iso: string;
      shortDate: string;
      weekday: string;
      open: number;
      completed: number;
      total: number;
    }> = [];

    for (let i = -(chartDaysCount - 1); i <= 0; i += 1) {
      const iso = getRelativeIsoDate(i);
      const c = counts.get(iso) || { open: 0, completed: 0 };
      list.push({
        iso,
        shortDate: formatShortDate(iso),
        weekday: formatWeekdayShort(iso),
        open: c.open,
        completed: c.completed,
        total: c.open + c.completed,
      });
    }
    return list;
  }, [bookings, chartDaysCount]);

  const maxDailyTotal = Math.max(1, ...dailySeries.map((d) => d.total));
  const activeDay = dailySeries.find((d) => d.iso === hoveredDate);

  // IST Hour-of-Day arrival distribution
  const hourlyDistribution = useMemo(() => {
    const counts = HOUR_BUCKETS.map((b) => ({ label: b.label, count: 0 }));
    for (const log of scopedLogs) {
      const hr = getIstHour24(log.checkInIso);
      if (hr === null) {
        counts[counts.length - 1].count += 1;
        continue;
      }
      const idx = HOUR_BUCKETS.findIndex((b) => b.min >= 0 && hr >= b.min && hr < b.max);
      if (idx >= 0) counts[idx].count += 1;
      else counts[counts.length - 1].count += 1;
    }
    return counts;
  }, [scopedLogs]);

  // Top declared purposes
  const topPurposes = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of scopedLogs) {
      const key = (log.purpose || '').trim();
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, count]) => ({
        label,
        count,
        percent: scopedLogs.length > 0 ? Math.round((count / scopedLogs.length) * 100) : 0,
      }));
  }, [scopedLogs]);

  const exportAnalyticsCsv = () => {
    const header = ['Date', 'Weekday', 'Open Visits', 'Completed Visits', 'Total Visits'];
    const rows = dailySeries.map((d) =>
      [
        escapeCsvCell(d.iso),
        escapeCsvCell(d.weekday),
        d.open,
        d.completed,
        d.total,
      ].join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `innolab-report-last-${rangeDays}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Report exported', 'success', `innolab-report-last-${rangeDays}d.csv`);
  };

  return (
    <AdminLayout
      title="Reports & Analytics"
      subtitle="Computed directly from live Supabase attendance_logs and students records (IST timezone)"
      actions={
        <button
          type="button"
          onClick={exportAnalyticsCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Report CSV</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Controls */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  rangeDays === days
                    ? 'bg-[#091426] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#091426]'
                }`}
              >
                Last {days} Days
              </button>
            ))}
          </div>
          <span className="text-xs font-mono text-slate-500">
            Since {cutoffIso} (IST)
          </span>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Total Visits ({rangeDays}d)</span>
              <TrendingUp className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {scopedLogs.length}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {bookings.length} all-time in database
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Completed / Open</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {completedLogs.length} / {openCount}
            </p>
            <p className="text-xs text-slate-500 mt-1">Checked-out vs active</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Avg. Visit Duration</span>
              <Clock className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {avgDurationLabel}
            </p>
            <p className="text-xs text-slate-500 mt-1">Across checked-out rows</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Unique Students</span>
              <Users className="w-4 h-4 text-slate-500" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {uniqueStudentsVisited}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              of {students.length} registered
            </p>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Daily Check-Ins Bar Chart */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[#091426]">
                  Daily Attendance Trend (Last {chartDaysCount} Days)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hover any column to inspect open vs checked-out counts
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-600" /> Open
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#091426]" /> Checked-out
                </span>
              </div>
            </div>

            <div className="mb-4 py-2 px-3 rounded-lg bg-slate-50 text-xs flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums min-h-[34px]">
              {activeDay ? (
                <>
                  <span className="font-sans font-semibold text-[#091426]">
                    {activeDay.weekday}, {activeDay.shortDate} · {activeDay.total} visits
                  </span>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="text-teal-700 font-semibold">
                      Open: {activeDay.open}
                    </span>
                    <span className="text-[#091426] font-semibold">
                      Checked-out: {activeDay.completed}
                    </span>
                  </div>
                </>
              ) : (
                <span className="font-sans text-slate-500">
                  Real counts from Supabase <code className="font-mono">attendance_logs</code>
                </span>
              )}
            </div>

            <div
              className="grid gap-2 h-56 items-end pt-4 border-b border-slate-100 pb-3"
              style={{
                gridTemplateColumns: `repeat(${dailySeries.length}, minmax(0, 1fr))`,
              }}
            >
              {dailySeries.map((d) => {
                const isHovered = hoveredDate === d.iso;
                const openPct = d.total > 0 ? Math.round((d.open / maxDailyTotal) * 100) : 0;
                const donePct =
                  d.total > 0 ? Math.round((d.completed / maxDailyTotal) * 100) : 0;
                return (
                  <div
                    key={d.iso}
                    onMouseEnter={() => setHoveredDate(d.iso)}
                    onMouseLeave={() => setHoveredDate(null)}
                    className={`flex flex-col items-center h-full justify-end rounded-lg px-0.5 py-1 transition-colors ${
                      isHovered ? 'bg-slate-50' : ''
                    }`}
                  >
                    <div className="w-full flex flex-col items-center justify-end h-44 gap-0.5">
                      {d.total > 0 && (
                        <span className="text-[10px] font-mono text-slate-500 mb-1">
                          {d.total}
                        </span>
                      )}
                      {d.open > 0 && (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ duration: 0.35 }}
                          className="w-5 sm:w-7 bg-teal-600 rounded-t-xs origin-bottom"
                          style={{ height: `${Math.max(8, openPct)}%` }}
                        />
                      )}
                      {d.completed > 0 && (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ duration: 0.35 }}
                          className="w-5 sm:w-7 bg-[#091426] rounded-t-xs origin-bottom"
                          style={{ height: `${Math.max(8, donePct)}%` }}
                        />
                      )}
                      {d.total === 0 && (
                        <div className="w-5 sm:w-7 h-1 bg-slate-200 rounded-full" />
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-slate-600 mt-2 truncate">
                      {d.weekday}
                    </span>
                    <span className="text-[9px] font-mono text-slate-400 truncate">
                      {d.shortDate}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* IST Arrival Time Buckets & Top Purposes */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#091426]">
              Check-In Hours (IST, 12-Hour)
            </h2>
            <p className="text-xs text-slate-500 mb-5 mt-0.5">
              Distribution across Asia/Kolkata arrival windows
            </p>
            <div className="space-y-3.5">
              {hourlyDistribution.map((row) => {
                const pct =
                  scopedLogs.length > 0
                    ? Math.round((row.count / scopedLogs.length) * 100)
                    : 0;
                return (
                  <div key={row.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono font-semibold text-[#091426] tabular-nums">
                        {row.label}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#091426] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100">
              <h3 className="text-xs font-bold text-[#091426] mb-3">
                Top Recorded Purposes
              </h3>
              {topPurposes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No visits recorded in this date window yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {topPurposes.map((p) => (
                    <div
                      key={p.label}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-slate-600 truncate">{p.label}</span>
                      <span className="font-mono font-semibold text-[#091426] tabular-nums shrink-0">
                        {p.count} ({p.percent}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
