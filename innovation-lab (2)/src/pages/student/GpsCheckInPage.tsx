import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Crosshair,
  Shield,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  LogOut,
  Loader2,
  MapPinOff,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab, GeoReading } from '../../context/LabContext';
import { verifyStudentGeofence } from '../../lib/geofence';

export const GpsCheckInPage: React.FC = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const {
    students,
    currentStudent,
    setCurrentStudentId,
    bookings,
    settings,
    checkIn,
    checkOutByLogId,
    saving,
    isStaffAuthenticated,
  } = useLab();

  const targetFromParam = bookingId
    ? bookings.find((b) => b.id === bookingId) || null
    : null;

  const activeStudent = useMemo(() => {
    if (targetFromParam) {
      return students.find((s) => s.id === targetFromParam.studentId) || currentStudent;
    }
    return currentStudent;
  }, [targetFromParam, students, currentStudent]);

  const openVisit = useMemo(() => {
    if (!activeStudent) return null;
    return (
      bookings.find(
        (b) => b.studentId === activeStudent.id && b.status === 'Checked-in'
      ) || null
    );
  }, [bookings, activeStudent]);

  const [purpose, setPurpose] = useState('');
  const [locating, setLocating] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<{
    distance: number | null;
    note: string;
    accuracyWarning?: string | null;
    ok: boolean;
  } | null>(null);
  const [lastGeo, setLastGeo] = useState<GeoReading | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isBusy = locating || saving;

  const performCheckIn = async (
    method: 'GPS' | 'Manual' = 'GPS',
    geoReading: GeoReading | null = lastGeo
  ) => {
    setError(null);
    if (!activeStudent) {
      setError('Please select or register a student first.');
      return;
    }
    if (openVisit) {
      setError(
        `${activeStudent.name} already has an open visit (checked in at ${openVisit.checkInIst} IST). Please check out first.`
      );
      return;
    }
    const cleanPurpose = purpose.trim();
    if (cleanPurpose.length < 3) {
      setError('Please enter a purpose of visit (at least 3 characters).');
      return;
    }

    const res = await checkIn({
      studentId: activeStudent.id,
      purpose: cleanPurpose,
      checkInMethod: method,
      geo: geoReading,
    });
    if (!res.ok || !res.data) {
      setError(res.error || 'Failed to record check-in.');
      return;
    }
    setPurpose('');
    navigate(`/student/confirmation/${res.data.id}`);
  };

  const handleVerifyAndCheckIn = async () => {
    setError(null);
    if (!activeStudent) {
      setError('Please select a registered student first.');
      return;
    }
    if (purpose.trim().length < 3) {
      setError('Please enter a purpose of visit before checking in.');
      return;
    }

    setLocating(true);
    const result = await verifyStudentGeofence({
      latitude: settings.latitude,
      longitude: settings.longitude,
      geofenceRadiusMeters: settings.geofenceRadiusMeters,
    });
    setLocating(false);

    if (result.geo) {
      setLastGeo(result.geo);
    }

    setGpsStatus({
      distance: result.distanceMeters,
      note: result.message,
      accuracyWarning: result.poorAccuracyWarning,
      ok: result.allowed,
    });

    if (!result.allowed || !result.geo) {
      setError(result.message);
      return;
    }

    await performCheckIn('GPS', result.geo);
  };

  const handleCheckOut = async () => {
    setError(null);
    if (!openVisit) {
      setError('No open visit found to check out.');
      return;
    }
    const res = await checkOutByLogId(openVisit.id);
    if (!res.ok) {
      setError(res.error || 'Could not record check-out.');
    }
  };

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="GPS Check-in & Check-out"
      backSubtitle="Record permanent attendance with 15m geofence verification"
      backTo="/student/dashboard"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Primary Verification Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {!settings.locationConfigured && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <p className="font-semibold">Lab location not configured yet</p>
                <p className="mt-0.5 leading-relaxed">
                  An admin has not saved the Innovation Lab&apos;s exact GPS coordinates
                  yet. Placeholder coordinates (
                  <span className="font-mono">
                    {settings.latitude.toFixed(4)}, {settings.longitude.toFixed(4)}
                  </span>
                  ) are currently active — ask an admin to set the lab location under{' '}
                  <strong>Admin → Lab Settings</strong>.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {!activeStudent ? (
            <div className="text-center py-8">
              <p className="text-sm font-bold text-[#091426]">No student registered yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Register a student before recording a check-in.
              </p>
              <Link
                to="/register"
                className="inline-block mt-4 px-4 py-2 rounded-lg bg-[#091426] text-white text-xs font-semibold"
              >
                Register Student
              </Link>
            </div>
          ) : openVisit ? (
            <div className="text-center">
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-emerald-300 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
              <h2 className="text-xl font-bold text-[#091426] mt-4">
                Currently Checked In
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                <strong className="text-[#091426]">{activeStudent.name}</strong> checked
                in on <span className="font-mono">{openVisit.displayDate}</span> at{' '}
                <span className="font-mono font-semibold text-[#091426]">
                  {openVisit.checkInIst} IST
                </span>
                . Check-out updates this exact same row.
              </p>

              <div className="mt-5 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-left text-xs max-w-md mx-auto space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-emerald-800">Check-in (IST)</span>
                  <span className="font-mono font-bold text-emerald-900">
                    {openVisit.checkInIst} IST
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-800">Elapsed Duration</span>
                  <span className="font-mono font-semibold text-emerald-900">
                    {openVisit.durationLabel}
                  </span>
                </div>
                <div className="pt-1 border-t border-emerald-200/70">
                  <span className="text-emerald-800 block">Purpose</span>
                  <span className="text-emerald-950 font-medium break-words">
                    {openVisit.purpose}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleCheckOut()}
                  className="flex-1 py-3 px-4 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Check-Out…</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="w-4 h-4" />
                      <span>Check Out Now</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/student/confirmation/${openVisit.id}`)}
                  className="py-3 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-[#091426]"
                >
                  View Slip
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-center">
                <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#091426]/30 flex items-center justify-center mx-auto">
                  <div className="w-12 h-12 rounded-full bg-[#091426] text-white flex items-center justify-center">
                    <Crosshair className="w-5 h-5" />
                  </div>
                </div>
                <h2 className="text-xl font-bold text-[#091426] mt-4">
                  {settings.geofenceRadiusMeters}-Metre Lab Check-In
                </h2>
                <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                  Checking in <strong className="text-[#091426]">{activeStudent.name}</strong>.
                  You must be within{' '}
                  <strong className="font-mono text-[#091426]">
                    {settings.geofenceRadiusMeters}m
                  </strong>{' '}
                  of the Innovation Lab to check in.
                </p>
              </div>

              <div className="mt-6 max-w-md mx-auto space-y-4">
                <div>
                  <label
                    htmlFor="gps-purpose"
                    className="block text-xs font-semibold text-[#091426] mb-1.5"
                  >
                    Purpose of Visit <span className="text-[#E1524B]">*</span>
                  </label>
                  <textarea
                    id="gps-purpose"
                    rows={3}
                    maxLength={250}
                    value={purpose}
                    onChange={(e) => {
                      setPurpose(e.target.value);
                      if (error) setError(null);
                    }}
                    disabled={isBusy}
                    placeholder="e.g., PCB debugging on soldering bench #4..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#091426] focus:outline-none focus:border-teal-600 disabled:bg-slate-50"
                  />
                </div>

                {gpsStatus && (
                  <div className="space-y-2">
                    <div
                      className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                        gpsStatus.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {gpsStatus.ok ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                      ) : (
                        <MapPinOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                      )}
                      <span>{gpsStatus.note}</span>
                    </div>
                    {gpsStatus.accuracyWarning && (
                      <div className="p-3 rounded-lg border bg-amber-50 border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                        <span>{gpsStatus.accuracyWarning}</span>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isBusy || purpose.trim().length < 3}
                  onClick={() => void handleVerifyAndCheckIn()}
                  className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {locating ? 'Verifying GPS Location…' : 'Saving Check-In…'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Crosshair className="w-4 h-4 text-teal-400" />
                      <span>Verify Location &amp; Check In</span>
                    </>
                  )}
                </button>

                {isStaffAuthenticated && (
                  <button
                    type="button"
                    disabled={isBusy || purpose.trim().length < 3}
                    onClick={() => void performCheckIn('Manual', lastGeo)}
                    className="w-full py-2.5 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-[#091426] transition-colors"
                  >
                    Staff Desk Override Check-In
                  </button>
                )}

                <p className="text-[11px] text-center text-slate-400">
                  High-accuracy GPS verification is required within{' '}
                  {settings.geofenceRadiusMeters}m of the Innovation Lab.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right: Student Selector & Privacy */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Selected Student</p>
                <h3 className="text-base font-bold text-[#091426] mt-0.5">
                  {activeStudent?.name || 'None'}
                </h3>
              </div>
              {activeStudent && (
                <StatusBadge status={openVisit ? 'Checked-in' : 'Idle'} />
              )}
            </div>

            {students.length > 0 && (
              <div>
                <label
                  htmlFor="gps-student-select"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Switch Student
                </label>
                <select
                  id="gps-student-select"
                  value={activeStudent?.id || ''}
                  onChange={(e) => {
                    setCurrentStudentId(e.target.value);
                    setError(null);
                    setGpsStatus(null);
                    if (bookingId) navigate('/student/check-in', { replace: true });
                  }}
                  disabled={isBusy}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#091426]"
                >
                  {students.map((stu) => (
                    <option key={stu.id} value={stu.id}>
                      {stu.name} ({stu.phone}){stu.hasOpenVisit ? ' — Checked In' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeStudent && (
              <dl className="pt-2 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="font-mono text-[#091426] truncate">
                    {activeStudent.email}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Phone</dt>
                  <dd className="font-mono text-[#091426]">{activeStudent.phone}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Total Visits</dt>
                  <dd className="font-mono font-semibold text-[#091426]">
                    {activeStudent.totalBookings}
                  </dd>
                </div>
              </dl>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
            <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-[#091426]">Location Privacy:</span> GPS
              coordinates are checked only when you tap Check In and are never tracked in
              the background.
            </p>
          </div>
        </aside>
      </div>
    </StudentLayout>
  );
};
