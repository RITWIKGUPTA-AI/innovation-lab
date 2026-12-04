import React, { useState } from 'react';
import { Save, Megaphone, Trash2, CheckCircle2 } from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { useLab } from '../../context/LabContext';

export const LabSettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    notices,
    addNotice,
    toggleNoticeActive,
    deleteNotice,
  } = useLab();

  const [form, setForm] = useState(settings);
  const [savedBanner, setSavedBanner] = useState(false);

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeType, setNoticeType] = useState<'maintenance' | 'policy' | 'general'>(
    'maintenance'
  );

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const handlePublishNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeMessage.trim()) return;
    addNotice({
      title: noticeTitle.trim(),
      message: noticeMessage.trim(),
      type: noticeType,
      active: true,
    });
    setNoticeTitle('');
    setNoticeMessage('');
  };

  return (
    <AdminLayout
      title="Lab Settings"
      subtitle="Configure GPS geofencing, booking quotas, check-in grace periods, and lab notices"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Settings Form */}
        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6"
        >
          {savedBanner && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Lab settings saved and applied across Student & In-Charge portals.</span>
            </div>
          )}

          <div>
            <h2 className="text-sm font-bold text-[#0B162C] pb-2 border-b border-slate-100">
              GPS Geofence & Location
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Allowed Radius (metres)
                </label>
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={form.geofenceRadiusMeters}
                  onChange={(e) =>
                    setForm({ ...form, geofenceRadiusMeters: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Lab Latitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.latitude}
                  onChange={(e) =>
                    setForm({ ...form, latitude: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Lab Longitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.longitude}
                  onChange={(e) =>
                    setForm({ ...form, longitude: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-[#0B162C] pb-2 border-b border-slate-100">
              Booking & Attendance Rules
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Check-in Window (minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={form.checkInWindowMinutes}
                  onChange={(e) =>
                    setForm({ ...form, checkInWindowMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Auto No-Show Cutoff (minutes)
                </label>
                <input
                  type="number"
                  min={10}
                  max={60}
                  value={form.autoNoShowCutoffMinutes}
                  onChange={(e) =>
                    setForm({ ...form, autoNoShowCutoffMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Max Active Bookings / Student
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={form.maxActiveBookingsPerStudent}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      maxActiveBookingsPerStudent: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Advance Booking Horizon (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={form.advanceBookingDays}
                  onChange={(e) =>
                    setForm({ ...form, advanceBookingDays: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-[#0B162C]">
                    Allow Lab In-Charge Manual Override
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Students with indoor GPS drift can request desk check-in
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.allowManualOverride}
                  onChange={(e) =>
                    setForm({ ...form, allowManualOverride: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-[#0B162C]"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-[#0B162C]">
                    Require 4-Digit PIN on Student Login
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Enforce PIN verification for all student sign-ins
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.requirePinForLogin}
                  onChange={(e) =>
                    setForm({ ...form, requirePinForLogin: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-[#0B162C]"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </form>

        {/* Notices Publisher */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[#0B162C]">
              Publish Student Lab Notice
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active notices appear immediately on the Student Dashboard.
            </p>
            <form onSubmit={handlePublishNotice} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Notice Title
                </label>
                <input
                  type="text"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="e.g., Robotics Bay Calibration — 06 Dec"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Category
                </label>
                <select
                  value={noticeType}
                  onChange={(e) =>
                    setNoticeType(e.target.value as 'maintenance' | 'policy' | 'general')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
                >
                  <option value="maintenance">Maintenance Alert (Amber)</option>
                  <option value="policy">Policy Notice</option>
                  <option value="general">General Announcement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B162C] mb-1">
                  Message
                </label>
                <textarea
                  rows={3}
                  value={noticeMessage}
                  onChange={(e) => setNoticeMessage(e.target.value)}
                  placeholder="Details visible to all students..."
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>Publish Notice</span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-[#0B162C]">
              Manage Notices ({notices.length})
            </h3>
            {notices.map((n) => (
              <div
                key={n.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-bold text-[#0B162C]">{n.title}</p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleNoticeActive(n.id)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                        n.active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {n.active ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNotice(n.id)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      aria-label="Delete notice"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
