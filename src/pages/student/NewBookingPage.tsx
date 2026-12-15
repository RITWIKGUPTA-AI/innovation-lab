import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  AlertCircle,
  Loader2,
  UserPlus,
  LogOut,
  Search,
  Crosshair,
  MapPin,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { verifyStudentGeofence } from '../../lib/geofence';
import { getTodayDisplayDate } from '../../utils/dates';

const MAX_PURPOSE_LENGTH = 250;
const MIN_PURPOSE_LENGTH = 3;

const PURPOSE_PLACEHOLDERS: Record<string, string> = {
  robotics:
    'e.g., Soldering motor driver PCB and testing ROS2 manipulator kinematics...',
  drone:
    'e.g., Indoor hover tuning, Pixhawk 6X telemetry check, and obstacle avoidance test...',
  ai:
    'e.g., Training YOLOv8 vision model on custom robotics dataset and benchmarking Jetson...',
};

export const NewBookingPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    students,
    currentStudent,
    setCurrentStudentId,
    bookings,
    sections,
    settings,
    checkIn,
    checkOutByLogId,
    saving,
    savingId,
    isStaffAuthenticated,
  } = useLab();

  const initialSec = searchParams.get('section') || sections[0]?.id || 'robotics';
  const initialReason = searchParams.get('reason') || '';

  const [studentQuery, setStudentQuery] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState(initialSec);
  const [purpose, setPurpose] = useState(initialReason.slice(0, MAX_PURPOSE_LENGTH));
  const [purposeTouched, setPurposeTouched] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [geofenceStatus, setGeofenceStatus] = useState<{
    ok: boolean;
    distanceMeters: number | null;
    accuracyMeters: number | null;
    message: string;
    poorAccuracyWarning: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  const selectedSection =
    sections.find((s) => s.id === selectedSectionId) || sections[0];

  const openVisit = useMemo(() => {
    if (!currentStudent) return null;
    return (
      bookings.find(
        (b) => b.studentId === currentStudent.id && b.status === 'Checked-in'
      ) || null
    );
  }, [bookings, currentStudent]);

  const trimmedPurpose = purpose.trim();
  const isPurposeValid = trimmedPurpose.length >= MIN_PURPOSE_LENGTH;
  const isBusy = locating || submitting || saving;
  const canCheckIn =
    Boolean(currentStudent) && !openVisit && isPurposeValid && !isBusy;

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setPurposeTouched(true);
    setError(null);

    if (!currentStudent) {
      setError('Please select or register a student first.');
      return;
    }
    if (openVisit) {
      setError(
        `${currentStudent.name} already has an open visit (checked in at ${openVisit.checkInIst} IST). Please check out before checking in again.`
      );
      return;
    }
    if (!isPurposeValid) {
      setError(`Please write a purpose of visit (at least ${MIN_PURPOSE_LENGTH} characters).`);
      return;
    }

    let checkInMethod: 'GPS' | 'Manual' = 'GPS';
    let verifiedGeo = null;

    if (isStaffAuthenticated) {
      checkInMethod = 'Manual';
    } else {
      setGeofenceStatus(null);
      setLocating(true);
      const geoResult = await verifyStudentGeofence({
        latitude: settings.latitude,
        longitude: settings.longitude,
        geofenceRadiusMeters: settings.geofenceRadiusMeters,
      });
      setLocating(false);

      setGeofenceStatus({
        ok: geoResult.allowed,
        distanceMeters: geoResult.distanceMeters,
        accuracyMeters: geoResult.accuracyMeters,
        message: geoResult.message,
        poorAccuracyWarning: geoResult.poorAccuracyWarning,
      });

      if (!geoResult.allowed || !geoResult.geo) {
        setError(geoResult.message);
        return;
      }

      verifiedGeo = geoResult.geo;
    }

    setSubmitting(true);
    const res = await checkIn({
      studentId: currentStudent.id,
      purpose: trimmedPurpose,
      sectionId: selectedSection?.id,
      sectionName: selectedSection?.name,
      checkInMethod,
      geo: verifiedGeo,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setError(res.error || 'Could not record check-in.');
      return;
    }

    navigate(`/student/confirmation/${res.data.id}`);
  };

  const handleCloseOpenVisit = async () => {
    if (!openVisit) return;
    setError(null);
    const res = await checkOutByLogId(openVisit.id);
    if (!res.ok) {
      setError(res.error || 'Failed to check out open visit.');
    }
  };

  const purposePlaceholder =
    PURPOSE_PLACEHOLDERS[selectedSection?.id || ''] ||
    'Describe your project, experiment, lab assignment, or prototyping goal...';

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="Student Check-In"
      backSubtitle="Select student and write purpose of visit (database sets date & UTC check-in time)"
      backTo="/student/dashboard"
    >
      <form onSubmit={handleCheckIn} className="space-y-6" noValidate>
        {!settings.locationConfigured && (
          <div
            role="status"
            className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3.5 flex items-start gap-2.5 text-xs text-amber-900"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Lab GPS location not configured yet</p>
              <p className="mt-0.5 leading-relaxed">
                Placeholder coordinates (
                <span className="font-mono">
                  {settings.latitude.toFixed(4)}, {settings.longitude.toFixed(4)}
                </span>
                ) are currently active. An admin must save the lab&apos;s location under{' '}
                <strong>Admin → Lab Settings</strong> before students can check in accurately.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl px-4 py-3.5 flex items-start gap-2.5 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Check-In Blocked</p>
              <p className="mt-0.5 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        {geofenceStatus?.poorAccuracyWarning && (
          <div
            role="status"
            className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3.5 flex items-start gap-2.5 text-xs text-amber-900"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Low GPS Accuracy Detected</p>
              <p className="mt-0.5 leading-relaxed">{geofenceStatus.poorAccuracyWarning}</p>
            </div>
          </div>
        )}

        {openVisit && currentStudent && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-amber-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  {currentStudent.name} already has an open visit
                </p>
                <p className="mt-0.5">
                  Checked in at{' '}
                  <strong className="font-mono">{openVisit.checkInIst} IST</strong> (
                  {openVisit.displayDate}) · Purpose: {openVisit.purpose}. Duplicate
                  check-in is blocked until checked out.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={saving && savingId === openVisit.id}
              onClick={() => void handleCloseOpenVisit()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white font-semibold whitespace-nowrap shrink-0"
            >
              {saving && savingId === openVisit.id ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Checking Out…</span>
                </>
              ) : (
                <>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Check Out Open Visit</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Steps */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
            {/* Step 1: Select Registered Student */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <label
                  htmlFor="checkin-student"
                  className="block text-xs font-bold uppercase tracking-wider text-[#091426]"
                >
                  01. Select Registered Student <span className="text-[#E1524B]">*</span>
                </label>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Register New</span>
                </Link>
              </div>

              {students.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-600 text-center">
                  No students registered yet.{' '}
                  <Link to="/register" className="font-semibold text-[#091426] underline">
                    Register a student first →
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder="Filter by name, email, or phone..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-[#091426] focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <select
                    id="checkin-student"
                    value={currentStudent?.id || ''}
                    onChange={(e) => {
                      setCurrentStudentId(e.target.value);
                      setError(null);
                      setGeofenceStatus(null);
                    }}
                    disabled={isBusy}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600"
                  >
                    {filteredStudents.length === 0 ? (
                      <option value="">No matching students</option>
                    ) : (
                      filteredStudents.map((stu) => (
                        <option key={stu.id} value={stu.id}>
                          {stu.name} · {stu.email} · {stu.phone}
                          {stu.hasOpenVisit ? ' [OPEN VISIT]' : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
            </div>

            {/* Step 2: Optional Bay Reference */}
            <div className="pt-5 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2.5">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#091426]">
                  02. Engineering Bay (Reference)
                </span>
                <span className="text-[11px] text-slate-400">
                  Helps prompt your purpose
                </span>
              </div>
              <div className="space-y-2.5">
                {sections.map((sec) => {
                  const isSelected = sec.id === selectedSectionId;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedSectionId(sec.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center gap-4 ${
                        isSelected
                          ? 'bg-teal-50/40 border-2 border-[#091426]'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {sec.imageUrl && (
                        <img
                          src={sec.imageUrl}
                          alt={sec.name}
                          referrerPolicy="no-referrer"
                          className="w-16 h-12 rounded-lg object-cover border border-slate-200 shrink-0 hidden sm:block"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-[#091426]">{sec.name}</p>
                          <span className="text-xs font-mono font-semibold text-teal-700 tabular-nums shrink-0">
                            {sec.freeSeats} / {sec.totalSeats} free
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {sec.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Free-Text Purpose of Visit */}
            <div className="pt-5 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="booking-purpose"
                  className="block text-xs font-bold uppercase tracking-wider text-[#091426]"
                >
                  03. Purpose of Visit <span className="text-[#E1524B]">*</span>
                </label>
                <div className="flex items-center gap-3 text-[11px]">
                  {purpose.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPurpose('')}
                      disabled={isBusy}
                      className="text-slate-400 hover:text-[#091426] font-medium"
                    >
                      Clear
                    </button>
                  )}
                  <span
                    className={`font-mono tabular-nums ${
                      purpose.length >= MAX_PURPOSE_LENGTH
                        ? 'text-[#E1524B] font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {purpose.length}/{MAX_PURPOSE_LENGTH}
                  </span>
                </div>
              </div>
              <textarea
                id="booking-purpose"
                rows={4}
                maxLength={MAX_PURPOSE_LENGTH}
                value={purpose}
                onChange={(e) => {
                  setPurpose(e.target.value);
                  if (error) setError(null);
                }}
                onBlur={() => setPurposeTouched(true)}
                placeholder={purposePlaceholder}
                disabled={isBusy}
                required
                className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-[#091426] placeholder:text-slate-400 resize-y min-h-[104px] focus:outline-none focus:ring-2 disabled:bg-slate-50 transition-colors ${
                  purposeTouched && !isPurposeValid
                    ? 'border-[#E1524B] focus:ring-[#E1524B]/15 focus:border-[#E1524B]'
                    : 'border-slate-300 focus:ring-teal-600/15 focus:border-teal-600'
                }`}
              />
              {purposeTouched && !isPurposeValid ? (
                <p className="mt-1.5 text-xs text-[#E1524B] font-medium">
                  Please write at least {MIN_PURPOSE_LENGTH} characters describing your
                  purpose of visit.
                </p>
              ) : (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Saved permanently to your attendance record and visible in the daily
                  attendance sheet.
                </p>
              )}
            </div>
          </div>

          {/* Right Summary Panel */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 lg:sticky lg:top-24 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#091426] min-w-0">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">
                  {currentStudent?.name || 'No student selected'}
                </span>
              </div>
              {currentStudent && (
                <StatusBadge
                  status={openVisit ? 'Checked-in' : 'Idle'}
                />
              )}
            </div>

            <div>
              <h2 className="text-base font-bold text-[#091426] mb-3">
                Check-In Summary
              </h2>
              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Student Email</dt>
                  <dd className="font-mono text-[#091426] truncate max-w-[200px]">
                    {currentStudent?.email || '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Phone</dt>
                  <dd className="font-mono text-[#091426] tabular-nums">
                    {currentStudent?.phone || '—'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Date (IST)</dt>
                  <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                    {getTodayDisplayDate()}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Check-In Time</dt>
                  <dd className="font-mono text-teal-700 font-semibold">
                    Auto-stamped (IST 12-hour)
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col gap-1">
                  <dt className="text-slate-500">Purpose of Visit</dt>
                  <dd
                    className={`leading-relaxed break-words ${
                      trimmedPurpose
                        ? 'font-medium text-[#091426]'
                        : 'italic text-slate-400'
                    }`}
                  >
                    {trimmedPurpose || 'Write your purpose of visit in step 03'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              {!isStaffAuthenticated ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#091426]">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span>GPS Geofence Check</span>
                    </span>
                    <span className="font-mono font-semibold text-[#091426] tabular-nums">
                      ≤ {settings.geofenceRadiusMeters}m
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    High-accuracy device GPS is verified automatically when you tap Check In.
                  </p>
                  {geofenceStatus && geofenceStatus.distanceMeters !== null && (
                    <p
                      className={`text-[11px] font-mono font-semibold pt-1 border-t border-slate-200 ${
                        geofenceStatus.ok ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      Last reading: {geofenceStatus.distanceMeters}m from lab (±
                      {geofenceStatus.accuracyMeters ?? 0}m)
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>
                    Staff desk check-in active. Check-in time is stamped by the server in IST.
                  </span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!canCheckIn}
              className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {locating ? 'Verifying Lab GPS…' : 'Recording Check-In…'}
                  </span>
                </>
              ) : openVisit ? (
                <span>Already Checked In (Check Out First)</span>
              ) : isStaffAuthenticated ? (
                <>
                  <span>Confirm Desk Check-In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <Crosshair className="w-4 h-4 text-teal-400" />
                  <span>Verify GPS &amp; Check In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </aside>
        </div>
      </form>
    </StudentLayout>
  );
};
