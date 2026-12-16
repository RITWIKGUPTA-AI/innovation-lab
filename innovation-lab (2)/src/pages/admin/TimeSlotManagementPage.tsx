import React, { useState } from 'react';
import { Clock, Plus, Minus, X } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { useLab } from '../../context/LabContext';

export const TimeSlotManagementPage: React.FC = () => {
  const { timeSlots, sections, toggleSlotEnabled, updateTimeSlot, addTimeSlot } =
    useLab();

  const [showAddModal, setShowAddModal] = useState(false);
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('21:00');
  const [label, setLabel] = useState('07:00 PM – 09:00 PM');
  const [defaultCap, setDefaultCap] = useState(16);

  const handleSeatCountChange = (
    slotId: string,
    sectionId: string,
    value: number,
    maxSeats: number
  ) => {
    const slot = timeSlots.find((s) => s.id === slotId);
    if (!slot) return;
    const clamped = Math.max(0, Math.min(maxSeats, Number.isNaN(value) ? 0 : value));
    updateTimeSlot(slotId, {
      seatsLeftBySection: {
        ...slot.seatsLeftBySection,
        [sectionId]: clamped,
      },
    });
  };

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const map: Record<string, number> = {};
    sections.forEach((sec) => {
      map[sec.id] = Math.min(sec.totalSeats, Number(defaultCap));
    });
    addTimeSlot({
      label,
      startTime,
      endTime,
      enabled: true,
      defaultCapacity: Number(defaultCap),
      seatsLeftBySection: map,
    });
    setShowAddModal(false);
  };

  return (
    <AdminLayout
      title="Time Slot Management"
      subtitle="Control daily booking windows, slot status, and per-section seat allocations"
      actions={
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Time Slot</span>
        </button>
      }
    >
      <div className="space-y-4">
        {timeSlots.map((slot) => (
          <div
            key={slot.id}
            className={`bg-white border border-slate-200 rounded-xl p-5 transition-opacity ${
              slot.enabled ? '' : 'opacity-65'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#091426] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold font-mono text-[#091426] tabular-nums">
                    {slot.label}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Window: <span className="font-mono tabular-nums">{slot.startTime}</span>{' '}
                    to <span className="font-mono tabular-nums">{slot.endTime}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    slot.enabled ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {slot.enabled ? 'Active for Booking' : 'Disabled'}
                </span>
                <button
                  type="button"
                  onClick={() => toggleSlotEnabled(slot.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    slot.enabled
                      ? 'border border-slate-200 hover:bg-slate-50 text-[#091426]'
                      : 'bg-[#091426] hover:bg-[#162442] text-white'
                  }`}
                >
                  {slot.enabled ? 'Disable Slot' : 'Enable Slot'}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-5 divide-y md:divide-y-0 md:divide-x divide-slate-100">
              {sections.map((sec, idx) => {
                const left = slot.seatsLeftBySection[sec.id] ?? 0;
                const freePct = sec.totalSeats
                  ? Math.round((left / sec.totalSeats) * 100)
                  : 0;
                return (
                  <div
                    key={sec.id}
                    className={`${idx > 0 ? 'pt-4 md:pt-0 md:pl-5' : ''} space-y-2.5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#091426] truncate">
                          {sec.name}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {left} of {sec.totalSeats} free
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleSeatCountChange(slot.id, sec.id, left - 1, sec.totalSeats)
                          }
                          disabled={left <= 0}
                          aria-label={`Decrease ${sec.name} seats for ${slot.label}`}
                          className="w-7 h-7 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center text-[#091426]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={sec.totalSeats}
                          value={left}
                          onChange={(e) =>
                            handleSeatCountChange(
                              slot.id,
                              sec.id,
                              Number(e.target.value),
                              sec.totalSeats
                            )
                          }
                          aria-label={`${sec.name} seats for ${slot.label}`}
                          className="w-12 py-1 rounded-md border border-slate-300 bg-white text-xs font-mono font-semibold text-center text-[#091426] tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleSeatCountChange(slot.id, sec.id, left + 1, sec.totalSeats)
                          }
                          disabled={left >= sec.totalSeats}
                          aria-label={`Increase ${sec.name} seats for ${slot.label}`}
                          className="w-7 h-7 rounded-md border border-slate-200 hover:bg-slate-50 disabled:opacity-40 flex items-center justify-center text-[#091426]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          left === 0
                            ? 'bg-red-600'
                            : freePct <= 25
                            ? 'bg-amber-600'
                            : 'bg-teal-600'
                        }`}
                        style={{ width: `${freePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#091426]">Add Daily Time Slot</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSlot} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Display Label
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Default Free Seats per Section
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={defaultCap}
                  onChange={(e) => setDefaultCap(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold"
                >
                  Create Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
