import React, { useEffect, useState } from 'react';
import {
  Save,
  Megaphone,
  Trash2,
  CheckCircle2,
  Crosshair,
  AlertTriangle,
  AlertCircle,
  Loader2,
  MapPin,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { useLab } from '../../context/LabContext';
import { captureCurrentLabCoordinates } from '../../lib/geofence';

export const LabSettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    updateLabLocation,
    notices,
    addNotice,
    toggleNoticeActive,
    deleteNotice,
  } = useLab();

  const [form, setForm] = useState(settings);
  const [savedBanner, setSavedBanner] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [locatingLab, setLocatingLab] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationNotice, setLocationNotice] = useState<{
    message: string;
    warning?: string | null;
  } | null>(null);

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeMessage, setNoticeMessage] = useState('');
  const [noticeType, setNoticeType] = useState<'maintenance' | 'policy' | 'general'>(
    'maintenance'
  );

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setLocationError(null);
    setSavingSettings(true);
    const res = await updateSettings(form);
    setSavingSettings(false);
    if (!res.ok) {
      setLocationError(res.error || 'Could not save lab settings.');
      return;
    }
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleUseCurrentLocation = async () => {
    if (locatingLab || savingSettings) return;
    setLocationError(null);
    setLocationNotice(null);
    setLocatingLab(true);

    const capture = await captureCurrentLabCoordinates();
    if (!capture.ok || capture.latitude === undefined || capture.longitude === undefined) {
      setLocatingLab(false);
      setLocationError(capture.error || 'Could not capture current GPS location.');
      return;
    }

    const radius =
      Number.isFinite(form.geofenceRadiusMeters) && form.geofenceRadiusMeters >= 1
        ? form.geofenceRadiusMeters
        : 15;

    const nextForm = {
      ...form,
      latitude: capture.latitude,
      longitude: capture.longitude,
      geofenceRadiusMeters: radius,
      locationConfigured: true,
    };
    setForm(nextForm);

    const saveRes = await updateLabLocation({
      latitude: capture.latitude,
      longitude: capture.longitude,
      geofenceRadiusMeters: radius,
    });
    setLocatingLab(false);

    if (!saveRes.ok) {
      setLocationError(saveRes.error || 'Failed to save lab coordinates.');
      return;
    }

    setLocationNotice({
      message: `Saved lab coordinates (${capture.latitude.toFixed(6)}, ${capture.longitude.toFixed(6)}) with ±${capture.accuracyMeters ?? 0}m GPS accuracy.`,
      warning: capture.poorAccuracyWarning,
    });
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
          onSubmit={(e) => void handleSaveSettings(e)}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
        >
          {savedBanner && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Lab settings saved to Firestore (`settings/labConfig`) and applied across Student &amp; In-Charge portals.
              </span>
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <h2 className="text-sm font-bold text-[#091426]">
                GPS Geofence &amp; Location
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  settings.locationConfigured
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <MapPin className="w-3 h-3" />
                {settings.locationConfigured ? 'Lab Location Saved' : 'Placeholder Active'}
              </span>
            </div>

            {!settings.locationConfigured && (
              <div
                role="status"
                className="mt-3 p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Innovation Lab coordinates not configured yet</p>
                  <p className="mt-0.5 leading-relaxed">
                    Currently using placeholder default coordinates (
                    <span className="font-mono">28.4595, 77.0266</span>) with a{' '}
                    <span className="font-mono">{form.geofenceRadiusMeters}m</span> radius.
                    Stand inside the Innovation Lab and click{' '}
                    <strong>Use My Current Location as Lab Location</strong> or enter the
                    exact coordinates below.
                  </p>
                </div>
              </div>
            )}

            {locationError && (
              <div
                role="alert"
                className="mt-3 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{locationError}</span>
              </div>
            )}

            {locationNotice && (
              <div className="mt-3 space-y-2">
                <div
                  role="status"
                  className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{locationNotice.message}</span>
                </div>
                {locationNotice.warning && (
                  <div
                    role="status"
                    className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-900"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{locationNotice.warning}</span>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4">
              <button
                type="button"
                onClick={() => void handleUseCurrentLocation()}
                disabled={locatingLab || savingSettings}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 disabled:opacity-60 text-xs font-semibold text-[#091426] transition-colors"
              >
                {locatingLab ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
                    <span>Capturing High-Accuracy GPS…</span>
                  </>
                ) : (
                  <>
                    <Crosshair className="w-4 h-4 text-teal-700" />
                    <span>Use My Current Location as Lab Location</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1.5">
                  Allowed Radius (metres)
                </label>
                <input
                  type="number"
                  min={5}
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
                  step="any"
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
                  step="any"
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
