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
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
        >
          {savedBanner && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Lab settings saved and applied across Student &amp; In-Charge portals.
              </span>
            </div>
          )}

          <div>
            <h2 className="text-sm font-bold text-[#091426] pb-2.5 border-b border-slate-100">
              GPS Geofence &amp; Location
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
                  Lab Latitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.latitude}
                  onChange={(e) =>
                    setForm({ ...form, latitude: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
                  Lab Longitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.longitude}
                  onChange={(e) =>
                    setForm({ ...form, longitude: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-[#091426] pb-2.5 border-b border-slate-100">
              Booking &amp; Attendance Rules
            </h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
                />
              </div>
            </div>

            <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#091426]">
                    Allow Lab In-Charge Manual Override
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Students with indoor GPS drift can request desk check-in
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.allowManualOverride}
                  onClick={() =>
                    setForm({ ...form, allowManualOverride: !form.allowManualOverride })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
                    form.allowManualOverride ? 'bg-teal-600' : 'bg-slate-200'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-200 mt-0.5 ${
                      form.allowManualOverride ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#091426]">
                    Require 4-Digit PIN on Student Login
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Enforce PIN verification for all student sign-ins
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.requirePinForLogin}
                  onClick={() =>
                    setForm({ ...form, requirePinForLogin: !form.requirePinForLogin })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
                    form.requirePinForLogin ? 'bg-teal-600' : 'bg-slate-200'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-200 mt-0.5 ${
                      form.requirePinForLogin ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </form>

        {/* Notices Publisher */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h2 className="text-sm font-bold text-[#091426]">
              Publish Student Lab Notice
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active notices appear immediately on the Student Dashboard.
            </p>
            <form onSubmit={handlePublishNotice} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Notice Title
                </label>
                <input
                  type="text"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="e.g., Robotics Bay Calibration — 06 Dec"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Category
                </label>
                <select
                  value={noticeType}
                  onChange={(e) =>
                    setNoticeType(e.target.value as 'maintenance' | 'policy' | 'general')
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm bg-white"
                >
                  <option value="maintenance">Maintenance Alert</option>
                  <option value="policy">Policy Notice</option>
                  <option value="general">General Announcement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Message
                </label>
                <textarea
                  rows={3}
                  value={noticeMessage}
                  onChange={(e) => setNoticeMessage(e.target.value)}
                  placeholder="Details visible to all students..."
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>Publish Notice</span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h3 className="text-sm font-bold text-[#091426] pb-3 border-b border-slate-100">
              Manage Notices ({notices.length})
            </h3>
            <div className="divide-y divide-slate-100">
              {notices.map((n) => (
                <div key={n.id} className="py-3.5 first:pt-3.5 last:pb-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-[#091426]">{n.title}</p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleNoticeActive(n.id)}
                        className={`text-[11px] font-semibold hover:underline whitespace-nowrap ${
                          n.active ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {n.active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNotice(n.id)}
                        className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                        aria-label={`Delete notice ${n.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
