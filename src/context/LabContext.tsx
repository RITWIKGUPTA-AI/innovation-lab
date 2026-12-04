import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  INITIAL_BOOKINGS,
  INITIAL_MANUAL_REQUESTS,
  INITIAL_NOTICES,
  INITIAL_SECTIONS,
  INITIAL_SETTINGS,
  INITIAL_STUDENTS,
  INITIAL_TIME_SLOTS,
  STAFF_ACCOUNTS,
} from '../data/mockData';
import {
  Booking,
  BookingStatus,
  CheckInMethod,
  LabNotice,
  LabSection,
  LabSettings,
  ManualCheckInRequest,
  SectionStatus,
  StaffRole,
  StaffUser,
  Student,
  TimeSlot,
  ToastMessage,
} from '../types/lab';
import { formatDisplayDate, getTodayDisplayDate } from '../utils/dates';

interface LabContextValue {
  students: Student[];
  currentStudent: Student;
  currentStaff: StaffUser | null;
  isStudentAuthenticated: boolean;
  isAdminAuthenticated: boolean;
  isInChargeAuthenticated: boolean;
  sections: LabSection[];
  timeSlots: TimeSlot[];
  bookings: Booking[];
  notices: LabNotice[];
  manualRequests: ManualCheckInRequest[];
  settings: LabSettings;
  lastCreatedBookingId: string | null;
  toasts: ToastMessage[];
  isLoading: boolean;
  showToast: (
    title: string,
    variant?: ToastMessage['variant'],
    description?: string
  ) => void;
  dismissToast: (id: string) => void;

  registerStudent: (payload: {
    rollNumber: string;
    fullName: string;
    pin?: string;
    department?: string;
    year?: string;
  }) => { ok: boolean; error?: string; student?: Student };
  loginStudent: (rollNumber: string, pin?: string) => { ok: boolean; error?: string };
  logoutStudent: () => void;
  loginAdmin: (
    staffId: string,
    password: string,
    expectedRole?: StaffRole
  ) => { ok: boolean; error?: string; role?: StaffRole };
  logoutAdmin: () => void;
  updateStudentProfile: (payload: {
    fullName: string;
    department: string;
    year: string;
    email: string;
  }) => { ok: boolean; error?: string };
  changeStudentPin: (
    currentPin: string,
    newPin: string
  ) => { ok: boolean; error?: string };

  createBooking: (payload: {
    date: string;
    sectionId: string;
    slotId: string;
    reason: string;
    preferredSeat?: string;
    requestedEquipment?: string[];
    teammates?: string;
  }) => Booking;
  cancelBooking: (bookingId: string) => void;
  rescheduleBooking: (
    bookingId: string,
    newDate: string,
    newSlotId: string,
    newReason?: string
  ) => void;
  updateBookingStatus: (
    bookingId: string,
    status: BookingStatus,
    method?: CheckInMethod,
    distanceMeters?: number
  ) => void;
  requestManualCheckIn: (bookingId: string, reason: string, distanceMeters?: number) => void;

  // Admin actions
  addStudent: (student: Omit<Student, 'id' | 'initials' | 'registeredAt' | 'totalBookings' | 'noShows'>) => void;
  toggleStudentRestriction: (studentId: string) => void;
  resetStudentPin: (studentId: string) => void;

  updateSection: (sectionId: string, patch: Partial<LabSection>) => void;
  addSection: (section: Omit<LabSection, 'id'>) => void;
  setSectionStatus: (sectionId: string, status: SectionStatus) => void;

  toggleSlotEnabled: (slotId: string) => void;
  updateTimeSlot: (slotId: string, patch: Partial<TimeSlot>) => void;
  addTimeSlot: (slot: Omit<TimeSlot, 'id'>) => void;

  updateSettings: (patch: Partial<LabSettings>) => void;
  addNotice: (notice: Omit<LabNotice, 'id' | 'createdAt'>) => void;
  toggleNoticeActive: (noticeId: string) => void;
  deleteNotice: (noticeId: string) => void;

