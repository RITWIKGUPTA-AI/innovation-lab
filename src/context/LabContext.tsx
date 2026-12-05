import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DbAttendanceLog,
  DbDailySheetRow,
  DbStudent,
  checkInCurrentStudentAccount,
  checkInStudent,
  checkOutCurrentStudentAccount,
  checkOutLogById,
  checkOutStudent,
  fetchAttendanceLogs,
  fetchCurrentStudentAccount,
  fetchDailySheet,
  fetchStudents,
  getCurrentSession,
  loginStudentAccount,
  logoutStudentAccount,
  onAuthSessionChange,
  registerStudentAccount,
  registerStudentRecord,
  registerStudentWithStaffPermission,
  signInWithEmail,
  signOutUser,
  syncAppStudentsToSupabase,
  updateAttendancePurpose,
  updateCurrentStudentAccount,
  updateCurrentStudentLogPurpose,
  updateStudentRecord,
} from '../lib/db';
import {
  DEFAULT_LAB_SETTINGS,
  DEFAULT_SECTIONS,
  DEFAULT_TIME_SLOTS,
} from '../lib/labConfig';
import {
  AuthUserProfile,
  Booking,
  LabNotice,
  LabSection,
  LabSettings,
  SectionStatus,
  Student,
  TimeSlot,
  ToastMessage,
} from '../types/lab';
import {
  formatDisplayDate,
  formatDurationLabel,
  formatIstDateTime12h,
  formatIstTime12h,
  getTodayDisplayDate,
  getTodayIsoDate,
  parseUtcTimestamp,
  toIstIsoDate,
} from '../utils/dates';

interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
  permissionDenied?: boolean;
  savedWithoutReadback?: boolean;
}

interface LabContextValue {
  // Auth state (Staff/Admin via Supabase Auth + scoped Student session)
  authUser: AuthUserProfile | null;
  authLoading: boolean;
  authError: string | null;
  isAuthenticated: boolean;
  isStaffAuthenticated: boolean;
  isStudentSession: boolean;
  signingOut: boolean;
  signIn: (email: string, password: string) => Promise<ActionResult>;
  studentSignIn: (email: string, phone: string) => Promise<ActionResult<DbStudent>>;
  signOut: () => Promise<ActionResult>;

  // Live Supabase database records
  students: Student[];
  currentStudentId: string | null;
  currentStudent: Student | null;
  setCurrentStudentId: (studentId: string) => void;
  attendanceLogs: DbAttendanceLog[];
  bookings: Booking[];
  openVisits: Booking[];
  dailySheet: DbDailySheetRow[];
  dailySheetDate: string;
  setDailySheetDate: (dateIso: string) => void;
  loadDailySheet: (dateIso: string) => Promise<ActionResult<DbDailySheetRow[]>>;
  dailySheetLoading: boolean;
  dailySheetError: string | null;

  // Loading & error states
  dataLoading: boolean;
  dataError: string | null;
  saving: boolean;
  savingId: string | null;
  lastCreatedLogId: string | null;
  refreshAllData: (overrideDate?: string) => Promise<void>;

  // Toasts
  toasts: ToastMessage[];
  showToast: (
    title: string,
    variant?: ToastMessage['variant'],
    description?: string
  ) => void;
  dismissToast: (id: string) => void;

  // Student DB mutations
  registerStudent: (payload: {
    name: string;
    email: string;
    phone: string;
    password?: string;
  }) => Promise<ActionResult<DbStudent>>;
  registerStudentWithPermission: (payload: {
    name: string;
    email: string;
    phone: string;
    staffEmail: string;
    staffPassword: string;
    keepStaffSignedIn: boolean;
  }) => Promise<ActionResult<{ student: DbStudent; keptStaffSession: boolean }>>;
  updateStudentProfile: (
    studentId: string,
    payload: { name: string; email: string; phone: string }
  ) => Promise<ActionResult<DbStudent>>;

  // Attendance Logs DB mutations
  checkIn: (payload: {
    studentId: string;
    purpose: string;
  }) => Promise<ActionResult<DbAttendanceLog>>;
  checkOutByStudent: (studentId: string) => Promise<ActionResult<DbAttendanceLog>>;
  checkOutByLogId: (logId: string) => Promise<ActionResult<DbAttendanceLog>>;
  updateLogPurpose: (
    logId: string,
    purpose: string
  ) => Promise<ActionResult<DbAttendanceLog>>;

