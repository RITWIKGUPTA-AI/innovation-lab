import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import {
  CheckInOptions,
  DbAttendanceLog,
  DbDailySheetRow,
  DbStudent,
  GeoReading,
  addNoticeDoc,
  checkInCurrentStudentAccount,
  checkInStudent,
  checkOutCurrentStudentAccount,
  checkOutLogById,
  checkOutStudent,
  deleteNoticeDoc,
  fetchAttendanceLogs,
  fetchCurrentStudentAccount,
  fetchDailySheet,
  fetchLabConfig,
  fetchStaffProfile,
  fetchStudents,
  getCurrentSession,
  loginStudentAccount,
  logoutStudentAccount,
  onAuthSessionChange,
  registerStudentAccount,
  registerStudentRecord,
  registerStudentWithStaffPermission,
  saveLabLocationConfigDoc,
  saveLabSettingsDoc,
  saveSectionDoc,
  saveTimeSlotDoc,
  seedStaffDefaultsIfEmpty,
  sendPasswordReset,
  signInStaffWithGoogle,
  signInStudentWithGoogle,
  signInWithEmail,
  signOutUser,
  toggleNoticeDoc,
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
  redirecting?: boolean;
}

interface LabContextValue {
  // Auth state (Staff/Admin & Student via Firebase Auth)
  authUser: AuthUserProfile | null;
  authLoading: boolean;
  authError: string | null;
  isAuthenticated: boolean;
  isStaffAuthenticated: boolean;
  isStudentSession: boolean;
  signingOut: boolean;
  signIn: (email: string, password: string) => Promise<ActionResult>;
  signInWithGoogle: (options?: { forceRedirect?: boolean }) => Promise<ActionResult>;
  studentSignIn: (email: string, password: string) => Promise<ActionResult<DbStudent>>;
  studentSignInWithGoogle: (payload?: {
    phone?: string;
    name?: string;
  }) => Promise<
    ActionResult<{
      student?: DbStudent;
      needsPhoneCompletion?: boolean;
      googleProfile?: { uid: string; name: string; email: string };
    }>
  >;
  requestPasswordReset: (email: string) => Promise<ActionResult>;
  signOut: () => Promise<ActionResult>;

  // Live Firestore database records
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
  checkIn: (
    payload: {
      studentId: string;
      purpose: string;
    } & CheckInOptions
  ) => Promise<ActionResult<DbAttendanceLog>>;
  checkOutByStudent: (studentId: string) => Promise<ActionResult<DbAttendanceLog>>;
  checkOutByLogId: (logId: string) => Promise<ActionResult<DbAttendanceLog>>;
  updateLogPurpose: (
    logId: string,
    purpose: string
  ) => Promise<ActionResult<DbAttendanceLog>>;

  // Firestore-backed facility configuration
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
  updateSettings: (patch: Partial<LabSettings>) => Promise<ActionResult>;
  updateLabLocation: (payload: {
    latitude: number;
    longitude: number;
    geofenceRadiusMeters: number;
  }) => Promise<ActionResult>;
  addNotice: (notice: Omit<LabNotice, 'id' | 'createdAt'>) => void;
  toggleNoticeActive: (noticeId: string) => void;
  deleteNotice: (noticeId: string) => void;
}

export type { GeoReading };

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

function buildAuthProfile(
  user: { uid: string; email?: string | null; displayName?: string | null } | null
): AuthUserProfile | null {
  if (!user) return null;
  const email = (user.email || '').trim().toLowerCase();
  const prefix = email ? email.split('@')[0] : 'Staff';
  const fallbackName = prefix
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
  const displayName =
    user.displayName && user.displayName.trim() ? user.displayName.trim() : fallbackName;
  return {
    id: user.uid,
    email: email || user.uid,
    displayName: displayName || 'Lab Staff',
    initials: getInitials(displayName || email),
  };
}

function makeShortRef(docId: string): string {
  const cleaned = docId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `LOG-${cleaned.slice(0, 6)}`;
}