  // Lab In-Charge actions
  handleManualRequest: (requestId: string, decision: 'Approved' | 'Declined') => void;
  createManualWalkInCheckIn: (bookingRefOrRoll: string, reason: string) => {
    ok: boolean;
    message: string;
  };
}

const LabContext = createContext<LabContextValue | undefined>(undefined);

function getInitials(name: string): string {
  const tokens = name.trim().split(/\s+/);
  if (tokens.length === 0) return 'ST';
  if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase();
  return (tokens[0][0] + tokens[tokens.length - 1][0]).toUpperCase();
}

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [currentStudentId, setCurrentStudentId] = useState<string>(INITIAL_STUDENTS[0].id);
  const [isStudentAuthenticated, setIsStudentAuthenticated] = useState<boolean>(false);
  const [currentStaff, setCurrentStaff] = useState<StaffUser | null>(null);
  const [sections, setSections] = useState<LabSection[]>(INITIAL_SECTIONS);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>(INITIAL_TIME_SLOTS);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [notices, setNotices] = useState<LabNotice[]>(INITIAL_NOTICES);
  const [manualRequests, setManualRequests] = useState<ManualCheckInRequest[]>(INITIAL_MANUAL_REQUESTS);
  const [settings, setSettings] = useState<LabSettings>(INITIAL_SETTINGS);
  const [lastCreatedBookingId, setLastCreatedBookingId] = useState<string | null>(INITIAL_BOOKINGS[0].id);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isLoading] = useState<boolean>(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      title: string,
      variant: ToastMessage['variant'] = 'success',
      description?: string
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const isAdminAuthenticated = currentStaff?.role === 'admin';
  const isInChargeAuthenticated = currentStaff?.role === 'incharge';

  const currentStudent =
    students.find((s) => s.id === currentStudentId) || students[0];

  const registerStudent: LabContextValue['registerStudent'] = ({
    rollNumber,
    fullName,
    pin,
    department = 'Computer Science',
    year = '3rd Year',
  }) => {
    const normalizedRoll = rollNumber.trim().toUpperCase();
    if (!normalizedRoll || !fullName.trim()) {
      return { ok: false, error: 'Roll Number and Full Name are required.' };
    }
    if (settings.requirePinForLogin && (!pin || pin.trim().length !== 4)) {
      return { ok: false, error: 'A 4-digit PIN is required by lab security policy.' };
    }
    const existing = students.find((s) => s.rollNumber.toUpperCase() === normalizedRoll);
    if (existing) {
      return {
        ok: false,
        error: `Roll Number ${normalizedRoll} is already registered. Please sign in instead.`,
      };
    }
    const newStudent: Student = {
      id: `stu-${Date.now()}`,
      rollNumber: normalizedRoll,
      fullName: fullName.trim(),
      initials: getInitials(fullName),
      department,
      year,
      email: `${normalizedRoll.toLowerCase()}@college.edu`,
      pin: pin?.trim() ? pin.trim() : undefined,
      status: 'Active',
      registeredAt: getTodayDisplayDate(),
      totalBookings: 0,
      noShows: 0,
    };
    setStudents((prev) => [newStudent, ...prev]);
    setCurrentStudentId(newStudent.id);
    setCurrentStaff(null);
    setIsStudentAuthenticated(true);
    showToast('Account registered', 'success', `Welcome to InnoLab, ${newStudent.fullName}.`);
    return { ok: true, student: newStudent };
  };

  const loginStudent: LabContextValue['loginStudent'] = (rollNumber, pin) => {
    const normalizedRoll = rollNumber.trim().toUpperCase();
    if (!normalizedRoll) {
      return { ok: false, error: 'Please enter your college Roll Number.' };
    }
    const found = students.find((s) => s.rollNumber.toUpperCase() === normalizedRoll);
    if (!found) {
      return {
        ok: false,
        error: `No student record found for Roll Number "${normalizedRoll}". Register once to continue.`,
      };
    }
    if (found.status === 'Restricted') {
      return {
        ok: false,
        error: 'Account restricted due to repeated no-shows. Contact the Lab Admin.',
      };
    }
    const cleanPin = pin?.trim() ?? '';
    if (found.pin) {
      if (!cleanPin) {
        return {
          ok: false,
          error: 'Please enter your 4-digit PIN to unlock your student pass.',
        };
      }
      if (found.pin !== cleanPin) {
        return {
          ok: false,
          error: 'Incorrect 4-digit PIN. Please check and try again.',
        };
      }
    } else if (settings.requirePinForLogin && !cleanPin) {
      return {
        ok: false,
        error: 'A 4-digit PIN is required by lab security policy.',
      };
    }
    setCurrentStudentId(found.id);
    setCurrentStaff(null);
    setIsStudentAuthenticated(true);
    return { ok: true };
  };

  const logoutStudent = () => {
    setIsStudentAuthenticated(false);
  };

  const loginAdmin: LabContextValue['loginAdmin'] = (staffId, password, expectedRole) => {
    const normalizedStaffId = staffId.trim().toUpperCase();
    if (!normalizedStaffId || !password.trim()) {
      return { ok: false, error: 'Enter both Staff ID and Password.' };
    }
    const matched = STAFF_ACCOUNTS.find(
      (acc) => acc.staffId.toUpperCase() === normalizedStaffId
    );
    if (!matched || matched.password !== password) {
      return {
        ok: false,
        error: 'Invalid Staff ID or password. Verify your credentials and try again.',
      };
    }
    if (expectedRole && matched.role !== expectedRole) {
      return {
        ok: false,
        error: `Staff ID ${matched.staffId} belongs to ${
          matched.role === 'admin' ? 'Lab Administrator' : 'Lab In-Charge'
        }. Switch portal role above or use the matching ID.`,
      };
    }
    const { password: _pw, ...staffProfile } = matched;
    setIsStudentAuthenticated(false);
    setCurrentStaff(staffProfile);
    return { ok: true, role: matched.role };
  };

  const logoutAdmin = () => {
    setCurrentStaff(null);
  };

  const updateStudentProfile: LabContextValue['updateStudentProfile'] = ({
    fullName,
    department,
    year,
    email,
  }) => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2) {
      return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, error: 'Please enter a valid college email address.' };
    }

    setStudents((prev) =>
      prev.map((stu) =>
        stu.id === currentStudent.id
          ? {
              ...stu,
              fullName: cleanName,
              initials: getInitials(cleanName),
              department: department.trim() || stu.department,
              year: year.trim() || stu.year,
              email: cleanEmail,
            }
          : stu
      )
    );
    setBookings((prev) =>
      prev.map((bk) =>
        bk.studentRoll === currentStudent.rollNumber
          ? { ...bk, studentName: cleanName }
          : bk
      )
    );
    showToast('Profile updated', 'success', 'Your student details have been saved.');
    return { ok: true };
  };

  const changeStudentPin: LabContextValue['changeStudentPin'] = (
    currentPin,
    newPin
  ) => {
    const cleanCurrent = currentPin.trim();
    const cleanNew = newPin.trim();

    if (currentStudent.pin && cleanCurrent !== currentStudent.pin) {
      return { ok: false, error: 'Current 4-digit PIN is incorrect.' };
    }
    if (!cleanNew) {
      if (settings.requirePinForLogin) {
        return {
          ok: false,
          error: 'A 4-digit PIN is required by current lab security policy.',
        };
      }
      setStudents((prev) =>
        prev.map((stu) =>
          stu.id === currentStudent.id ? { ...stu, pin: undefined } : stu
        )
      );
      showToast('PIN removed', 'info', 'You can now sign in with your Roll Number only.');
      return { ok: true };
    }
    if (!/^\d{4}$/.test(cleanNew)) {
      return { ok: false, error: 'New PIN must be exactly 4 numeric digits.' };
    }
    setStudents((prev) =>
      prev.map((stu) =>
        stu.id === currentStudent.id ? { ...stu, pin: cleanNew } : stu
      )
    );
    showToast('Security PIN updated', 'success', 'Use your new 4-digit PIN next time you sign in.');
    return { ok: true };
  };

  const createBooking: LabContextValue['createBooking'] = ({
    date,
    sectionId,
    slotId,
    reason,
    preferredSeat,
    requestedEquipment,
    teammates,
  }) => {
    const section = sections.find((s) => s.id === sectionId) || sections[0];
    const slot = timeSlots.find((t) => t.id === slotId) || timeSlots[0];
    const randomNum = Math.floor(4840 + Math.random() * 900);

    const takenSeats = new Set(
      bookings
        .filter(
          (b) =>
            b.date === date &&
            b.sectionId === section.id &&
            b.slotId === slot.id &&
            b.status !== 'Cancelled'
        )
        .map((b) => b.seatNumber.toUpperCase())
    );

    let seatNum = preferredSeat?.trim().toUpperCase() || '';
    if (!seatNum || takenSeats.has(seatNum)) {
      const availableNumbers: string[] = [];
      for (let i = 1; i <= section.totalSeats; i += 1) {
        const candidate = `${section.seatPrefix}-${String(i).padStart(2, '0')}`;
        if (!takenSeats.has(candidate)) {
          availableNumbers.push(candidate);
        }
      }
      seatNum =
        availableNumbers.length > 0
          ? availableNumbers[Math.floor(Math.random() * availableNumbers.length)]
          : `${section.seatPrefix}-${String(Math.floor(1 + Math.random() * section.totalSeats)).padStart(2, '0')}`;
    }

    const cleanedEquipment = requestedEquipment?.filter((item) => item.trim().length > 0);
    const cleanedTeammates = teammates?.trim() || undefined;

    const newBooking: Booking = {
      id: `bk-${Date.now()}`,
      refCode: `IL-2026-${randomNum}`,
      studentRoll: currentStudent.rollNumber,
      studentName: currentStudent.fullName,
      sectionId: section.id,
      sectionName: section.name,
      seatNumber: seatNum,
      date,
      displayDate: formatDisplayDate(date),
      slotId: slot.id,
      slotLabel: slot.label,
      reason: reason.trim(),
      status: 'Booked',
      checkInMethod: null,
      createdAt: 'Just now',
      requestedEquipment:
        cleanedEquipment && cleanedEquipment.length > 0 ? cleanedEquipment : undefined,
      teammates: cleanedTeammates,
    };

    setBookings((prev) => [newBooking, ...prev]);
    setLastCreatedBookingId(newBooking.id);

    setTimeSlots((prev) =>
      prev.map((t) =>
        t.id === slot.id
          ? {
              ...t,
              seatsLeftBySection: {
                ...t.seatsLeftBySection,
                [section.id]: Math.max(0, (t.seatsLeftBySection[section.id] ?? 5) - 1),
              },
            }
          : t
      )
    );

    setSections((prev) =>
      prev.map((sec) =>
        sec.id === section.id
          ? { ...sec, freeSeats: Math.max(0, sec.freeSeats - 1) }
          : sec
      )
    );

    setStudents((prev) =>
      prev.map((stu) =>
        stu.id === currentStudent.id
          ? { ...stu, totalBookings: stu.totalBookings + 1 }
          : stu
      )
    );

    showToast(
      'Seat reserved',
      'success',
      `${section.name} · Seat ${seatNum} (${newBooking.refCode})`
    );
    return newBooking;
  };

  const cancelBooking = (bookingId: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'Cancelled' } : b))
    );
    if (target && target.status === 'Booked') {
      setSections((prev) =>
        prev.map((sec) =>
          sec.id === target.sectionId
            ? { ...sec, freeSeats: Math.min(sec.totalSeats, sec.freeSeats + 1) }
            : sec
        )
      );
    }
    if (target) {
      showToast('Booking cancelled', 'info', `Released ${target.refCode} (${target.sectionName}).`);
    }
  };

  const rescheduleBooking = (
    bookingId: string,
    newDate: string,
    newSlotId: string,
    newReason?: string
  ) => {
    const slot = timeSlots.find((s) => s.id === newSlotId);
    if (!slot) return;
    const trimmedReason = newReason?.trim();
    const formatted = formatDisplayDate(newDate);
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              date: newDate,
              displayDate: formatted,
              slotId: slot.id,
              slotLabel: slot.label,
              reason: trimmedReason ? trimmedReason : b.reason,
              status: 'Booked',
            }
          : b
      )
    );
    showToast('Booking updated', 'success', `Moved to ${formatted} · ${slot.label}.`);
  };

  const updateBookingStatus: LabContextValue['updateBookingStatus'] = (
    bookingId,
    status,
    method = null,
    distanceMeters
  ) => {
    const target = bookings.find((b) => b.id === bookingId);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const todayLabel = getTodayDisplayDate();
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status,
              checkInMethod: method ?? b.checkInMethod,
              checkedInAt: status === 'Checked-in' ? `${todayLabel}, ${nowTime}` : b.checkedInAt,
              distanceMeters: distanceMeters ?? b.distanceMeters,
            }
          : b
      )
    );
    if (target && status === 'Checked-in') {
      showToast('Check-in recorded', 'success', `${target.studentName} · Seat ${target.seatNumber}`);
    } else if (target && status === 'No-show') {
      showToast('Marked as no-show', 'info', `${target.refCode} · ${target.studentName}`);
    }
  };

  const requestManualCheckIn: LabContextValue['requestManualCheckIn'] = (
    bookingId,
    reason,
    distanceMeters
  ) => {
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId ? { ...b, status: 'Manual Pending', notes: reason } : b
      )
    );

    const newReq: ManualCheckInRequest = {
      id: `req-${Date.now()}`,
      bookingRef: booking.refCode,
      studentRoll: booking.studentRoll,
      studentName: booking.studentName,
      sectionName: booking.sectionName,
      seatNumber: booking.seatNumber,
      slotLabel: booking.slotLabel,
      reason,
      requestedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      gpsDistanceMeters: distanceMeters,
      status: 'Pending',
    };
    setManualRequests((prev) => [newReq, ...prev]);
    showToast('Manual check-in requested', 'info', 'Sent to the Lab In-Charge verification desk.');
  };

  const addStudent: LabContextValue['addStudent'] = (student) => {
    const newStu: Student = {
      ...student,
      id: `stu-${Date.now()}`,
      initials: getInitials(student.fullName),
      registeredAt: getTodayDisplayDate(),
      totalBookings: 0,
      noShows: 0,
    };
    setStudents((prev) => [newStu, ...prev]);
    showToast('Student added', 'success', `${newStu.fullName} (${newStu.rollNumber})`);
  };

  const toggleStudentRestriction = (studentId: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId
          ? { ...s, status: s.status === 'Active' ? 'Restricted' : 'Active' }
          : s
      )
    );
  };

  const resetStudentPin = (studentId: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, pin: '0000' } : s))
    );
  };

  const updateSection = (sectionId: string, patch: Partial<LabSection>) => {
    setSections((prev) =>
      prev.map((sec) => (sec.id === sectionId ? { ...sec, ...patch } : sec))
    );
  };

  const addSection = (section: Omit<LabSection, 'id'>) => {
    const newSec: LabSection = {
      ...section,
      id: section.shortName.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now().toString().slice(-3),
    };
    setSections((prev) => [...prev, newSec]);
  };

  const setSectionStatus = (sectionId: string, status: SectionStatus) => {
    setSections((prev) =>
      prev.map((sec) => (sec.id === sectionId ? { ...sec, status } : sec))
    );
  };

  const toggleSlotEnabled = (slotId: string) => {
    setTimeSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const updateTimeSlot = (slotId: string, patch: Partial<TimeSlot>) => {
    setTimeSlots((prev) =>
      prev.map((s) => (s.id === slotId ? { ...s, ...patch } : s))
    );
  };

  const addTimeSlot = (slot: Omit<TimeSlot, 'id'>) => {
    setTimeSlots((prev) => [...prev, { ...slot, id: `slot-${Date.now()}` }]);
  };

  const updateSettings = (patch: Partial<LabSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    showToast('Settings saved', 'success', 'Lab policy changes are now active.');
  };

  const addNotice = (notice: Omit<LabNotice, 'id' | 'createdAt'>) => {
    setNotices((prev) => [
      { ...notice, id: `notice-${Date.now()}`, createdAt: getTodayDisplayDate() },
      ...prev,
    ]);
    showToast('Notice published', 'success', notice.title);
  };

  const toggleNoticeActive = (noticeId: string) => {
    setNotices((prev) =>
      prev.map((n) => (n.id === noticeId ? { ...n, active: !n.active } : n))
    );
  };

  const deleteNotice = (noticeId: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== noticeId));
    showToast('Notice removed', 'info');
  };

  const handleManualRequest = (requestId: string, decision: 'Approved' | 'Declined') => {
    const req = manualRequests.find((r) => r.id === requestId);
    setManualRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? { ...r, status: decision, handledBy: 'M. Venkatesh (Lab In-Charge)' }
          : r
      )
    );
    if (req) {
      const targetBooking = bookings.find((b) => b.refCode === req.bookingRef);
      if (targetBooking) {
        updateBookingStatus(
          targetBooking.id,
          decision === 'Approved' ? 'Checked-in' : 'Booked',
          decision === 'Approved' ? 'Manual' : null
        );
      }
    }
  };

  const createManualWalkInCheckIn: LabContextValue['createManualWalkInCheckIn'] = (
    bookingRefOrRoll,
    reason
  ) => {
    const q = bookingRefOrRoll.trim().toUpperCase();
    const target = bookings.find(
      (b) =>
        (b.refCode.toUpperCase() === q || b.studentRoll.toUpperCase() === q) &&
        (b.status === 'Booked' || b.status === 'Manual Pending')
    );

    if (!target) {
      return {
        ok: false,
        message: `No active pending booking found for "${q}". Check Reference ID or Roll Number.`,
      };
    }

    updateBookingStatus(target.id, 'Checked-in', 'Manual');

    const logEntry: ManualCheckInRequest = {
      id: `req-${Date.now()}`,
      bookingRef: target.refCode,
      studentRoll: target.studentRoll,
      studentName: target.studentName,
      sectionName: target.sectionName,
      seatNumber: target.seatNumber,
      slotLabel: target.slotLabel,
      reason: reason || 'Lab In-Charge Manual Desk Check-in',
      requestedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'Approved',
      handledBy: 'M. Venkatesh (Lab In-Charge)',
    };
    setManualRequests((prev) => [logEntry, ...prev]);

    return {
      ok: true,
      message: `${target.studentName} (${target.studentRoll}) checked into ${target.sectionName} · Seat ${target.seatNumber}.`,
    };
  };

  return (
    <LabContext.Provider
      value={{
        students,
        currentStudent,
        currentStaff,
        isStudentAuthenticated,
        isAdminAuthenticated,
        isInChargeAuthenticated,
        sections,
        timeSlots,
        bookings,
        notices,
        manualRequests,
        settings,
        lastCreatedBookingId,
        toasts,
        isLoading,
        showToast,
        dismissToast,
        registerStudent,
        loginStudent,
        logoutStudent,
        loginAdmin,
        logoutAdmin,
        updateStudentProfile,
        changeStudentPin,
        createBooking,
        cancelBooking,
        rescheduleBooking,
        updateBookingStatus,
        requestManualCheckIn,
        addStudent,
        toggleStudentRestriction,
        resetStudentPin,
        updateSection,
        addSection,
        setSectionStatus,
        toggleSlotEnabled,
        updateTimeSlot,
        addTimeSlot,
        updateSettings,
        addNotice,
        toggleNoticeActive,
        deleteNotice,
        handleManualRequest,
        createManualWalkInCheckIn,
      }}
    >
      {children}
    </LabContext.Provider>
  );
};

export function useLab() {
  const ctx = useContext(LabContext);
  if (!ctx) {
    throw new Error('useLab must be used within a LabProvider');
  }
  return ctx;
}
