import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Download,
  TrendingUp,
  Crosshair,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import {
  ANALYTICS_HOURLY_DEMAND,
  ANALYTICS_PURPOSES,
  ANALYTICS_WEEKLY_UTILIZATION,
} from '../../data/mockData';
import { useLab } from '../../context/LabContext';

export const ReportsAnalyticsPage: React.FC = () => {
  const { bookings } = useLab();
  const prefersReducedMotion = useReducedMotion();
  const [range, setRange] = useState<'7d' | '30d' | 'semester'>('7d');
  const [sectionView, setSectionView] = useState<'all' | 'robotics' | 'drone' | 'ai'>(
    'all'
  );
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const multiplier = range === '7d' ? 1 : range === '30d' ? 4 : 12;
  const totalBookingsMetric = 282 * multiplier;
  const gpsRate = '84.6%';
  const manualRate = '11.2%';
  const noShowRate = '4.2%';

  const activeDayData = ANALYTICS_WEEKLY_UTILIZATION.find((d) => d.day === hoveredDay);

  const exportAnalyticsCsv = () => {
    const header = ['Day', 'Robotics %', 'Drone %', 'AI %', 'Total Bookings'];
    const rows = ANALYTICS_WEEKLY_UTILIZATION.map((d) =>
      [d.day, d.robotics, d.drone, d.ai, d.totalBookings * multiplier].join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `innolab-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout
      title="Reports & Analytics"
      subtitle="Seat utilization, peak slot demand, check-in method distribution, and attendance trends"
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
            {(
              [
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'semester', label: 'Fall Semester' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  range === opt.id
                    ? 'bg-[#091426] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#091426]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={sectionView}
            onChange={(e) =>
              setSectionView(e.target.value as 'all' | 'robotics' | 'drone' | 'ai')
            }
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#091426]"
          >
            <option value="all">All Lab Sections</option>
            <option value="robotics">Robotics Bay</option>
            <option value="drone">Drone Flight Cage</option>
            <option value="ai">AI Compute Lab</option>
          </select>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Total Seat Sessions</span>
              <TrendingUp className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {totalBookingsMetric}
            </p>
            <p className="text-xs text-emerald-700 font-medium mt-1">
              +14% vs prior period
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">GPS Check-In Share</span>
              <Crosshair className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {gpsRate}
            </p>
            <p className="text-xs text-slate-500 mt-1">Within ≤ 50m radius</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">Manual Desk Overrides</span>
              <UserCheck className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {manualRate}
            </p>
            <p className="text-xs text-slate-500 mt-1">Approved by In-Charge</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold">No-Show Rate</span>
              <AlertCircle className="w-4 h-4 text-red-600" />
            </div>
            <p className="text-2xl font-bold font-mono text-[#091426] mt-2 tabular-nums">
              {noShowRate}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {bookings.filter((b) => b.status === 'No-show').length} recorded recently
            </p>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Weekly Utilization Chart */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[#091426]">
                  Weekly Bay Occupancy (%)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hover any day column to inspect exact bay utilization
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#E1524B]" /> Robotics
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-600" /> Drone
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#091426]" /> AI Lab
                </span>
              </div>
            </div>

            {/* Interactive Day Readout Strip */}
            <div className="mb-4 py-2 px-3 rounded-lg bg-slate-50 text-xs flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums min-h-[34px]">
              {activeDayData ? (
                <>
                  <span className="font-sans font-semibold text-[#091426]">
                    {activeDayData.day} · {activeDayData.totalBookings * multiplier}{' '}
                    sessions
                  </span>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="text-[#C83D36] font-semibold">
                      Robo {activeDayData.robotics}%
                    </span>
                    <span className="text-teal-700 font-semibold">
                      Drone {activeDayData.drone}%
                    </span>
                    <span className="text-[#091426] font-semibold">
                      AI {activeDayData.ai}%
                    </span>
                  </div>
                </>
              ) : (
                <span className="font-sans text-slate-500">
                  Peak occupancy across Robotics, Drone, and AI Compute bays
                </span>
              )}
            </div>

            <div className="grid grid-cols-6 gap-3 h-56 items-end pt-4 border-b border-slate-100 pb-3">
              {ANALYTICS_WEEKLY_UTILIZATION.map((d) => {
                const isHovered = hoveredDay === d.day;
                return (
                  <div
                    key={d.day}
                    onMouseEnter={() => setHoveredDay(d.day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className={`flex flex-col items-center h-full justify-end rounded-lg px-1 py-1 transition-colors ${
                      isHovered ? 'bg-slate-50' : ''
                    }`}
                  >
                    <div className="w-full flex items-end justify-center gap-1.5 h-44">
                      {(sectionView === 'all' || sectionView === 'robotics') && (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                          className="w-3 sm:w-4 bg-[#E1524B] rounded-t-xs origin-bottom"
                          style={{ height: `${d.robotics}%` }}
                          title={`Robotics: ${d.robotics}%`}
                        />
                      )}
                      {(sectionView === 'all' || sectionView === 'drone') && (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            duration: 0.4,
                            delay: 0.04,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="w-3 sm:w-4 bg-teal-600 rounded-t-xs origin-bottom"
                          style={{ height: `${d.drone}%` }}
                          title={`Drone: ${d.drone}%`}
                        />
                      )}
                      {(sectionView === 'all' || sectionView === 'ai') && (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            duration: 0.4,
                            delay: 0.08,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="w-3 sm:w-4 bg-[#091426] rounded-t-xs origin-bottom"
                          style={{ height: `${d.ai}%` }}
                          title={`AI: ${d.ai}%`}
                        />
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold mt-2 ${
                        isHovered ? 'text-[#091426]' : 'text-slate-600'
                      }`}
                    >
                      {d.day}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hourly Slot Demand */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#091426]">
              Peak Time Slot Demand
            </h2>
            <p className="text-xs text-slate-500 mb-5 mt-0.5">
              Average seat demand across daily 2-hour windows
            </p>
            <div className="space-y-4">
              {ANALYTICS_HOURLY_DEMAND.map((row) => {
                const pct = Math.round((row.bookings / row.capacity) * 100);
                return (
                  <div key={row.slot}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-mono font-semibold text-[#091426] tabular-nums">
                        {row.slot}
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        {row.bookings}/{row.capacity} seats ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 90 ? 'bg-[#E1524B]' : 'bg-[#091426]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100">
              <h3 className="text-xs font-bold text-[#091426] mb-3">
                Purpose of Visit Breakdown
              </h3>
              <div className="space-y-2.5">
                {ANALYTICS_PURPOSES.map((p) => (
                  <div key={p.label} className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 truncate pr-2">{p.label}</span>
                    <span className="font-mono font-semibold text-[#091426] tabular-nums shrink-0">
                      {p.percent}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