function inferBayLabel(purpose: string): string {
  const lower = purpose.toLowerCase();
  if (
    lower.includes('drone') ||
    lower.includes('uav') ||
    lower.includes('pixhawk') ||
    lower.includes('flight')
  ) {
    return 'Drone Flight Cage';
  }
  if (
    lower.includes('ai') ||
    lower.includes('gpu') ||
    lower.includes('ml') ||
    lower.includes('vision') ||
    lower.includes('model') ||
    lower.includes('yolo')
  ) {
    return 'AI Compute Lab';
  }
  if (
    lower.includes('robot') ||
    lower.includes('ros') ||
    lower.includes('solder') ||
    lower.includes('pcb') ||
    lower.includes('arduino') ||
    lower.includes('servo')
  ) {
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
  const [dailySheetDate, setDailySheetDateState] = useState<string>(() =>
    getTodayIsoDate()
  );
  const [dailySheetLoading, setDailySheetLoading] = useState<boolean>(false);
  const [dailySheetError, setDailySheetError] = useState<string | null>(null);

  const [currentStudentId, setCurrentStudentId] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [lastCreatedLogId, setLastCreatedLogId] = useState<string | null>(null);

  // Firestore-backed configuration for bays, slots, notices, and settings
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

  const applyPersistedConfig = useCallback(
    (cfg: {
      settings: LabSettings | null;
      sections: LabSection[] | null;
      timeSlots: TimeSlot[] | null;
      notices: LabNotice[];
    }) => {
      if (cfg.settings) setSettings(cfg.settings);
      if (cfg.sections && cfg.sections.length > 0) setRawSections(cfg.sections);
      if (cfg.timeSlots && cfg.timeSlots.length > 0) setTimeSlots(cfg.timeSlots);
      setNotices(cfg.notices ?? []);
    },
    []
  );

  // Fetch daily sheet filtered by exact logDate (YYYY-MM-DD in IST)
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

  // Re-fetch scoped or full data depending on active Firebase session
  const refreshAllData = useCallback(
    async (overrideDate?: string, overrideStudentId?: string) => {
      if (authUser) {
        const targetDate = overrideDate || dailySheetDate;
        setDataLoading(true);
        setDataError(null);
        setDailySheetLoading(true);
        setDailySheetError(null);

        await seedStaffDefaultsIfEmpty();

        const [studentsRes, logsRes, sheetRes, configRes] = await Promise.all([
          fetchStudents(),
          fetchAttendanceLogs(),
          fetchDailySheet(targetDate),
          fetchLabConfig(true),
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

        if (configRes.data) {
          applyPersistedConfig(configRes.data);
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

      const [meRes, configRes] = await Promise.all([
        fetchCurrentStudentAccount(),
        fetchLabConfig(),
      ]);

      if (meRes.error || !meRes.data) {
        setDataError(meRes.error || 'Could not load your student account.');
      } else {
        setDbStudents([meRes.data.student]);
        setCurrentStudentId(meRes.data.student.id);
        const logs = meRes.data.logs ?? [];
        setAttendanceLogs(logs);
        setLastCreatedLogId((prev) => prev || logs[0]?.id || null);
      }

      if (configRes.data) {
        applyPersistedConfig(configRes.data);
      }

      setDataLoading(false);
    },
    [authUser, dailySheetDate, studentSessionId, applyPersistedConfig]
  );

  // Restore Firebase Auth session on mount and subscribe to changes;
  // resolve staff/{uid} vs users/{uid} BEFORE clearing authLoading to prevent login-screen flicker
  useEffect(() => {
    let active = true;

    const resolveAuthenticatedUser = async (
      user: User | null,
      redirectPortal?: 'staff' | 'student' | null
    ) => {
      if (!active) return;

      if (!user) {
        setAuthUser(null);
        setStudentSessionId(null);
        setDbStudents([]);
        setAttendanceLogs([]);
        setDailySheet([]);
        setCurrentStudentId(null);
        setDataError(null);
        setDailySheetError(null);
        setLastCreatedLogId(null);
        setRawSections(DEFAULT_SECTIONS);
        setTimeSlots(DEFAULT_TIME_SLOTS);
        setNotices([]);
        setSettings(DEFAULT_LAB_SETTINGS);
        setAuthLoading(false);
        return;
      }

      const staffRes = await fetchStaffProfile(user.uid, user);
      if (!active) return;

      if (staffRes.data) {
        setStudentSessionId(null);
        setAuthUser(
          buildAuthProfile({
            uid: user.uid,
            email: user.email,
            displayName: staffRes.data.name,
          })
        );
        setAuthError(null);
        setAuthLoading(false);
        return;
      }

      if (redirectPortal === 'staff') {
        await signOutUser();
        if (!active) return;
        setAuthUser(null);
        setStudentSessionId(null);
        setAuthError(
          'This Google account does not have staff or admin access. Students should use the Student Login page.'
        );
        setAuthLoading(false);
        return;
      }

      // Not staff -> verify student profile exists and is active
      const stuRes = await fetchCurrentStudentAccount();
      if (!active) return;

      if (stuRes.error || !stuRes.data) {
        setAuthUser(null);
        setStudentSessionId(null);
        setDbStudents([]);
        setAttendanceLogs([]);
        setAuthLoading(false);
        return;
      }

      setAuthUser(null);
      setStudentSessionId(stuRes.data.student.id);
      setDbStudents([stuRes.data.student]);
      setCurrentStudentId(stuRes.data.student.id);
      setAttendanceLogs(stuRes.data.logs ?? []);
      setLastCreatedLogId((prev) => prev || stuRes.data?.logs[0]?.id || null);
      setDataError(null);

      const cfgRes = await fetchLabConfig();
      if (active && cfgRes.data) {
        applyPersistedConfig(cfgRes.data);
      }

      if (active) {
        setAuthLoading(false);
      }
    };

    (async () => {
      const res = await getCurrentSession();
      if (!active) return;

      if (res.error) {
        setAuthError(res.error);
        setAuthUser(null);
        setStudentSessionId(null);
        setAuthLoading(false);
        return;
      }

      await resolveAuthenticatedUser(res.data?.user ?? null, res.data?.redirectPortal ?? null);
    })();

    const unsubscribe = onAuthSessionChange((_session, user) => {
      if (!active || suppressAuthFlashRef.current) return;
      void resolveAuthenticatedUser(user);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [applyPersistedConfig]);

  // Load full staff Firestore data whenever a staff session becomes active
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
    suppressAuthFlashRef.current = true;
    const res = await signInWithEmail(email, password);
    if (res.error || !res.data) {
      suppressAuthFlashRef.current = false;
      const msg = res.error || 'Unable to sign in.';
      setAuthError(msg);
      return { ok: false, error: msg };
    }
    setStudentSessionId(null);
    setAuthUser(
      buildAuthProfile({
        uid: res.data.user.uid,
        email: res.data.user.email,
        displayName: res.data.staffProfile.name,
      })
    );
    suppressAuthFlashRef.current = false;
    return { ok: true };
  }, []);

  const signInWithGoogle: LabContextValue['signInWithGoogle'] = useCallback(
    async (options) => {
      setAuthError(null);
      suppressAuthFlashRef.current = true;
      const res = await signInStaffWithGoogle(options);
      if (res.redirecting) {
        suppressAuthFlashRef.current = false;
        return { ok: true, redirecting: true };
      }
      if (res.error || !res.data) {
        suppressAuthFlashRef.current = false;
        const msg = res.error || 'Unable to sign in with Google.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      setStudentSessionId(null);
      setAuthUser(
        buildAuthProfile({
          uid: res.data.user.uid,
          email: res.data.user.email,
          displayName: res.data.staffProfile.name,
        })
      );
      suppressAuthFlashRef.current = false;
      return { ok: true };
    },
    []
  );

  const studentSignIn: LabContextValue['studentSignIn'] = useCallback(
    async (email, password) => {
      setAuthError(null);
      suppressAuthFlashRef.current = true;
      const res = await loginStudentAccount(email, password);
      if (res.error || !res.data) {
        suppressAuthFlashRef.current = false;
        const msg = res.error || 'Invalid email or password.';
        return { ok: false, error: msg };
      }
      const { student, logs } = res.data;
      setAuthUser(null);
      setStudentSessionId(student.id);
      setDbStudents([student]);
      setCurrentStudentId(student.id);
      setDataError(null);
      setAttendanceLogs(logs);
      setLastCreatedLogId(logs[0]?.id ?? null);
      suppressAuthFlashRef.current = false;

      const cfgRes = await fetchLabConfig(false);
      if (cfgRes.data) {
        applyPersistedConfig(cfgRes.data);
      }
      return { ok: true, data: student };
    },
    [applyPersistedConfig]
  );

  const studentSignInWithGoogle: LabContextValue['studentSignInWithGoogle'] = useCallback(
    async (payload) => {
      setAuthError(null);
      suppressAuthFlashRef.current = true;
      const res = await signInStudentWithGoogle(payload);
      if (res.redirecting) {
        suppressAuthFlashRef.current = false;
        return { ok: true, redirecting: true };
      }
      if (res.error || !res.data) {
        suppressAuthFlashRef.current = false;
        return { ok: false, error: res.error || 'Google sign-in failed.' };
      }
      if (res.data.needsPhoneCompletion) {
        suppressAuthFlashRef.current = false;
        return {
          ok: true,
          data: {
            needsPhoneCompletion: true,
            googleProfile: res.data.googleProfile,
          },
        };
      }
      const student = res.data.student;
      const logs = res.data.logs ?? [];
      if (!student) {
        suppressAuthFlashRef.current = false;
        return { ok: false, error: 'Could not load student profile.' };
      }
      setAuthUser(null);
      setStudentSessionId(student.id);
      setDbStudents([student]);
      setCurrentStudentId(student.id);
      setDataError(null);
      setAttendanceLogs(logs);
      setLastCreatedLogId(logs[0]?.id ?? null);
      suppressAuthFlashRef.current = false;

      const cfgRes = await fetchLabConfig(false);
      if (cfgRes.data) {
        applyPersistedConfig(cfgRes.data);
      }
      return { ok: true, data: { student } };
    },
    [applyPersistedConfig]
  );

  const requestPasswordReset: LabContextValue['requestPasswordReset'] = useCallback(
    async (email) => {
      const res = await sendPasswordReset(email);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      return { ok: true };
    },
    []
  );

  const signOut: LabContextValue['signOut'] = useCallback(async () => {
    setSigningOut(true);
    suppressAuthFlashRef.current = true;
    const res = authUser ? await signOutUser() : await logoutStudentAccount();
    suppressAuthFlashRef.current = false;

    if (res.error) {
      setSigningOut(false);
      showToast('Sign out failed', 'error', res.error);
      return { ok: false, error: res.error };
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
    setRawSections(DEFAULT_SECTIONS);
    setTimeSlots(DEFAULT_TIME_SLOTS);
    setNotices([]);
    setSettings(DEFAULT_LAB_SETTINGS);
    showToast('Signed out', 'info', 'You have been signed out safely.');
    return { ok: true };
  }, [authUser, showToast]);

  // Enriched students list with visit counts & open visit state
  const students: Student[] = useMemo(() => {
    const countMap = new Map<
      string,
      { total: number; completed: number; openLogId: string | null }
    >();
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

  // Enriched attendance logs joined with students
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
        sectionName: log.section_name || inferBayLabel(log.purpose || ''),
        durationLabel: formatDurationLabel(log.check_in, log.check_out),
        checkInMethod: log.check_in_method,
        geoDistanceMeters: log.geo_distance_meters,
        geoAccuracyMeters: log.geo_accuracy_meters,
        geoVerifiedAt: log.geo_verified_at,
      };
    });
  }, [attendanceLogs, dbStudents]);

  const openVisits = useMemo(
    () => bookings.filter((b) => b.status === 'Checked-in'),
    [bookings]
  );

  // Dynamically reflect live open visit counts on section occupancy cards
  const sections: LabSection[] = useMemo(() => {
    const countsByBay = new Map<string, number>();
    for (const sec of rawSections) {
      countsByBay.set(sec.name, 0);
    }
    let generalCount = 0;

    for (const visit of openVisits) {
      if (countsByBay.has(visit.sectionName)) {
        countsByBay.set(visit.sectionName, (countsByBay.get(visit.sectionName) || 0) + 1);
      } else {
        generalCount += 1;
      }
    }

    return rawSections.map((sec, idx) => {
      const bayUsed = (countsByBay.get(sec.name) || 0) + (idx === 0 ? generalCount : 0);
      return {
        ...sec,
        freeSeats: Math.max(0, sec.totalSeats - bayUsed),
      };
    });
  }, [rawSections, openVisits]);

  // DB Mutation: Register student (staff creates via secondary Firebase app; student self-registers)
  const registerStudent: LabContextValue['registerStudent'] = useCallback(
    async ({ name, email, phone, password }) => {
      setSaving(true);

      // Authenticated staff desk -> create student on secondary instance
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
        showToast(
          'Student registered',
          'success',
          `${created.name} saved. A password-setup link was sent to ${created.email}.`
        );
        return { ok: true, data: created };
      }

      // Direct student self-registration on the app
      suppressAuthFlashRef.current = true;
      try {
        const res = await registerStudentAccount({
          name,
          email,
          phone,
          password: password || '',
        });

        if (res.error || !res.data) {
          suppressAuthFlashRef.current = false;
          setSaving(false);
          const msg = res.error || 'Failed to register student.';
          showToast('Registration failed', 'error', msg);
          return { ok: false, error: msg };
        }

        const created = res.data.student;
        const alreadyRegistered = Boolean(res.data.alreadyRegistered);
        setStudentSessionId(created.id);
        setDbStudents([created]);
        setCurrentStudentId(created.id);
        setAttendanceLogs([]);
        setDataError(null);
        suppressAuthFlashRef.current = false;

        if (alreadyRegistered) {
          await refreshAllData(undefined, created.id);
        } else {
          const cfgRes = await fetchLabConfig();
          if (cfgRes.data) {
            applyPersistedConfig(cfgRes.data);
          }
        }

        setSaving(false);
        showToast(
          alreadyRegistered ? 'Already registered' : 'Welcome to InnoLab!',
          'success',
          alreadyRegistered
            ? `${created.name} is already registered — signed you in.`
            : `${created.name} registered. You can now book and check into a slot.`
        );
        return { ok: true, data: created };
      } catch (err) {
        const msg =
          err instanceof Error && err.message.includes('Missing or insufficient permissions')
            ? 'Permission denied by Firestore security rules. Please try again or contact lab staff.'
            : 'Unable to complete registration. Please try again.';
        showToast('Registration failed', 'error', msg);
        return { ok: false, error: msg, permissionDenied: true };
      } finally {
        suppressAuthFlashRef.current = false;
        setSaving(false);
      }
    },
    [authUser, refreshAllData, showToast, applyPersistedConfig]
  );

  const registerStudentWithPermission: LabContextValue['registerStudentWithPermission'] =
    useCallback(
      async (payload) => {
        setSaving(true);
        suppressAuthFlashRef.current = true;
        const res = await registerStudentWithStaffPermission(payload);
        suppressAuthFlashRef.current = false;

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
          `${student.name} approved and saved permanently.`
        );
        return { ok: true, data: { student, keptStaffSession } };
      },
      [showToast]
    );

  // DB Mutation: Update student profile -> read back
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

  // DB Mutation: Check-in (atomic batch + server timestamp) -> read back
  const checkIn: LabContextValue['checkIn'] = useCallback(
    async ({ studentId, purpose, sectionId, sectionName, checkInMethod, geo }) => {
      if (!authUser && (!studentSessionId || studentId !== studentSessionId)) {
        const msg = 'You can only check in with your own student account.';
        showToast('Access restricted', 'error', msg);
        return { ok: false, error: msg };
      }
      setSaving(true);
      setSavingId(studentId);
      const res = authUser
        ? await checkInStudent({
            studentId,
            purpose,
            sectionId,
            sectionName,
            checkInMethod,
            geo,
          })
        : await checkInCurrentStudentAccount(purpose, {
            sectionId,
            sectionName,
            checkInMethod,
            geo,
          });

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

  // Firestore-persisted facility configuration helpers (staff-write)
  const updateSection = (sectionId: string, patch: Partial<LabSection>) => {
    setRawSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const updated = { ...sec, ...patch };
        void saveSectionDoc(updated).then((res) => {
          if (res.error) showToast('Could not save bay', 'error', res.error);
        });
        return updated;
      })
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
    void saveSectionDoc(newSec).then((res) => {
      if (res.error) showToast('Could not save new bay', 'error', res.error);
    });
  };

  const setSectionStatus = (sectionId: string, status: SectionStatus) => {
    setRawSections((prev) =>
      prev.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const updated = { ...sec, status };
        void saveSectionDoc(updated).then((res) => {
          if (res.error) showToast('Could not update bay status', 'error', res.error);
        });
        return updated;
      })
    );
  };

  const toggleSlotEnabled = (slotId: string) => {
    setTimeSlots((prev) =>
      prev.map((s) => {
        if (s.id !== slotId) return s;
        const updated = { ...s, enabled: !s.enabled };
        void saveTimeSlotDoc(updated).then((res) => {
          if (res.error) showToast('Could not update slot', 'error', res.error);
        });
        return updated;
      })
    );
  };

  const updateTimeSlot = (slotId: string, patch: Partial<TimeSlot>) => {
    setTimeSlots((prev) =>
      prev.map((s) => {
        if (s.id !== slotId) return s;
        const updated = { ...s, ...patch };
        void saveTimeSlotDoc(updated).then((res) => {
          if (res.error) showToast('Could not update time slot', 'error', res.error);
        });
        return updated;
      })
    );
  };

  const addTimeSlot = (slot: Omit<TimeSlot, 'id'>) => {
    const created: TimeSlot = { ...slot, id: `slot-${Date.now()}` };
    setTimeSlots((prev) => [...prev, created]);
    void saveTimeSlotDoc(created).then((res) => {
      if (res.error) showToast('Could not save time slot', 'error', res.error);
    });
  };

  const updateLabLocation: LabContextValue['updateLabLocation'] = useCallback(
    async ({ latitude, longitude, geofenceRadiusMeters }) => {
      setSaving(true);
      const res = await saveLabLocationConfigDoc({
        latitude,
        longitude,
        geofenceRadiusMeters,
      });
      setSaving(false);

      if (res.error) {
        showToast('Could not save lab location', 'error', res.error);
        return {
          ok: false,
          error: res.error,
          permissionDenied: res.permissionDenied,
        };
      }

      setSettings((prev) => ({
        ...prev,
        latitude,
        longitude,
        geofenceRadiusMeters,
        locationConfigured: true,
      }));
      showToast(
        'Lab location saved',
        'success',
        `Geofence updated to ${latitude.toFixed(6)}, ${longitude.toFixed(6)} (${geofenceRadiusMeters}m radius).`
      );
      return { ok: true };
    },
    [showToast]
  );

  const updateSettings: LabContextValue['updateSettings'] = async (patch) => {
    const next: LabSettings = {
      ...settings,
      ...patch,
      locationConfigured:
        patch.latitude !== undefined || patch.longitude !== undefined
          ? true
          : settings.locationConfigured,
    };
    setSettings(next);

    const hasGeoChange =
      patch.latitude !== undefined ||
      patch.longitude !== undefined ||
      patch.geofenceRadiusMeters !== undefined;

    if (hasGeoChange) {
      const geoRes = await saveLabLocationConfigDoc({
        latitude: next.latitude,
        longitude: next.longitude,
        geofenceRadiusMeters: next.geofenceRadiusMeters,
      });
      if (geoRes.error) {
        showToast('Could not save lab coordinates', 'error', geoRes.error);
        return { ok: false, error: geoRes.error, permissionDenied: geoRes.permissionDenied };
      }
    }

    const res = await saveLabSettingsDoc(next);
    if (res.error) {
      showToast('Could not save settings', 'error', res.error);
      return { ok: false, error: res.error };
    }
    showToast(
      'Settings saved',
      'success',
      'Lab settings saved and synced across portals.'
    );
    return { ok: true };
  };

  const addNotice = (notice: Omit<LabNotice, 'id' | 'createdAt'>) => {
    void addNoticeDoc(notice).then((res) => {
      if (res.error || !res.data) {
        showToast('Notice failed', 'error', res.error || 'Could not publish notice.');
        return;
      }
      setNotices((prev) => [res.data!, ...prev]);
      showToast('Notice published', 'success', notice.title);
    });
  };

  const toggleNoticeActive = (noticeId: string) => {
    const current = notices.find((n) => n.id === noticeId);
    if (!current) return;
    const nextActive = !current.active;
    setNotices((prev) =>
      prev.map((n) => (n.id === noticeId ? { ...n, active: nextActive } : n))
    );
    void toggleNoticeDoc(noticeId, nextActive).then((res) => {
      if (res.error) showToast('Could not update notice', 'error', res.error);
    });
  };

  const deleteNotice = (noticeId: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== noticeId));
    void deleteNoticeDoc(noticeId).then((res) => {
      if (res.error) showToast('Could not delete notice', 'error', res.error);
    });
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
        signInWithGoogle,
        studentSignIn,
        studentSignInWithGoogle,
        requestPasswordReset,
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
        updateLabLocation,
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