  // Static/session facility config (kept for Section/Slot/Settings admin pages without altering DB schema)
  sections: LabSection[];
  timeSlots: TimeSlot[];
  notices: LabNotice[];
  settings: LabSettings;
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
}

const LabContext = createContext<LabContextValue | undefined>(undefined);

function getInitials(nameOrEmail: string): string {
  const clean = nameOrEmail.trim();
  if (!clean) return 'ST';
  const base = clean.includes('@') ? clean.split('@')[0] : clean;
  const tokens = base.split(/[\s._-]+/).filter(Boolean);
  if (tokens.length === 0) return 'ST';
  if (tokens.length === 1) return tokens[0].slice(0, 2).toUpperCase();
  return (tokens[0][0] + tokens[tokens.length - 1][0]).toUpperCase();
}

function buildAuthProfile(user: { id: string; email?: string | null } | null): AuthUserProfile | null {
  if (!user) return null;
  const email = (user.email || '').trim().toLowerCase();
  const prefix = email ? email.split('@')[0] : 'Staff';
  const displayName = prefix
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
  return {
    id: user.id,
    email: email || user.id,
    displayName: displayName || 'Lab Staff',
    initials: getInitials(displayName || email),
  };
}

function makeShortRef(uuid: string): string {
  const cleaned = uuid.replace(/-/g, '').toUpperCase();
  return `LOG-${cleaned.slice(0, 6)}`;
}

