import React, { useState } from 'react';
import { Plus, Wrench, CheckCircle2, X, FlaskConical } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { LabSection, SectionStatus } from '../../types/lab';

export const SectionManagementPage: React.FC = () => {
  const { sections, updateSection, addSection, setSectionStatus } = useLab();

  const [editing, setEditing] = useState<LabSection | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [formName, setFormName] = useState('');
  const [formShort, setFormShort] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formSeats, setFormSeats] = useState(12);
  const [formPrefix, setFormPrefix] = useState('B');
  const [formSupervisor, setFormSupervisor] = useState('Dr. Meenakshi Sundaram');
  const [formMaintenanceNote, setFormMaintenanceNote] = useState('');

  const openEdit = (sec: LabSection) => {
    setEditing(sec);
    setFormName(sec.name);
    setFormShort(sec.shortName);
    setFormDesc(sec.description);
    setFormSeats(sec.totalSeats);
    setFormPrefix(sec.seatPrefix);
    setFormSupervisor(sec.supervisor);
    setFormMaintenanceNote(sec.maintenanceNote || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    updateSection(editing.id, {
      name: formName,
      shortName: formShort,
      description: formDesc,
      totalSeats: Number(formSeats),
      freeSeats: Math.min(editing.freeSeats, Number(formSeats)),
      seatPrefix: formPrefix.toUpperCase(),
      supervisor: formSupervisor,
      maintenanceNote: formMaintenanceNote || undefined,
    });
    setEditing(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formShort.trim()) return;
    addSection({
      name: formName.trim(),
      shortName: formShort.trim(),
      description: formDesc.trim() || 'Specialized engineering workstation bay',
      totalSeats: Number(formSeats),
      freeSeats: Number(formSeats),
      seatPrefix: formPrefix.trim().toUpperCase() || 'X',
      status: 'Open',
      supervisor: formSupervisor.trim(),
      equipment: ['Workstations', 'Power & Telemetry Bench'],
    });
    setShowAdd(false);
    setFormName('');
    setFormShort('');
    setFormDesc('');
  };

  return (
    <AdminLayout
      title="Section Management"
      subtitle="Configure lab bays, seat capacities, equipment inventory, and maintenance status"
      actions={
        <button
          type="button"
          onClick={() => {
            setFormName('');
            setFormShort('');
            setFormDesc('');
            setFormSeats(12);
            setFormPrefix('B');
            setShowAdd(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Lab Section</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {sections.map((sec) => (
          <div
            key={sec.id}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                {sec.imageUrl ? (
                  <img
                    src={sec.imageUrl}
                    alt={sec.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <FlaskConical className="w-8 h-8 text-slate-300" />
                  </div>
                )}
              </div>

              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#091426]">{sec.name}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">{sec.description}</p>
                  </div>
                  <StatusBadge status={sec.status} />
                </div>

                <div className="mt-4 py-3 border-y border-slate-100 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-[11px] text-slate-500">Capacity</p>
                    <p className="text-sm font-bold font-mono text-[#091426] tabular-nums">
                      {sec.totalSeats}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Free Now</p>
                    <p className="text-sm font-bold font-mono text-emerald-700 tabular-nums">
                      {sec.freeSeats}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Seat Range</p>
                    <p className="text-sm font-bold font-mono text-[#091426] tabular-nums">
                      {sec.seatPrefix}-01..{String(sec.totalSeats).padStart(2, '0')}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-[11px] font-semibold text-slate-500 mb-2">
                    Supervisor: <span className="text-[#091426]">{sec.supervisor}</span>
                  </p>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {sec.equipment.map((eq) => (
                      <li key={eq} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{eq}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {sec.maintenanceNote && (
                  <div className="mt-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                    <Wrench className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                    <span>{sec.maintenanceNote}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {(['Open', 'Maintenance', 'Closed'] as SectionStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSectionStatus(sec.id, st)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-colors ${
                      sec.status === st
                        ? 'bg-[#091426] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openEdit(sec)}
                className="w-full py-2 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426]"
              >
                Edit Section Details
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit / Add Modal */}
      {(editing || showAdd) && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#091426]">
                {editing ? `Edit ${editing.name}` : 'Add New Lab Section'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setShowAdd(false);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={editing ? handleSaveEdit : handleCreate}
              className="mt-4 space-y-3.5"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Section Name
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., BioTech Wet Lab"
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Short Name
                  </label>
                  <input
                    type="text"
                    value={formShort}
                    onChange={(e) => setFormShort(e.target.value)}
                    placeholder="e.g., BioTech"
                    required
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Equipment & workbench summary"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Total Seats
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={formSeats}
                    onChange={(e) => setFormSeats(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Seat Prefix
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={formPrefix}
                    onChange={(e) => setFormPrefix(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-mono uppercase"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Faculty Supervisor
                </label>
                <input
                  type="text"
                  value={formSupervisor}
                  onChange={(e) => setFormSupervisor(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                />
              </div>
              {editing && (
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Maintenance Note (optional)
                  </label>
                  <input
                    type="text"
                    value={formMaintenanceNote}
                    onChange={(e) => setFormMaintenanceNote(e.target.value)}
                    placeholder="e.g., Calibration scheduled Friday morning"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setShowAdd(false);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#091426] text-white text-xs font-semibold"
                >
                  {editing ? 'Save Section' : 'Create Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
