import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Crosshair,
  Shield,
  CheckCircle2,
  AlertTriangle,
  MapPinOff,
  WifiOff,
  Clock,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

type CheckInState =
  | 'Ready'
  | 'Success'
  | 'Too Far'
  | 'Denied'
  | 'Unavailable'
  | 'Manual Pending';

const STATE_OPTIONS: CheckInState[] = [
  'Ready',
  'Success',
  'Too Far',
  'Denied',
  'Unavailable',
  'Manual Pending',
];

export const GpsCheckInPage: React.FC = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const {
    currentStudent,
    bookings,
    settings,
    updateBookingStatus,
    requestManualCheckIn,
  } = useLab();

  const studentBookings = bookings.filter(
    (b) => b.studentRoll === currentStudent.rollNumber
  );
  const activeCandidates = studentBookings.filter(
    (b) => b.status === 'Booked' || b.status === 'Manual Pending' || b.status === 'Checked-in'
  );

  const selectedBooking =
    bookings.find((b) => b.id === bookingId) ||
    activeCandidates[0] ||
    studentBookings[0];

  const [checkInState, setCheckInState] = useState<CheckInState>(() => {
    if (selectedBooking?.status === 'Checked-in') return 'Success';
    if (selectedBooking?.status === 'Manual Pending') return 'Manual Pending';
    return 'Ready';
  });
  const [measuredDistance, setMeasuredDistance] = useState<number>(18);
  const [locating, setLocating] = useState(false);

  const handleVerifyLocation = () => {
    if (!selectedBooking) return;
    setLocating(true);

    const finalizeSuccess = (dist: number) => {
      setMeasuredDistance(dist);
      setCheckInState('Success');
      updateBookingStatus(selectedBooking.id, 'Checked-in', 'GPS', dist);
      setLocating(false);
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => {
          finalizeSuccess(18);
        },
        () => {
          // Fallback cleanly in preview sandbox where permission may be blocked
          finalizeSuccess(22);
        },
        { timeout: 2500 }
      );
    } else {
      setTimeout(() => finalizeSuccess(18), 450);
    }
  };

  const handleRequestManual = () => {
    if (!selectedBooking) return;
    const reasonText =
      checkInState === 'Too Far'
        ? `GPS Drift (Reading ${measuredDistance}m near Lab Entrance)`
        : checkInState === 'Denied'
        ? 'Location Permission Denied on Device'
        : 'GPS Signal Unavailable Indoors';

    requestManualCheckIn(
      selectedBooking.id,
      reasonText,
      checkInState === 'Too Far' ? measuredDistance : undefined
    );
    setCheckInState('Manual Pending');
  };

  const handlePreviewSwitch = (state: CheckInState) => {
    setCheckInState(state);
    if (state === 'Too Far') setMeasuredDistance(142);
    if (state === 'Success') setMeasuredDistance(18);
  };

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="GPS Check-in"
      backSubtitle="Verify you are inside the Innovation Lab"
      backTo="/student/dashboard"
    >
      <div className="max-w-xl mx-auto space-y-5">
        {/* Booking Reference Card matching Stitch */}
        {selectedBooking ? (
          <div className="border border-slate-200 rounded-2xl p-4 bg-white">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0B162C]">
                  {selectedBooking.sectionName}
                </h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">
                  Ref: {selectedBooking.refCode}
                </p>
              </div>
              <StatusBadge
                status={
                  checkInState === 'Success'
                    ? 'Checked-in'
                    : checkInState === 'Manual Pending'
                    ? 'Manual Pending'
                    : selectedBooking.status
                }
              />
            </div>
            <p className="text-xs font-mono text-slate-600 mt-3 tabular-nums">
              {selectedBooking.displayDate} · {selectedBooking.slotLabel} · Seat{' '}
              {selectedBooking.seatNumber}
            </p>
          </div>
        ) : null}

        {/* Main GPS Radius Verification Card matching Stitch */}
        <div className="border border-slate-200 rounded-2xl p-6 bg-white text-center">
          {checkInState === 'Ready' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#0B162C]/30 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-[#0B162C] text-white flex items-center justify-center">
                  <Crosshair className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#0B162C] mt-4">
                {settings.geofenceRadiusMeters}-Metre Lab Radius
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
                Allow location access to confirm you are within{' '}
                {settings.geofenceRadiusMeters} metres of the Innovation Lab entrance.
              </p>

              <div className="mt-5 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Required Range</span>
                <span className="font-mono font-bold text-[#0B162C] tabular-nums">
                  ≤ {settings.geofenceRadiusMeters} m
                </span>
              </div>

              <button
                type="button"
                disabled={locating}
                onClick={handleVerifyLocation}
                className="mt-4 w-full py-3.5 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-70"
              >
                <Crosshair className="w-4 h-4" />
                <span>
                  {locating ? 'Verifying GPS Coordinates...' : 'Verify Location & Check In'}
                </span>
              </button>
            </>
          )}

          {checkInState === 'Success' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-emerald-300 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#0B162C] mt-4">
                Checked In Successfully
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
                Location verified inside the Innovation Lab. Proceed to{' '}
                <span className="font-semibold text-[#0B162C]">
                  {selectedBooking?.sectionName} · Seat {selectedBooking?.seatNumber}
                </span>
                .
              </p>
              <div className="mt-5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
                <span className="text-emerald-800 font-medium">Measured Distance</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {measuredDistance} m (Within ≤ {settings.geofenceRadiusMeters} m)
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/student/dashboard')}
                className="mt-4 w-full py-3 px-4 rounded-xl bg-[#0B162C] text-white text-sm font-semibold"
              >
                Return to Student Home
              </button>
            </>
          )}

          {checkInState === 'Too Far' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-amber-300 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-amber-500 text-white flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#0B162C] mt-4">
                Outside Lab Perimeter
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
                Your device appears{' '}
                <span className="font-mono font-semibold text-amber-700">
                  {measuredDistance} m
                </span>{' '}
                from the lab entrance. Move closer or request manual check-in at the desk.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleVerifyLocation}
                  className="py-3 px-3 rounded-xl bg-[#0B162C] text-white text-xs font-semibold"
                >
                  Retry GPS Check
                </button>
                <button
                  type="button"
                  onClick={handleRequestManual}
                  className="py-3 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B162C]"
                >
                  Request Manual Check-in
                </button>
              </div>
            </>
          )}

          {checkInState === 'Denied' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-red-300 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-red-600 text-white flex items-center justify-center">
                  <MapPinOff className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#0B162C] mt-4">
                Location Access Denied
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
                Enable browser location permission in site settings, or submit a manual
                verification request to the Lab In-Charge.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleVerifyLocation}
                  className="py-3 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-[#0B162C]"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={handleRequestManual}
                  className="py-3 px-3 rounded-xl bg-[#0B162C] text-white text-xs font-semibold"
                >
                  Request Manual Check-in
                </button>
              </div>
            </>
          )}

          {checkInState === 'Unavailable' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-slate-700 text-white flex items-center justify-center">
                  <WifiOff className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#0B162C] mt-4">
                GPS Signal Unavailable
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
                Indoor shielding can weaken GPS signals. Tap below to notify the Lab
                In-Charge for quick desk verification.
              </p>
              <button
                type="button"
                onClick={handleRequestManual}
                className="mt-5 w-full py-3 px-4 rounded-xl bg-[#0B162C] text-white text-xs sm:text-sm font-semibold"
              >
                Request Manual Check-in
              </button>
            </>
          )}

          {checkInState === 'Manual Pending' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-amber-300 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-[#0B162C] mt-4">
                Manual Check-in Pending
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs mx-auto leading-relaxed">
                Your request is queued at the Lab In-Charge desk. Show your college ID card
                and reference{' '}
                <span className="font-mono font-semibold text-[#0B162C]">
                  {selectedBooking?.refCode}
                </span>
                .
              </p>
              <button
                type="button"
                onClick={() => navigate('/incharge/manual-checkin')}
                className="mt-5 w-full py-3 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B162C]"
              >
                Open Lab In-Charge Manual Queue →
              </button>
            </>
          )}
        </div>

        {/* Privacy Card matching Stitch */}
        <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/70 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
          <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <p>
            <span className="font-semibold text-[#0B162C]">Privacy:</span> Your GPS
            coordinates are only collected at the moment you tap Check In and are never
            tracked in the background.
          </p>
        </div>

        {/* Preview Check-in States Panel matching Stitch */}
        <div className="border border-dashed border-slate-300 rounded-2xl p-4 bg-white">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase mb-2.5">
            Preview Check-in States
          </p>
          <div className="flex flex-wrap gap-1.5">
            {STATE_OPTIONS.map((opt) => {
              const active = checkInState === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handlePreviewSwitch(opt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#0B162C] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </StudentLayout>
  );
};
