import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  User,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  Armchair,
  Wrench,
  Users,
  Check,
  Info,
  Loader2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import {
  formatDisplayDate,
  getRelativeIsoDate,
  getTodayIsoDate,
  getUpcomingDateOptions,
} from '../../utils/dates';

const MAX_PURPOSE_LENGTH = 200;
const MIN_PURPOSE_LENGTH = 5;

const PURPOSE_PLACEHOLDERS: Record<string, string> = {
  robotics:
    'e.g., Soldering motor driver PCB and testing ROS2 manipulator kinematics for final year capstone...',
  drone:
    'e.g., Indoor hover tuning, Pixhawk 6X telemetry check, and obstacle avoidance flight test...',
  ai:
    'e.g., Training YOLOv8 vision model on custom robotics dataset and benchmarking Jetson inference...',
};

export const NewBookingPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentStudent, sections, timeSlots, bookings, settings, createBooking } =
    useLab();

  const initialSec = searchParams.get('section');
  const initialReason = searchParams.get('reason') || '';
  const validInitialSec = sections.find(
    (s) => s.id === initialSec && s.status === 'Open' && s.freeSeats > 0
  );
  const firstAvailableSec =
    sections.find((s) => s.status === 'Open' && s.freeSeats > 0) || sections[0];

  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const maxDateIso = useMemo(
    () => getRelativeIsoDate(Math.max(1, settings.advanceBookingDays)),
    [settings.advanceBookingDays]
  );
  const quickDates = useMemo(() => getUpcomingDateOptions(4, 0), []);

  const [date, setDate] = useState(() => getRelativeIsoDate(1));
  const [selectedSectionId, setSelectedSectionId] = useState(
    validInitialSec?.id || firstAvailableSec?.id || 'robotics'
  );
  const [selectedSlotId, setSelectedSlotId] = useState('slot-2');
  const [seatMode, setSeatMode] = useState<'auto' | 'manual'>('auto');
  const [preferredSeat, setPreferredSeat] = useState<string>('');
  const [reason, setReason] = useState(initialReason.slice(0, MAX_PURPOSE_LENGTH));
  const [purposeTouched, setPurposeTouched] = useState(false);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);
  const [teammates, setTeammates] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedSection =
    sections.find((s) => s.id === selectedSectionId) || sections[0];
  const enabledSlots = timeSlots.filter((t) => t.enabled);
  const selectedSlot =
    enabledSlots.find((t) => t.id === selectedSlotId) || enabledSlots[0];

  const activeStudentBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.studentRoll === currentStudent.rollNumber &&
          (b.status === 'Booked' || b.status === 'Manual Pending')
      ),
    [bookings, currentStudent.rollNumber]
  );

  const conflictingSlotIds = useMemo(() => {
    const ids = new Set<string>();
    activeStudentBookings.forEach((b) => {
      if (b.date === date) ids.add(b.slotId);
    });
    return ids;
  }, [activeStudentBookings, date]);

  const hasSlotConflict = selectedSlot
    ? conflictingSlotIds.has(selectedSlot.id)
    : false;

  const takenSeats = useMemo(() => {
    if (!selectedSection || !selectedSlot) return new Set<string>();
    return new Set(
      bookings
        .filter(
          (b) =>
            b.date === date &&
            b.sectionId === selectedSection.id &&
            b.slotId === selectedSlot.id &&
            b.status !== 'Cancelled'
        )
        .map((b) => b.seatNumber.toUpperCase())
    );
  }, [bookings, date, selectedSection, selectedSlot]);

  const seatGrid = useMemo(() => {
    if (!selectedSection) return [];
    const list: Array<{ code: string; occupied: boolean }> = [];
    for (let i = 1; i <= selectedSection.totalSeats; i += 1) {
      const code = `${selectedSection.seatPrefix}-${String(i).padStart(2, '0')}`;
      list.push({ code, occupied: takenSeats.has(code) });
    }
    return list;
  }, [selectedSection, takenSeats]);

  const handleSelectSection = (secId: string) => {
    setSelectedSectionId(secId);
    setPreferredSeat('');
    setSelectedEquipment([]);
  };

  const handleSelectDate = (newDate: string) => {
    setDate(newDate);
    setPreferredSeat('');
  };

  const handleSelectSlot = (slotId: string) => {
    setSelectedSlotId(slotId);
    setPreferredSeat('');
  };

  const toggleEquipment = (item: string) => {
    setSelectedEquipment((prev) =>
      prev.includes(item) ? prev.filter((e) => e !== item) : [...prev, item]
    );
  };

  const formatSummaryDate = (iso: string) => {
    const [y, m, d] = iso.split('-');
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return `${d} ${months[Number(m) - 1] || 'Dec'} ${y}`;
  };

  const trimmedReason = reason.trim();
  const isReasonValid = trimmedReason.length >= MIN_PURPOSE_LENGTH;
  const seatSelectionValid =
    seatMode === 'auto' || (Boolean(preferredSeat) && !takenSeats.has(preferredSeat));

  const seatsRemaining =
    selectedSlot && selectedSection
      ? selectedSlot.seatsLeftBySection[selectedSection.id] ??
        selectedSlot.defaultCapacity
      : 0;

  const canBook =
    Boolean(selectedSection) &&
    selectedSection.status === 'Open' &&
    Boolean(selectedSlot) &&
    seatsRemaining > 0 &&
    !hasSlotConflict &&
    isReasonValid &&
    seatSelectionValid;

  const overQuota =
    activeStudentBookings.length >= settings.maxActiveBookingsPerStudent;

  const handleBookSeat = (e: React.FormEvent) => {
    e.preventDefault();
    setPurposeTouched(true);
    if (!canBook || !selectedSection || !selectedSlot || isSubmitting) return;
    setIsSubmitting(true);
    window.setTimeout(() => {
      const booking = createBooking({
        date,
        sectionId: selectedSection.id,
        slotId: selectedSlot.id,
        reason: trimmedReason,
        preferredSeat: seatMode === 'manual' && preferredSeat ? preferredSeat : undefined,
        requestedEquipment: selectedEquipment.length > 0 ? selectedEquipment : undefined,
        teammates: teammates.trim() || undefined,
      });
      setIsSubmitting(false);
      navigate(`/student/confirmation/${booking.id}`);
    }, 180);
  };

  const purposePlaceholder =
    PURPOSE_PLACEHOLDERS[selectedSection?.id || ''] ||
    'Describe your project, experiment, lab assignment, or prototyping goal...';

  return (
    <StudentLayout
      headerVariant="back"
      backTitle="Book a Lab Seat"
      backSubtitle="Choose date, engineering bay, workstation seat, and describe your visit"
      backTo="/student/dashboard"
    >
      <form onSubmit={handleBookSeat} className="space-y-6" noValidate>
        {overQuota && (
          <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                You currently have{' '}
                <strong className="font-mono tabular-nums">
                  {activeStudentBookings.length} / {settings.maxActiveBookingsPerStudent}
                </strong>{' '}
                active bookings. Cancel unused slots so other students can access the
                lab.
              </span>
            </div>
            <Link
              to="/student/bookings"
              className="font-semibold text-amber-900 underline underline-offset-2 whitespace-nowrap"
            >
              Manage bookings
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Configuration Steps */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
            {/* Step 1: Date */}
            <div>
              <label
                htmlFor="booking-date"
                className="block text-xs font-bold uppercase tracking-wider text-[#091426] mb-2.5"
              >
                01. Select Date
              </label>
              <div className="grid grid-cols-4 gap-2 mb-2.5">
                {quickDates.map((qd) => {
                  const active = date === qd.value;
                  return (
                    <button
                      key={qd.value}
                      type="button"
                      onClick={() => handleSelectDate(qd.value)}
                      className={`py-2 px-2 rounded-lg border text-center transition-colors ${
                        active
                          ? 'bg-[#091426] border-[#091426] text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block text-[10px] uppercase tracking-wider opacity-70 truncate">
                        {qd.sub}
                      </span>
                      <span className="block text-xs font-mono font-semibold tabular-nums">
                        {qd.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <input
                id="booking-date"
                type="date"
                min={todayIso}
                max={maxDateIso}
                value={date}
                onChange={(e) => handleSelectDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Advance booking window: up to {settings.advanceBookingDays} days ahead (
                {formatDisplayDate(todayIso)} – {formatDisplayDate(maxDateIso)}).
              </p>
            </div>

            {/* Step 2: Lab Section */}
            <div className="pt-5 border-t border-slate-100">
              <span className="block text-xs font-bold uppercase tracking-wider text-[#091426] mb-2.5">
                02. Choose Engineering Bay
              </span>
              <div className="space-y-2.5">
                {sections.map((sec) => {
                  const isSelected = sec.id === selectedSectionId;
                  const isUnavailable = sec.freeSeats === 0 || sec.status !== 'Open';

                  return (
                    <button
                      key={sec.id}
                      type="button"
                      disabled={isUnavailable}
                      onClick={() => handleSelectSection(sec.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center gap-4 ${
                        isUnavailable
                          ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                          : isSelected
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
                          <span
                            className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                              isUnavailable ? 'text-slate-400' : 'text-teal-700'
                            }`}
                          >
                            {sec.status !== 'Open'
                              ? sec.status
                              : `${sec.freeSeats} / ${sec.totalSeats} free`}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {sec.description}
                        </p>
                        {sec.maintenanceNote && (
                          <p className="text-[11px] text-amber-700 mt-1 truncate">
                            Note: {sec.maintenanceNote}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Time Slot */}
            <div className="pt-5 border-t border-slate-100">
              <span className="block text-xs font-bold uppercase tracking-wider text-[#091426] mb-2.5">
                03. Available 2-Hour Windows
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {enabledSlots.map((slot) => {
                  const isSelected = slot.id === selectedSlotId;
                  const seatsLeft =
                    slot.seatsLeftBySection[selectedSectionId] ?? slot.defaultCapacity;
                  const full = seatsLeft === 0;
                  const conflict = conflictingSlotIds.has(slot.id);

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={full}
                      onClick={() => handleSelectSlot(slot.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1 ${
                        full
                          ? 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                          : conflict && isSelected
                          ? 'bg-amber-50/70 border-2 border-amber-500'
                          : isSelected
                          ? 'bg-teal-50/40 border-2 border-[#091426]'
                          : conflict
                          ? 'bg-amber-50/30 border-amber-200 hover:border-amber-300'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-mono font-bold text-[#091426] tabular-nums">
                        {slot.label}
                      </span>
                      <span
                        className={`text-[11px] font-medium tabular-nums ${
                          conflict
                            ? 'text-amber-700'
                            : full
                            ? 'text-slate-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {conflict
                          ? 'Already booked on this date'
                          : full
                          ? 'Slot full'
                          : `${seatsLeft} seats left in ${selectedSection?.shortName}`}
                      </span>
                    </button>
                  );
                })}
              </div>
              {hasSlotConflict && (
                <div className="mt-2.5 flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    You already hold an active reservation during this time window on{' '}
                    <span className="font-mono font-semibold">
                      {formatSummaryDate(date)}
                    </span>
                    . Pick another slot or reschedule your existing booking.
                  </span>
                </div>
              )}
            </div>

            {/* Step 4: Workstation Seat Preference */}
            <div className="pt-5 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#091426]">
                  <Armchair className="w-3.5 h-3.5 text-teal-600" />
                  <span>04. Workstation Seat</span>
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setSeatMode('auto');
                      setPreferredSeat('');
                    }}
                    className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                      seatMode === 'auto'
                        ? 'bg-[#091426] text-white'
                        : 'text-slate-600 hover:text-[#091426]'
                    }`}
                  >
                    Auto-Assign
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeatMode('manual')}
                    className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                      seatMode === 'manual'
                        ? 'bg-[#091426] text-white'
                        : 'text-slate-600 hover:text-[#091426]'
                    }`}
                  >
                    Pick Bench
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false} mode="wait">
                {seatMode === 'auto' ? (
                  <motion.p
                    key="auto-hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="text-xs text-slate-500"
                  >
                    The next open workstation in {selectedSection?.name} will be assigned
                    automatically when you confirm.
                  </motion.p>
                ) : (
                  <motion.div
                    key="manual-grid"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                      {seatGrid.map((seat) => {
                        const isPicked = preferredSeat === seat.code;
                        return (
                          <button
                            key={seat.code}
                            type="button"
                            disabled={seat.occupied}
                            onClick={() => setPreferredSeat(seat.code)}
                            className={`py-2 px-2 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors ${
                              seat.occupied
                                ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                                : isPicked
                                ? 'bg-[#091426] border-[#091426] text-teal-300'
                                : 'bg-white border-slate-200 text-[#091426] hover:border-teal-600 hover:bg-teal-50/40'
                            }`}
                          >
                            {seat.code}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <div className="flex items-center gap-4">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs border border-slate-300 bg-white" />
                          Available
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[#091426]" />
                          Selected
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-slate-200" />
                          Reserved
                        </span>
                      </div>
                      {!preferredSeat && (
                        <span className="text-amber-700 font-medium">
                          Select a bench above to continue
                        </span>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Step 5: Purpose of Visit (Free-Text) */}
            <div className="pt-5 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="booking-purpose"
                  className="block text-xs font-bold uppercase tracking-wider text-[#091426]"
                >
                  05. Purpose of Visit <span className="text-[#E1524B]">*</span>
                </label>
                <div className="flex items-center gap-3 text-[11px]">
                  {reason.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setReason('')}
                      className="text-slate-400 hover:text-[#091426] font-medium"
                    >
                      Clear
                    </button>
                  )}
                  <span
                    className={`font-mono tabular-nums ${
                      reason.length >= MAX_PURPOSE_LENGTH
                        ? 'text-[#E1524B] font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {reason.length}/{MAX_PURPOSE_LENGTH}
                  </span>
                </div>
              </div>
              <textarea
                id="booking-purpose"
                rows={3}
                maxLength={MAX_PURPOSE_LENGTH}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                onBlur={() => setPurposeTouched(true)}
                placeholder={purposePlaceholder}
                required
                className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-[#091426] placeholder:text-slate-400 resize-y min-h-[88px] focus:outline-none focus:ring-2 transition-colors ${
                  purposeTouched && !isReasonValid
                    ? 'border-[#E1524B] focus:ring-[#E1524B]/15 focus:border-[#E1524B]'
                    : 'border-slate-300 focus:ring-teal-600/15 focus:border-teal-600'
                }`}
              />
              {purposeTouched && !isReasonValid ? (
                <p className="mt-1.5 text-xs text-[#E1524B] font-medium">
                  Please write at least {MIN_PURPOSE_LENGTH} characters describing your
                  purpose of visit.
                </p>
              ) : (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Write your exact project, coursework, or experiment goal for lab safety
                  and supervisor logs.
                </p>
              )}
            </div>

            {/* Step 6: Equipment & Collaborators (Optional) */}
            <div className="pt-5 border-t border-slate-100 space-y-4">
              {selectedSection && selectedSection.equipment.length > 0 && (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#091426]">
                      <Wrench className="w-3.5 h-3.5 text-teal-600" />
                      <span>06. Equipment Needed</span>
                    </span>
                    <span className="text-[11px] text-slate-400">Optional</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedSection.equipment.map((item) => {
                      const checked = selectedEquipment.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleEquipment(item)}
                          className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors flex items-start gap-2.5 ${
                            checked
                              ? 'border-[#091426] bg-teal-50/40 text-[#091426] font-semibold'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-xs border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                              checked
                                ? 'bg-[#091426] border-[#091426] text-teal-300'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <span className="leading-snug">{item}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="booking-teammates"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#091426]"
                  >
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>Working with Teammates?</span>
                  </label>
                  <span className="text-[11px] text-slate-400">Optional</span>
                </div>
                <input
                  id="booking-teammates"
                  type="text"
                  value={teammates}
                  onChange={(e) => setTeammates(e.target.value)}
                  maxLength={100}
                  placeholder="Enter partner roll numbers, e.g., CS22B104, EC21B019"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono text-[#091426] placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Right Summary Panel */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 lg:sticky lg:top-24 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#091426]">
                <User className="w-4 h-4 text-slate-400" />
                <span>{currentStudent.fullName}</span>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {currentStudent.rollNumber}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#091426]">
                  Reservation Summary
                </h2>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {activeStudentBookings.length}/{settings.maxActiveBookingsPerStudent}{' '}
                  active
                </span>
              </div>
              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Engineering Bay</dt>
                  <dd className="font-semibold text-[#091426] text-right">
                    {selectedSection?.name}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Bay Status</dt>
                  <dd>
                    <StatusBadge status={selectedSection?.status || 'Open'} />
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Date</dt>
                  <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                    {formatSummaryDate(date)}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Time Window</dt>
                  <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                    {selectedSlot?.label}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Workstation Seat</dt>
                  <dd className="font-mono font-semibold text-[#091426] tabular-nums">
                    {seatMode === 'manual'
                      ? preferredSeat || 'Select a bench'
                      : 'Auto-assign'}
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col gap-1">
                  <dt className="text-slate-500">Purpose of Visit</dt>
                  <dd
                    className={`leading-relaxed break-words ${
                      trimmedReason
                        ? 'font-medium text-[#091426]'
                        : 'italic text-slate-400'
                    }`}
                  >
                    {trimmedReason || 'Write your purpose of visit in step 05'}
                  </dd>
                </div>
                {selectedEquipment.length > 0 && (
                  <div className="py-2.5 flex flex-col gap-1">
                    <dt className="text-slate-500">
                      Equipment ({selectedEquipment.length})
                    </dt>
                    <dd className="text-[#091426] font-medium leading-relaxed">
                      {selectedEquipment.join(' · ')}
                    </dd>
                  </div>
                )}
                {teammates.trim() && (
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Teammates</dt>
                    <dd className="font-mono text-[#091426] text-right truncate max-w-[200px]">
                      {teammates.trim().toUpperCase()}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="text-xs text-slate-500 flex items-start gap-2 pt-3 border-t border-slate-100">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <span>
                {seatMode === 'manual' && preferredSeat
                  ? `Seat ${preferredSeat} will be held for you. `
                  : 'Your workstation seat is assigned automatically on confirmation. '}
                Complete GPS check-in within {settings.checkInWindowMinutes} minutes of
                slot start.
              </span>
            </div>

            <button
              type="submit"
              disabled={!canBook || isSubmitting}
              className="w-full py-3 px-4 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Confirming Reservation...</span>
                </>
              ) : (
                <>
                  <span>Confirm Seat Reservation</span>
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
