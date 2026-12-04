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

  const handleStateSwitch = (state: CheckInState) => {
    setCheckInState(state);
    if (state === 'Too Far') setMeasuredDistance(142);
    if (state === 'Success') setMeasuredDistance(18);
  };

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="GPS Check-in"
      backSubtitle="Verify your location inside the Innovation Lab geofence"
      backTo="/student/dashboard"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Primary Verification Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-center">
          {checkInState === 'Ready' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#091426]/30 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-[#091426] text-white flex items-center justify-center">
                  <Crosshair className="w-5 h-5" />
                </div>
              </div>
              <h2 className="text-xl font-bold text-[#091426] mt-4">
                {settings.geofenceRadiusMeters}-Metre Lab Geofence
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                Confirm your device is within {settings.geofenceRadiusMeters} metres of the
                Innovation Lab entrance to unlock your seat.
              </p>

              <div className="mt-6 py-3 px-4 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs max-w-sm mx-auto">
                <span className="text-slate-500 font-medium">Permitted Range</span>
                <span className="font-mono font-bold text-[#091426] tabular-nums">
                  ≤ {settings.geofenceRadiusMeters} m
                </span>
              </div>

              <button
                type="button"
                disabled={locating || !selectedBooking}
                onClick={handleVerifyLocation}
                className="mt-5 w-full max-w-sm py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-70"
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
              <h2 className="text-xl font-bold text-[#091426] mt-4">
                Checked In Successfully
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                Location verified inside the lab perimeter. Proceed to{' '}
                <span className="font-semibold text-[#091426]">
                  {selectedBooking?.sectionName} · Seat {selectedBooking?.seatNumber}
                </span>
                .
              </p>
              <div className="mt-5 py-3 px-4 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs max-w-sm mx-auto">
                <span className="text-emerald-800 font-medium">Measured Distance</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {measuredDistance} m (Within ≤ {settings.geofenceRadiusMeters} m)
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/student/dashboard')}
                className="mt-5 w-full max-w-sm py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-sm font-semibold transition-colors"
              >
                Return to Student Dashboard
              </button>
            </>
          )}

          {checkInState === 'Too Far' && (
            <>
              <div className="w-20 h-20 rounded-full border-2 border-dashed border-amber-300 flex items-center justify-center mx-auto">
                <div className="w-12 h-12 rounded-full bg-amber-600 text-white flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>
              <h2 className="text-xl font-bold text-[#091426] mt-4">
                Outside Lab Perimeter
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                Your device appears{' '}
                <span className="font-mono font-semibold text-amber-700 tabular-nums">
                  {measuredDistance} m
                </span>{' '}
                from the lab entrance. Move closer or request manual desk check-in.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-sm mx-auto">
                <button
                  type="button"
                  onClick={handleVerifyLocation}
                  className="py-2.5 px-3 rounded-lg bg-[#091426] text-white text-xs font-semibold"
                >
                  Retry GPS Check
                </button>
                <button
                  type="button"
                  onClick={handleRequestManual}
                  className="py-2.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426]"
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
              <h2 className="text-xl font-bold text-[#091426] mt-4">
                Location Access Denied
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                Enable browser location permission in site settings, or send a manual
                verification request to the Lab In-Charge desk.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-sm mx-auto">
                <button
                  type="button"
                  onClick={handleVerifyLocation}
                  className="py-2.5 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-[#091426]"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={handleRequestManual}
                  className="py-2.5 px-3 rounded-lg bg-[#091426] text-white text-xs font-semibold"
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
              <h2 className="text-xl font-bold text-[#091426] mt-4">
                GPS Signal Unavailable
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                Indoor shielding can weaken GPS signals. Submit a manual desk request to
                check in with your physical ID card.
              </p>
              <button
                type="button"
                onClick={handleRequestManual}
                className="mt-6 w-full max-w-sm py-3 px-4 rounded-lg bg-[#091426] text-white text-xs sm:text-sm font-semibold"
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
              <h2 className="text-xl font-bold text-[#091426] mt-4">
                Manual Check-in Queued
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">
                Your verification request is waiting at the Lab In-Charge desk. Present
                your college ID card with reference{' '}
                <span className="font-mono font-semibold text-[#091426]">
                  {selectedBooking?.refCode}
                </span>
                .
              </p>
              <button
                type="button"
                onClick={() => navigate('/student/bookings')}
                className="mt-6 w-full max-w-sm py-3 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426]"
              >
                View My Bookings
              </button>
            </>
          )}
        </div>

        {/* Right: Active Pass Details, Privacy, & Edge Case Simulator */}
        <aside className="lg:col-span-5 space-y-5">
          {selectedBooking && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">Active Reservation</p>
                  <h3 className="text-base font-bold text-[#091426] mt-0.5">
                    {selectedBooking.sectionName}
                  </h3>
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
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Reference</dt>
                  <dd className="font-mono font-semibold text-[#091426]">
                    {selectedBooking.refCode}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Assigned Seat</dt>
                  <dd className="font-mono font-semibold text-[#091426]">
                    {selectedBooking.seatNumber}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Window</dt>
                  <dd className="font-mono text-slate-700 tabular-nums">
                    {selectedBooking.displayDate} · {selectedBooking.slotLabel}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
            <Shield className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-[#091426]">Location Privacy:</span> GPS
              coordinates are sampled only when you tap Check In and are never tracked in
              the background.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-bold text-[#091426] mb-2.5">
              Simulate Check-in Conditions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STATE_OPTIONS.map((opt) => {
                const active = checkInState === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleStateSwitch(opt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#091426] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </StudentLayout>
  );
};