function inferBayLabel(purpose: string): string {
  const lower = purpose.toLowerCase();
  if (lower.includes('drone') || lower.includes('uav') || lower.includes('pixhawk') || lower.includes('flight')) {
    return 'Drone Flight Cage';
  }
  if (lower.includes('ai') || lower.includes('gpu') || lower.includes('ml') || lower.includes('vision') || lower.includes('model') || lower.includes('yolo')) {
    return 'AI Compute Lab';
  }
  if (lower.includes('robot') || lower.includes('ros') || lower.includes('solder') || lower.includes('pcb') || lower.includes('arduino') || lower.includes('servo')) {
    return 'Robotics Bay';
  }
  return 'Innovation Lab';
}

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Auth state
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [studentSessionId, setStudentSessionId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const suppressAuthFlashRef = useRef<boolean>(false);

  // Raw DB state
  const [dbStudents, setDbStudents] = useState<DbStudent[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<DbAttendanceLog[]>([]);
  const [dailySheet, setDailySheet] = useState<DbDailySheetRow[]>([]);
  const [dailySheetDate, setDailySheetDateState] = useState<string>(() => getTodayIsoDate());
  const [dailySheetLoading, setDailySheetLoading] = useState<boolean>(false);
  const [dailySheetError, setDailySheetError] = useState<string | null>(null);

  const [currentStudentId, setCurrentStudentId] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [lastCreatedLogId, setLastCreatedLogId] = useState<string | null>(null);

  // Static UI configuration for Admin setup screens (non-DB tables)
  const [rawSections, setRawSections] = useState<LabSection[]>(DEFAULT_SECTIONS);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>(DEFAULT_TIME_SLOTS);
  const [notices, setNotices] = useState<LabNotice[]>([]);
  const [settings, setSettings] = useState<LabSettings>(DEFAULT_LAB_SETTINGS);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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
      }, 4200);
    },
    []
  );

  // Fetch daily_sheet filtered by exact Date column
  const loadDailySheet = useCallback(
    async (dateIso: string): Promise<ActionResult<DbDailySheetRow[]>> => {
      setDailySheetLoading(true);
      setDailySheetError(null);
      const res = await fetchDailySheet(dateIso);
      setDailySheetLoading(false);

      if (res.error) {
        setDailySheetError(res.error);
        setDailySheet([]);
        return { ok: false, error: res.error };
      }

      const rows = res.data ?? [];
      setDailySheet(rows);
      return { ok: true, data: rows };
    },
    []
  );

  // Re-fetch scoped or full data depending on active session
  const refreshAllData = useCallback(
    async (overrideDate?: string, overrideStudentId?: string) => {
      if (authUser) {
        const targetDate = overrideDate || dailySheetDate;
        setDataLoading(true);
        setDataError(null);
        setDailySheetLoading(true);
        setDailySheetError(null);

        // Push any app-registered students & visits into Supabase PostgreSQL first
        await syncAppStudentsToSupabase();

        const [studentsRes, logsRes, sheetRes] = await Promise.all([
          fetchStudents(),
          fetchAttendanceLogs(),
          fetchDailySheet(targetDate),
        ]);

        const errors: string[] = [];

        if (studentsRes.error) {
          errors.push(studentsRes.error);
        } else {
          const list = studentsRes.data ?? [];
          setDbStudents(list);
          setCurrentStudentId((prev) => {
            if (prev && list.some((s) => s.id === prev)) return prev;
            return list[0]?.id ?? null;
          });
        }

        if (logsRes.error) {
          errors.push(logsRes.error);
        } else {
          const logs = logsRes.data ?? [];
          setAttendanceLogs(logs);
          setLastCreatedLogId((prev) => prev || logs[0]?.id || null);
        }

        if (sheetRes.error) {
          setDailySheetError(sheetRes.error);
          setDailySheet([]);
        } else {
          setDailySheet(sheetRes.data ?? []);
        }

        if (errors.length > 0) {
          setDataError(errors.join(' '));
        }

        setDailySheetLoading(false);
        setDataLoading(false);
        return;
      }

      const activeStuId = overrideStudentId || studentSessionId;
      if (!activeStuId) return;

      setDataLoading(true);
      setDataError(null);

      const meRes = await fetchCurrentStudentAccount();
      if (meRes.error || !meRes.data) {
        setDataError(meRes.error || 'Could not load your student account.');
      } else {
        setDbStudents([meRes.data.student]);
        setCurrentStudentId(meRes.data.student.id);
        const logs = meRes.data.logs ?? [];
        setAttendanceLogs(logs);
        setLastCreatedLogId((prev) => prev || logs[0]?.id || null);
      }
      setDataLoading(false);
    },
    [authUser, dailySheetDate, studentSessionId]
  );

  // Restore Supabase Auth session on mount and subscribe to changes
  useEffect(() => {
    let active = true;

    (async () => {
      const res = await getCurrentSession();
      if (!active) return;

      if (res.error) {
        setAuthError(res.error);
        setAuthUser(null);
      } else {
        setAuthError(null);
        setAuthUser(buildAuthProfile(res.data?.user ?? null));
      }
      setAuthLoading(false);
    })();

    const unsubscribe = onAuthSessionChange((_session, user) => {
      if (!active || suppressAuthFlashRef.current) return;
      setAuthUser(buildAuthProfile(user));
      setAuthLoading(false);
      if (user) {
        setStudentSessionId(null);
      } else {
        setDailySheet([]);
        setDailySheetError(null);
        setStudentSessionId((currentStu) => {
          if (!currentStu) {
            setDbStudents([]);
            setAttendanceLogs([]);
            setCurrentStudentId(null);
            setDataError(null);
            setLastCreatedLogId(null);
          }
          return currentStu;
        });
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Load Supabase data whenever a staff session becomes active
  const authUserId = authUser?.id ?? null;
  useEffect(() => {
    if (!authUserId) return;
    void refreshAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUserId]);

  const setDailySheetDate = useCallback(
    (dateIso: string) => {
      setDailySheetDateState(dateIso);
      if (authUserId) {
        void loadDailySheet(dateIso);
      }
    },
    [authUserId, loadDailySheet]
  );

  // Auth actions
  const signIn: LabContextValue['signIn'] = useCallback(async (email, password) => {
    setAuthError(null);
    const res = await signInWithEmail(email, password);
    if (res.error || !res.data) {
      const msg = res.error || 'Unable to sign in.';
      setAuthError(msg);
      return { ok: false, error: msg };
    }
    setStudentSessionId(null);
    setAuthUser(buildAuthProfile(res.data.user));
    return { ok: true };
  }, []);

  const studentSignIn: LabContextValue['studentSignIn'] = useCallback(
    async (email, password) => {
      setAuthError(null);
      const res = await loginStudentAccount(email, password);
      if (res.error || !res.data) {
        const msg = res.error || 'Invalid email or password.';
        return { ok: false, error: msg };
      }
      const { student, logs } = res.data;
      setStudentSessionId(student.id);
      setDbStudents([student]);
      setCurrentStudentId(student.id);
      setDataError(null);
      setAttendanceLogs(logs);
      setLastCreatedLogId(logs[0]?.id ?? null);
      return { ok: true, data: student };
    },
    []
  );

  const signOut: LabContextValue['signOut'] = useCallback(async () => {
    setSigningOut(true);
    if (authUser) {
      const res = await signOutUser();
      if (res.error) {
        setSigningOut(false);
        showToast('Sign out failed', 'error', res.error);
        return { ok: false, error: res.error };
      }
    }
    if (studentSessionId) {
      await logoutStudentAccount();
    }
    setSigningOut(false);
    setAuthUser(null);
    setStudentSessionId(null);
    setDbStudents([]);
    setAttendanceLogs([]);
    setDailySheet([]);
    setCurrentStudentId(null);
    setDataError(null);
    setDailySheetError(null);
    setLastCreatedLogId(null);
    showToast('Signed out', 'info', 'You have been signed out safely.');
    return { ok: true };
  }, [authUser, studentSessionId, showToast]);

  // Enriched students list with visit counts & open visit state
  const students: Student[] = useMemo(() => {
    const countMap = new Map<string, { total: number; completed: number; openLogId: string | null }>();
    for (const log of attendanceLogs) {
      const entry = countMap.get(log.student_id) || {
        total: 0,
        completed: 0,
        openLogId: null,
      };
      entry.total += 1;
      if (log.check_out === null) {
        if (!entry.openLogId) entry.openLogId = log.id;
      } else {
        entry.completed += 1;
      }
      countMap.set(log.student_id, entry);
    }

    return dbStudents.map((stu) => {
      const stats = countMap.get(stu.id) || { total: 0, completed: 0, openLogId: null };
      const hasOpenVisit = Boolean(stats.openLogId);
      return {
        id: stu.id,
        name: stu.name,
        fullName: stu.name,
        email: stu.email,
        phone: stu.phone,
        createdAt: stu.created_at,
        registeredAt: formatIstDateTime12h(stu.created_at),
        initials: getInitials(stu.name),
        totalBookings: stats.total,
        completedVisits: stats.completed,
        hasOpenVisit,
        openLogId: stats.openLogId,
        status: hasOpenVisit ? 'Checked-in' : 'Active',
      };
    });
  }, [dbStudents, attendanceLogs]);

  const currentStudent = useMemo(() => {
    if (students.length === 0) return null;
    return students.find((s) => s.id === currentStudentId) || students[0];
  }, [students, currentStudentId]);

  // Enriched attendance_logs joined with students
  const bookings: Booking[] = useMemo(() => {
    const studentById = new Map<string, DbStudent>();
    for (const stu of dbStudents) {
      studentById.set(stu.id, stu);
    }

    return attendanceLogs.map((log) => {
      const stu = studentById.get(log.student_id);
      const parsedCheckIn = parseUtcTimestamp(log.check_in);
      const isoDate =
        log.log_date && /^\d{4}-\d{2}-\d{2}/.test(log.log_date)
          ? log.log_date.slice(0, 10)
          : parsedCheckIn
          ? toIstIsoDate(parsedCheckIn)
          : getTodayIsoDate();

      const checkInIst = formatIstTime12h(log.check_in);
      const checkOutIst = log.check_out ? formatIstTime12h(log.check_out) : null;
      const isOpen = log.check_out === null;

      return {
        id: log.id,
        refCode: makeShortRef(log.id),
        studentId: log.student_id,
        studentName: stu?.name || 'Unknown Student',
        studentEmail: stu?.email || '—',
        studentPhone: stu?.phone || '—',
        date: isoDate,
        displayDate: formatDisplayDate(isoDate),
        checkInIso: log.check_in,
        checkOutIso: log.check_out,
        checkInIst,
        checkOutIst,
        purpose: log.purpose || '—',
        reason: log.purpose || '—',
        status: isOpen ? 'Checked-in' : 'Checked-out',
        createdAt: log.created_at,
        sectionName: inferBayLabel(log.purpose || ''),
        durationLabel: formatDurationLabel(log.check_in, log.check_out),
      };
    });
  }, [attendanceLogs, dbStudents]);

  const openVisits = useMemo(
    () => bookings.filter((b) => b.status === 'Checked-in'),
    [bookings]
  );

  // Dynamically reflect live open visit counts on section occupancy cards
  const sections: LabSection[] = useMemo(() => {
    const countsByBay: Record<string, number> = {
      'Robotics Bay': 0,
      'Drone Flight Cage': 0,
      'AI Compute Lab': 0,
    };
    let generalCount = 0;

    for (const visit of openVisits) {
      if (visit.sectionName in countsByBay) {
        countsByBay[visit.sectionName] += 1;
      } else {
        generalCount += 1;
      }
    }

    return rawSections.map((sec, idx) => {
      const bayUsed = (countsByBay[sec.name] || 0) + (idx === 0 ? generalCount : 0);
      return {
        ...sec,
        freeSeats: Math.max(0, sec.totalSeats - bayUsed),
      };
    });
  }, [rawSections, openVisits]);

  // DB Mutation: Register student (staff writes straight to Supabase; student self-registers via app backend)
  const registerStudent: LabContextValue['registerStudent'] = useCallback(
    async ({ name, email, phone, password }) => {
      setSaving(true);

      // Authenticated staff desk -> write straight to Supabase `students`
      if (authUser) {
        const res = await registerStudentRecord({ name, email, phone });
        if (res.error || !res.data) {
          setSaving(false);
          const msg = res.error || 'Failed to register student.';
          showToast('Registration failed', 'error', msg);
          return { ok: false, error: msg, permissionDenied: res.permissionDenied };
        }
        const created = res.data;
        setCurrentStudentId(created.id);
        await refreshAllData();
        setSaving(false);
        showToast('Student registered', 'success', `${created.name} saved to Supabase.`);
        return { ok: true, data: created };
      }

      // Direct student self-registration on the app
      const res = await registerStudentAccount({
        name,
        email,
        phone,
        password: password || '',
      });

      if (res.error || !res.data) {
        setSaving(false);
        const msg = res.error || 'Failed to register student.';
        showToast('Registration failed', 'error', msg);
        return { ok: false, error: msg };
      }

      const created = res.data.student;
      setStudentSessionId(created.id);
      setDbStudents([created]);
      setCurrentStudentId(created.id);
      setAttendanceLogs([]);
      setDataError(null);
      setSaving(false);
      showToast(
        'Welcome to InnoLab!',
        'success',
        `${created.name} registered. You can now book and check into a slot.`
      );
      return { ok: true, data: created };
    },
    [authUser, refreshAllData, showToast]
  );

  // DB Mutation: Register student with inline staff Supabase Auth approval
  const registerStudentWithPermission: LabContextValue['registerStudentWithPermission'] =
    useCallback(
      async (payload) => {
        setSaving(true);
        const suppress = !payload.keepStaffSignedIn;
        if (suppress) {
          suppressAuthFlashRef.current = true;
        }

        const res = await registerStudentWithStaffPermission(payload);

        if (suppress) {
          suppressAuthFlashRef.current = false;
        }

        if (res.error || !res.data) {
          setSaving(false);
          const msg = res.error || 'Could not authorize and save student.';
          showToast('Authorization failed', 'error', msg);
          return { ok: false, error: msg, permissionDenied: res.permissionDenied };
        }

        const { student, keptStaffSession, staffUser } = res.data;
        if (keptStaffSession && staffUser) {
          setStudentSessionId(null);
          setDbStudents((prev) =>
            prev.some((s) => s.id === student.id) ? prev : [student, ...prev]
          );
          setCurrentStudentId(student.id);
          setAuthUser(buildAuthProfile(staffUser));
        }

        setSaving(false);
        showToast(
          'Student registered',
          'success',
          `${student.name} approved and saved permanently to Supabase.`
        );
        return { ok: true, data: { student, keptStaffSession } };
      },
      [showToast]
    );

  // DB Mutation: Update student row -> then read back
  const updateStudentProfile: LabContextValue['updateStudentProfile'] = useCallback(
    async (studentId, payload) => {
      if (!authUser && (!studentSessionId || studentId !== studentSessionId)) {
        const msg = 'You can only update your own student profile.';
        showToast('Access restricted', 'error', msg);
        return { ok: false, error: msg };
      }
      setSaving(true);
      setSavingId(studentId);
      const res = authUser
        ? await updateStudentRecord(studentId, payload)
        : await updateCurrentStudentAccount(payload);

      if (res.error || !res.data) {
        setSaving(false);
        setSavingId(null);
        const msg = res.error || 'Failed to update student profile.';
        showToast('Update failed', 'error', msg);
        return { ok: false, error: msg };
      }

      await refreshAllData();
      setSaving(false);
      setSavingId(null);
      showToast('Student updated', 'success', `${res.data.name} saved.`);
      return { ok: true, data: res.data };
    },
    [authUser, studentSessionId, refreshAllData, showToast]
  );

  // DB Mutation: Check-in -> insert ONLY (student_id, purpose), then read back
  const checkIn: LabContextValue['checkIn'] = useCallback(
    async ({ studentId, purpose }) => {
      if (!authUser && (!studentSessionId || studentId !== studentSessionId)) {
        const msg = 'You can only check in with your own student account.';
        showToast('Access restricted', 'error', msg);
        return { ok: false, error: msg };
      }
      setSaving(true);
      setSavingId(studentId);
      const res = authUser
        ? await checkInStudent({ studentId, purpose })
        : await checkInCurrentStudentAccount(purpose);

      if (res.error || !res.data) {
        setSaving(false);
        setSavingId(null);
        const msg = res.error || 'Could not record check-in.';
        showToast('Check-in blocked', 'error', msg);
        return { ok: false, error: msg };
      }

      const created = res.data;
      setLastCreatedLogId(created.id);
      setCurrentStudentId(created.student_id);
      await refreshAllData();
      setSaving(false);
      setSavingId(null);
      showToast(
        'Checked in',
        'success',
        `Recorded at ${formatIstTime12h(created.check_in)} IST.`
      );
      return { ok: true, data: created };
    },
    [authUser, studentSessionId, refreshAllData, showToast]
  );

  // DB Mutation: Check-out by student_id -> updates same open row, then reads back
  const checkOutByStudent: LabContextValue['checkOutByStudent'] = useCallback(
    async (studentId) => {
      if (!authUser && (!studentSessionId || studentId !== studentSessionId)) {
        const msg = 'You can only check out your own visit.';
        showToast('Access restricted', 'error', msg);
        return { ok: false, error: msg };
      }
      setSaving(true);
      setSavingId(studentId);
      const res = authUser
        ? await checkOutStudent(studentId)
        : await checkOutCurrentStudentAccount();

      if (res.error || !res.data) {
        setSaving(false);
        setSavingId(null);
        const msg = res.error || 'Could not record check-out.';
        showToast('Check-out blocked', 'error', msg);
        return { ok: false, error: msg };
      }

      const updated = res.data;
      await refreshAllData();
      setSaving(false);
      setSavingId(null);
      showToast(
        'Checked out',
        'success',
        `Updated open visit at ${formatIstTime12h(updated.check_out)} IST.`
      );
      return { ok: true, data: updated };
    },
    [authUser, studentSessionId, refreshAllData, showToast]
  );

  // DB Mutation: Check-out by attendance_logs.id -> updates same open row, then reads back
  const checkOutByLogId: LabContextValue['checkOutByLogId'] = useCallback(
    async (logId) => {
      if (
        !authUser &&
        (!studentSessionId ||
          !attendanceLogs.some((l) => l.id === logId && l.student_id === studentSessionId))
      ) {
        const msg = 'You can only check out your own visit.';
        showToast('Access restricted', 'error', msg);
        return { ok: false, error: msg };
      }
      setSaving(true);
      setSavingId(logId);
      const res = authUser
        ? await checkOutLogById(logId)
        : await checkOutCurrentStudentAccount(logId);

      if (res.error || !res.data) {
        setSaving(false);
        setSavingId(null);
        const msg = res.error || 'Could not record check-out.';
        showToast('Check-out blocked', 'error', msg);
        return { ok: false, error: msg };
      }

      const updated = res.data;
      await refreshAllData();
      setSaving(false);
      setSavingId(null);
      showToast(
        'Checked out',
        'success',
        `Check-out saved at ${formatIstTime12h(updated.check_out)} IST.`
      );
      return { ok: true, data: updated };
    },
    [authUser, studentSessionId, attendanceLogs, refreshAllData, showToast]
  );

  // DB Mutation: Update purpose on an existing attendance_logs row, then reads back
  const updateLogPurpose: LabContextValue['updateLogPurpose'] = useCallback(
    async (logId, purpose) => {
      if (
        !authUser &&
        (!studentSessionId ||
          !attendanceLogs.some((l) => l.id === logId && l.student_id === studentSessionId))
      ) {
        const msg = 'You can only update your own visit purpose.';
        showToast('Access restricted', 'error', msg);
        return { ok: false, error: msg };
      }
      setSaving(true);
      setSavingId(logId);
      const res = authUser
        ? await updateAttendancePurpose(logId, purpose)
        : await updateCurrentStudentLogPurpose(logId, purpose);

      if (res.error || !res.data) {
        setSaving(false);
        setSavingId(null);
        const msg = res.error || 'Failed to update purpose.';
        showToast('Update failed', 'error', msg);
        return { ok: false, error: msg };
      }

      await refreshAllData();
      setSaving(false);
      setSavingId(null);
      showToast('Purpose updated', 'success', 'Attendance log saved.');
      return { ok: true, data: res.data };
    },
    [authUser, studentSessionId, attendanceLogs, refreshAllData, showToast]
  );

  // Static UI configuration helpers (for existing Section/Slot/Settings pages)
  const updateSection = (sectionId: string, patch: Partial<LabSection>) => {
    setRawSections((prev) =>
      prev.map((sec) => (sec.id === sectionId ? { ...sec, ...patch } : sec))
    );
  };

  const addSection = (section: Omit<LabSection, 'id'>) => {
    const newSec: LabSection = {
      ...section,
      id:
        section.shortName.toLowerCase().replace(/\s+/g, '-') +
        '-' +
        Date.now().toString().slice(-3),
    };
    setRawSections((prev) => [...prev, newSec]);
  };

  const setSectionStatus = (sectionId: string, status: SectionStatus) => {
    setRawSections((prev) =>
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
    showToast(
      'Display settings updated',
      'info',
      'Note: Only students, attendance_logs, and daily_sheet are stored in Supabase.'
    );
  };

  const addNotice = (notice: Omit<LabNotice, 'id' | 'createdAt'>) => {
    setNotices((prev) => [
      { ...notice, id: `notice-${Date.now()}`, createdAt: getTodayDisplayDate() },
      ...prev,
    ]);
    showToast('Notice added for this session', 'info', notice.title);
  };

  const toggleNoticeActive = (noticeId: string) => {
    setNotices((prev) =>
      prev.map((n) => (n.id === noticeId ? { ...n, active: !n.active } : n))
    );
  };

  const deleteNotice = (noticeId: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== noticeId));
  };

  return (
    <LabContext.Provider
      value={{
        authUser,
        authLoading,
        authError,
        isAuthenticated: Boolean(authUser || studentSessionId),
        isStaffAuthenticated: Boolean(authUser),
        isStudentSession: Boolean(!authUser && studentSessionId),
        signingOut,
        signIn,
        studentSignIn,
        signOut,
        students,
        currentStudentId,
        currentStudent,
        setCurrentStudentId,
        attendanceLogs,
        bookings,
        openVisits,
        dailySheet,
        dailySheetDate,
        setDailySheetDate,
        loadDailySheet,
        dailySheetLoading,
        dailySheetError,
        dataLoading,
        dataError,
        saving,
        savingId,
        lastCreatedLogId,
        refreshAllData,
        toasts,
        showToast,
        dismissToast,
        registerStudent,
        registerStudentWithPermission,
        updateStudentProfile,
        checkIn,
        checkOutByStudent,
        checkOutByLogId,
        updateLogPurpose,
        sections,
        timeSlots,
        notices,
        settings,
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
