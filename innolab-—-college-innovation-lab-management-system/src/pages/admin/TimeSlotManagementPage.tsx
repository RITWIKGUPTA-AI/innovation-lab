import React, { useState } from 'react';
import { Clock, Plus, X } from 'lucide-react';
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
    value: number
  ) => {
    const slot = timeSlots.find((s) => s.id === slotId);
    if (!slot) return;
    updateTimeSlot(slotId, {
      seatsLeftBySection: {
        ...slot.seatsLeftBySection,
        [sectionId]: Math.max(0, value),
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
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap"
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
            className={`bg-white border rounded-2xl p-5 transition-opacity ${
              slot.enabled ? 'border-slate-200' : 'border-slate-200 opacity-65'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B162C] flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold font-mono text-[#0B162C] tabular-nums">
                    {slot.label}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Window: <span className="font-mono">{slot.startTime}</span> to{' '}
                    <span className="font-mono">{slot.endTime}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                    slot.enabled
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {slot.enabled ? 'Active for Booking' : 'Disabled'}
                </span>
                <button
                  type="button"
                  onClick={() => toggleSlotEnabled(slot.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    slot.enabled
                      ? 'border border-slate-200 hover:bg-slate-50 text-[#0B162C]'
                      : 'bg-[#0B162C] text-white'
                  }`}
                >
                  {slot.enabled ? 'Disable Slot' : 'Enable Slot'}
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {sections.map((sec) => {
                const left = slot.seatsLeftBySection[sec.id] ?? 0;
                return (
                  <div
                    key={sec.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0B162C] truncate">
                        {sec.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Max {sec.totalSeats} seats
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={sec.totalSeats}
                        value={left}
                        onChange={(e) =>
                          handleSeatCountChange(
                            slot.id,
                            sec.id,
                            Number(e.target.value)
                          )
                        }
                        aria-label={`${sec.name} seats for ${slot.label}`}
                        className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-mono font-semibold text-center text-[#0B162C] tabular-nums"
                      />
                      <span className="text-[11px] text-slate-500">free</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#0B162C]">Add Daily Time Slot</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSlot} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Display Label
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Default Free Seats per Section
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={defaultCap}
                  onChange={(e) => setDefaultCap(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0B162C] text-white text-xs font-semibold"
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
