import {
  Auth,
  GoogleAuthProvider,
  User,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  deleteUser,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  Firestore,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  createSecondaryFirebaseSession,
  db,
  firebaseConfigError,
  handleFirestoreError,
  isFirebaseConfigured,
} from './firebase';
import {
  DEFAULT_LAB_SETTINGS,
  DEFAULT_SECTIONS,
  DEFAULT_TIME_SLOTS,
} from './labConfig';
import {
  LabNotice,
  LabSection,
  LabSettings,
  StaffRole,
  TimeSlot,
} from '../types/lab';
import {
  formatIstTime12h,
  getTodayDisplayDate,
  getTodayIsoDate,
} from '../utils/dates';

/**
 * Preserved snake_case database DTOs for full compatibility across pages.
 */
export interface DbStudent {
  id: string;
  name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface DbAttendanceLog {
  id: string;
  student_id: string;
  log_date: string;
  check_in: string;
  check_out: string | null;
  purpose: string;
  created_at: string;
  section_id?: string;
  section_name?: string;
  check_in_method?: string;
  check_out_method?: string;
  geo_distance_meters?: number;
  geo_accuracy_meters?: number;
  geo_verified_at?: string;
}

export interface DbDailySheetRow {
  Date: string;
  Name: string;
  'Check-in': string | null;
  'Check-out': string | null;
  Purpose: string | null;
}

export interface DbResult<T> {
  data: T | null;
  error: string | null;
  permissionDenied?: boolean;
  savedWithoutReadback?: boolean;
  redirecting?: boolean;
  rawError?: unknown;
}

export interface GeoReading {
  lat: number;
  lng: number;
  accuracy: number;
  distanceMeters: number;
  withinGeofence: boolean;
  verifiedAt?: string;
}

export interface CheckInOptions {
  sectionId?: string;
  sectionName?: string;
  checkInMethod?: 'GPS' | 'Direct' | 'Manual';
  geo?: GeoReading | null;
}

export interface StaffProfile {
  uid: string;
  role: StaffRole;
  name: string;
  email: string;
}

export interface AuthSessionSnapshot {
  user: User;
}

interface FirebaseLikeError {
  code?: string;
  message?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function normalizePhoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

function toIsoString(value: unknown, fallback = ''): string {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'object') {
    const maybe = value as { toDate?: () => Date; seconds?: number; nanoseconds?: number };
    if (typeof maybe.toDate === 'function') {
      return maybe.toDate().toISOString();
    }
    if (typeof maybe.seconds === 'number') {
      const ms = maybe.seconds * 1000 + Math.round((maybe.nanoseconds || 0) / 1e6);
      return new Date(ms).toISOString();
    }
  }
  return fallback;
}

function mapUserDocToStudent(id: string, data: Record<string, unknown>): DbStudent {
  const createdAt = toIsoString(data.createdAt, new Date().toISOString());
  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    email: typeof data.email === 'string' ? data.email : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    created_at: createdAt,
  };
}

function mapAttendanceDocToLog(id: string, data: Record<string, unknown>): DbAttendanceLog {
  const checkIn = toIsoString(data.checkIn, new Date().toISOString());
  const checkOut = data.checkOut ? toIsoString(data.checkOut, '') || null : null;
  const createdAt = toIsoString(data.createdAt, checkIn);
  const geo =
    data.geo && typeof data.geo === 'object'
      ? (data.geo as Record<string, unknown>)
      : null;
  return {
    id,
    student_id: typeof data.studentId === 'string' ? data.studentId : '',
    log_date: typeof data.logDate === 'string' ? data.logDate : getTodayIsoDate(),
    check_in: checkIn,
    check_out: checkOut,
    purpose: typeof data.purpose === 'string' ? data.purpose : '',
    created_at: createdAt,
    section_id: typeof data.sectionId === 'string' ? data.sectionId : undefined,
    section_name: typeof data.sectionName === 'string' ? data.sectionName : undefined,
    check_in_method:
      typeof data.checkInMethod === 'string' ? data.checkInMethod : undefined,
    check_out_method:
      typeof data.checkOutMethod === 'string' ? data.checkOutMethod : undefined,
    geo_distance_meters:
      geo && typeof geo.distanceMeters === 'number' ? geo.distanceMeters : undefined,
    geo_accuracy_meters:
      geo && typeof geo.accuracy === 'number' ? geo.accuracy : undefined,
    geo_verified_at:
      geo && typeof geo.verifiedAt === 'string' ? geo.verifiedAt : undefined,
  };
}

export function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as FirebaseLikeError;
  const code = (e.code || '').toString().toLowerCase();
  const message = (e.message || '').toString().toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    message.includes('missing or insufficient permissions') ||
    message.includes('permission denied')
  );
}

function formatFirebaseErrorDetails(
  hint: string,
  code: string,
  rawMessage: string
): string {
  const cleanCode = code.trim();
  const cleanMsg = rawMessage.trim();
  if (cleanCode && cleanMsg) {
    return cleanMsg.includes(cleanCode)
      ? `${hint} [${cleanCode}] — ${cleanMsg}`
      : `${hint} [${cleanCode}: ${cleanMsg}]`;
  }
  if (cleanCode) return `${hint} [${cleanCode}]`;
  if (cleanMsg) return `${hint} (${cleanMsg})`;
  return hint;
}

export function formatSupabaseError(
  err: unknown,
  fallback = 'Database request failed.'
): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;

  const e = err as FirebaseLikeError;
  const code = (e.code || '').toString().trim().toLowerCase();
  const message = (e.message || '').toString().trim();
  const combined = `${code} ${message}`.toLowerCase();

  if (code) {
    console.warn('[Firebase]', code, message);
  }

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-login-credentials'
  ) {
    return formatFirebaseErrorDetails(
      'Invalid email or password. Please check your credentials and try again.',
      code,
      message
    );
  }
  if (code === 'auth/operation-not-allowed') {
    return formatFirebaseErrorDetails(
      'This sign-in provider is disabled in Firebase Console → Authentication → Sign-in method. Enable it and click Save.',
      code,
      message
    );
  }
  if (code === 'auth/unauthorized-domain') {
    return formatFirebaseErrorDetails(
      'This app domain is not authorized for Firebase sign-in. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
      code,
      message
    );
  }
  if (code === 'auth/argument-error') {
    return formatFirebaseErrorDetails(
      'Firebase Auth rejected an invalid argument (check auth initialization, trimmed email/password, or popup resolver).',
      code,
      message
    );
  }
  if (code === 'auth/popup-blocked') {
    return formatFirebaseErrorDetails(
      'Sign-in popup was blocked by your browser.',
      code,
      message
    );
  }
  if (code === 'auth/popup-closed-by-user') {
    return formatFirebaseErrorDetails(
      'Google sign-in popup was closed before completing sign-in.',
      code,
      message
    );
  }
  if (code === 'auth/cancelled-popup-request') {
    return formatFirebaseErrorDetails(
      'A previous sign-in popup request was cancelled.',
      code,
      message
    );
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return formatFirebaseErrorDetails(
      'Popup sign-in is not supported in this browser environment.',
      code,
      message
    );
  }
  if (code === 'auth/missing-password') {
    return formatFirebaseErrorDetails('Please enter your password.', code, message);
  }
  if (code === 'auth/user-disabled') {
    return formatFirebaseErrorDetails(
      'This account has been disabled. Contact lab staff.',
      code,
      message
    );
  }
  if (code === 'auth/email-already-in-use') {
    return formatFirebaseErrorDetails(
      'An account with this email address is already registered.',
      code,
      message
    );
  }
  if (code === 'auth/weak-password') {
    return formatFirebaseErrorDetails(
      'Password is too weak. Please choose at least 6 characters.',
      code,
      message
    );
  }
  if (code === 'auth/invalid-email') {
    return formatFirebaseErrorDetails(
      'Please enter a valid email address.',
      code,
      message
    );
  }
  if (code === 'auth/too-many-requests') {
    return formatFirebaseErrorDetails(
      'Too many attempts. Please wait a moment and try again.',
      code,
      message
    );
  }
  if (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    combined.includes('network request failed') ||
    combined.includes('failed to fetch')
  ) {
    return formatFirebaseErrorDetails(
      'Unable to reach Firebase. Check your internet connection and try again.',
      code,
      message
    );
  }
  if (isPermissionDeniedError(err)) {
    return formatFirebaseErrorDetails(
      'Permission denied by Firestore security rules. Please check your account permissions or contact lab staff.',
      code,
      message
    );
  }
  if (code === 'failed-precondition') {
    return formatFirebaseErrorDetails(
      'A required Firestore database index is still building or missing.',
      code,
      message
    );
  }
  if (code === 'already-exists') {
    return formatFirebaseErrorDetails(
      'A matching record already exists in the database.',
      code,
      message
    );
  }
  if (code === 'not-found') {
    return formatFirebaseErrorDetails(
      'The requested record could not be found.',
      code,
      message
    );
  }
  if (code === 'unauthenticated') {
    return formatFirebaseErrorDetails(
      'Your session has expired. Please sign in again.',
      code,
      message
    );
  }

  if (code && message) {
    return message.includes(code) ? message : `${code}: ${message}`;
  }
  return code || message || fallback;
}

function ensureConfigured<T>(): DbResult<T> | null {
  if (!isFirebaseConfigured || !auth || !db || typeof auth.onAuthStateChanged !== 'function') {
    return {
      data: null,
      error: firebaseConfigError || 'Firebase Auth or Firestore is not initialized.',
    };
  }
  return null;
}

function getReadyClients() {
  if (!isFirebaseConfigured || !auth || !db || typeof auth.onAuthStateChanged !== 'function') {
    throw new Error(firebaseConfigError || 'Firebase Auth or Firestore is not initialized.');
  }
  return { auth, db };
}

/* ========================================================================== */
/* Firebase Auth (Students & Staff Email/Password)                            */
/* ========================================================================== */

const GOOGLE_REDIRECT_PORTAL_KEY = 'innolab_google_redirect_portal';

export function consumeGoogleRedirectPortal(): 'staff' | 'student' | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.sessionStorage.getItem(GOOGLE_REDIRECT_PORTAL_KEY);
    window.sessionStorage.removeItem(GOOGLE_REDIRECT_PORTAL_KEY);
    return val === 'staff' || val === 'student' ? val : null;
  } catch {
    return null;
  }
}

async function attemptGooglePopupWithRedirectFallback(
  primaryAuth: Auth,
  portal: 'staff' | 'student'
): Promise<{ user?: User; redirecting?: boolean }> {
  if (!primaryAuth || typeof primaryAuth.onAuthStateChanged !== 'function') {
    throw new Error('Firebase Auth is not initialized.');
  }

  const googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });

  try {
    const cred = await signInWithPopup(
      primaryAuth,
      googleProvider,
      browserPopupRedirectResolver
    );
    return { user: cred.user };
  } catch (popupErr) {
    const code = ((popupErr as FirebaseLikeError)?.code || '').toString().trim().toLowerCase();
    const shouldFallbackToRedirect =
      code === 'auth/popup-blocked' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/internal-error' ||
      code === 'auth/argument-error';

    if (!shouldFallbackToRedirect) {
      throw popupErr;
    }

    console.warn('[GoogleAuth] Popup failed, falling back to signInWithRedirect:', code);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(GOOGLE_REDIRECT_PORTAL_KEY, portal);
      } catch {
        // Ignore sessionStorage errors
      }
    }

    await signInWithRedirect(
      primaryAuth,
      googleProvider,
      browserPopupRedirectResolver
    );
    return { redirecting: true };
  }
}

export async function getCurrentSession(): Promise<
  DbResult<{
    session: AuthSessionSnapshot | null;
    user: User | null;
    redirectPortal?: 'staff' | 'student' | null;
  }>
> {
  const cfgErr = ensureConfigured<{
    session: AuthSessionSnapshot | null;
    user: User | null;
    redirectPortal?: 'staff' | 'student' | null;
  }>();
  if (cfgErr) return cfgErr;

  try {
    const { auth: primaryAuth } = getReadyClients();
    await primaryAuth.authStateReady();
    let redirectPortal: 'staff' | 'student' | null = null;
    let redirectUser: User | null = null;

    try {
      const redirectResult = await getRedirectResult(
        primaryAuth,
        browserPopupRedirectResolver
      );
      if (redirectResult?.user) {
        redirectUser = redirectResult.user;
        redirectPortal = consumeGoogleRedirectPortal();
      }
    } catch (redirectErr) {
      consumeGoogleRedirectPortal();
      return {
        data: null,
        error: formatSupabaseError(redirectErr, 'Google redirect sign-in failed.'),
      };
    }

    const currentUser = redirectUser || primaryAuth.currentUser;
    return {
      data: {
        session: currentUser ? { user: currentUser } : null,
        user: currentUser,
        redirectPortal,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to restore session.') };
  }
}

export function onAuthSessionChange(
  callback: (session: AuthSessionSnapshot | null, user: User | null) => void
): () => void {
  if (!isFirebaseConfigured || !auth) return () => {};
  return onAuthStateChanged(auth, (user) => {
    callback(user ? { user } : null, user);
  });
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ritwikgupta.302007@gmail.com';

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return (email || '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
}

async function ensureBootstrappedSuperAdminRecord(
  firestore: Firestore,
  user: User
): Promise<StaffProfile> {
  const rawName = (user.displayName || '').trim();
  const name = rawName.length >= 2 ? rawName.slice(0, 120) : 'Super Admin';
  const profile: StaffProfile = {
    uid: user.uid,
    role: 'admin',
    name,
    email: BOOTSTRAPPED_ADMIN_EMAIL,
  };

  try {
    await setDoc(doc(firestore, 'staff', user.uid), {
      role: 'admin',
      name: profile.name,
      email: BOOTSTRAPPED_ADMIN_EMAIL,
    });
  } catch (err) {
    console.warn('[ensureBootstrappedSuperAdminRecord]', err);
  }

  return profile;
}

export async function fetchStaffProfile(
  uid: string,
  userHint?: User | null
): Promise<DbResult<StaffProfile | null>> {
  const cfgErr = ensureConfigured<StaffProfile | null>();
  if (cfgErr) return cfgErr;

  const cleanUid = uid.trim();
  if (!cleanUid) {
    return { data: null, error: null };
  }

  const { auth: primaryAuth, db: firestore } = getReadyClients();
  const activeUser =
    userHint && userHint.uid === cleanUid
      ? userHint
      : primaryAuth.currentUser && primaryAuth.currentUser.uid === cleanUid
      ? primaryAuth.currentUser
      : null;
  const isSuperAdmin = Boolean(activeUser && isSuperAdminEmail(activeUser.email));

  try {
    const snap = await getDoc(doc(firestore, 'staff', cleanUid));

    if (isSuperAdmin && activeUser) {
      if (snap.exists()) {
        const raw = snap.data() as Record<string, unknown>;
        const existingEmail =
          typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
        const existingName =
          typeof raw.name === 'string' ? raw.name.trim() : '';
        if (
          raw.role === 'admin' &&
          existingEmail === BOOTSTRAPPED_ADMIN_EMAIL &&
          existingName.length >= 2
        ) {
          return {
            data: {
              uid: snap.id,
              role: 'admin',
              name: existingName,
              email: BOOTSTRAPPED_ADMIN_EMAIL,
            },
            error: null,
          };
        }
      }
      const ensured = await ensureBootstrappedSuperAdminRecord(firestore, activeUser);
      return { data: ensured, error: null };
    }

    if (snap.exists()) {
      const raw = snap.data() as Record<string, unknown>;
      const role: StaffRole = raw.role === 'incharge' ? 'incharge' : 'admin';
      return {
        data: {
          uid: snap.id,
          role,
          name:
            typeof raw.name === 'string' && raw.name.trim()
              ? raw.name.trim()
              : 'Lab Staff',
          email: typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '',
        },
        error: null,
      };
    }

    return { data: null, error: null };
  } catch (err) {
    if (isSuperAdmin && activeUser) {
      const ensured = await ensureBootstrappedSuperAdminRecord(firestore, activeUser);
      return { data: ensured, error: null };
    }
    if (isPermissionDeniedError(err)) {
      return { data: null, error: null };
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not verify staff permissions.'),
    };
  }
}

export async function signInStaffWithGoogle(options?: {
  forceRedirect?: boolean;
}): Promise<
  DbResult<{ session: AuthSessionSnapshot; user: User; staffProfile: StaffProfile }>
> {
  const cfgErr = ensureConfigured<{
    session: AuthSessionSnapshot;
    user: User;
    staffProfile: StaffProfile;
  }>();
  if (cfgErr) return cfgErr;

  try {
    const { auth: primaryAuth } = getReadyClients();

    let signedInUser: User | undefined;
    if (options?.forceRedirect) {
      const googleProvider = new GoogleAuthProvider();
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem(GOOGLE_REDIRECT_PORTAL_KEY, 'staff');
        } catch {
          // Ignore sessionStorage errors
        }
      }
      await signInWithRedirect(
        primaryAuth,
        googleProvider,
        browserPopupRedirectResolver
      );
      return { data: null, error: null, redirecting: true };
    } else {
      const googleRes = await attemptGooglePopupWithRedirectFallback(primaryAuth, 'staff');
      if (googleRes.redirecting) {
        return { data: null, error: null, redirecting: true };
      }
      signedInUser = googleRes.user;
    }

    if (!signedInUser) {
      return {
        data: null,
        error: 'Google sign-in did not return a user account.',
      };
    }

    const staffRes = await fetchStaffProfile(signedInUser.uid, signedInUser);
    if (staffRes.error) {
      await firebaseSignOut(primaryAuth);
      return { data: null, error: staffRes.error };
    }
    if (!staffRes.data) {
      await firebaseSignOut(primaryAuth);
      return {
        data: null,
        error:
          'This Google account does not have staff or admin access. Students should use the Student Login page.',
      };
    }
    return {
      data: {
        session: { user: signedInUser },
        user: signedInUser,
        staffProfile: staffRes.data,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Google sign-in failed.') };
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<DbResult<{ session: AuthSessionSnapshot; user: User; staffProfile: StaffProfile }>> {
  const cfgErr = ensureConfigured<{
    session: AuthSessionSnapshot;
    user: User;
    staffProfile: StaffProfile;
  }>();
  if (cfgErr) return cfgErr;

  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password.trim() : '';
  if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid staff email address.' };
  }
  if (!cleanPassword) {
    return { data: null, error: 'Please enter your password.' };
  }

  try {
    const { auth: primaryAuth } = getReadyClients();
    const cred = await signInWithEmailAndPassword(primaryAuth, cleanEmail, cleanPassword);
    const staffRes = await fetchStaffProfile(cred.user.uid, cred.user);
    if (staffRes.error) {
      await firebaseSignOut(primaryAuth);
      return { data: null, error: staffRes.error };
    }
    if (!staffRes.data) {
      await firebaseSignOut(primaryAuth);
      return {
        data: null,
        error:
          'This account does not have staff or admin access. Students should use the Student Login page.',
      };
    }

    return {
      data: {
        session: { user: cred.user },
        user: cred.user,
        staffProfile: staffRes.data,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Unable to sign in right now.') };
  }
}

export async function signOutUser(): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;

  try {
    const { auth: primaryAuth } = getReadyClients();
    await firebaseSignOut(primaryAuth);
    return { data: true, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to sign out.') };
  }
}

export async function sendPasswordReset(email: string): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid email address.' };
  }

  try {
    const { auth: primaryAuth } = getReadyClients();
    await sendPasswordResetEmail(primaryAuth, cleanEmail);
    return { data: true, error: null };
  } catch (err) {
    const e = err as FirebaseLikeError;
    const code = (e?.code || '').toString().toLowerCase();
    // Neutral response on unknown emails to prevent user enumeration
    if (code === 'auth/user-not-found') {
      return { data: true, error: null };
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not send password reset email.'),
    };
  }
}

/* ========================================================================== */
/* Students / Users Collection + Phone Uniqueness Index                       */
/* ========================================================================== */

async function createUserProfileBatch(
  firestore: Firestore,
  uid: string,
  payload: { name: string; email: string; phone: string }
): Promise<DbResult<DbStudent>> {
  const phoneKey = normalizePhoneKey(payload.phone);
  try {
    const phoneSnap = await getDoc(doc(firestore, 'phoneIndex', phoneKey));
    if (phoneSnap.exists()) {
      const existingUid = (phoneSnap.data() as { uid?: string }).uid;
      if (existingUid && existingUid !== uid) {
        return {
          data: null,
          error: 'A student with this phone number is already registered.',
        };
      }
    }

    const batch = writeBatch(firestore);
    batch.set(doc(firestore, 'users', uid), {
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      status: 'active',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(firestore, 'phoneIndex', phoneKey), { uid });
    await batch.commit();

    const readBack = await getDoc(doc(firestore, 'users', uid));
    if (!readBack.exists()) {
      return {
        data: {
          id: uid,
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          created_at: new Date().toISOString(),
        },
        error: null,
        savedWithoutReadback: true,
      };
    }

    return {
      data: mapUserDocToStudent(readBack.id, readBack.data() as Record<string, unknown>),
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      try {
        const phoneSnap = await getDoc(doc(firestore, 'phoneIndex', phoneKey));
        if (phoneSnap.exists() && (phoneSnap.data() as { uid?: string }).uid !== uid) {
          return {
            data: null,
            error: 'A student with this phone number is already registered.',
          };
        }
      } catch {
        // Ignore follow-up check errors
      }
      return {
        data: null,
        error: formatSupabaseError(err, 'Could not save student profile.'),
        permissionDenied: true,
        rawError: err,
      };
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not save student profile.'),
      permissionDenied: isPermissionDeniedError(err),
      rawError: err,
    };
  }
}

export async function fetchStudents(): Promise<DbResult<DbStudent[]>> {
  const cfgErr = ensureConfigured<DbStudent[]>();
  if (cfgErr) return cfgErr;

  try {
    const { db: firestore } = getReadyClients();
    const q = query(collection(firestore, 'users'), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) =>
      mapUserDocToStudent(d.id, d.data() as Record<string, unknown>)
    );
    return { data: list, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load students list.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function fetchStudentById(studentId: string): Promise<DbResult<DbStudent>> {
  const cfgErr = ensureConfigured<DbStudent>();
  if (cfgErr) return cfgErr;

  const cleanId = studentId.trim();
  if (!cleanId) {
    return { data: null, error: 'Invalid student ID.' };
  }

  try {
    const { db: firestore } = getReadyClients();
    const snap = await getDoc(doc(firestore, 'users', cleanId));
    if (!snap.exists()) {
      return { data: null, error: 'Student record was not found in the database.' };
    }
    return {
      data: mapUserDocToStudent(snap.id, snap.data() as Record<string, unknown>),
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, `users/${cleanId}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load student record.'),
    };
  }
}

export async function findStudentByCredentials(
  _email: string,
  _phone: string
): Promise<DbResult<DbStudent>> {
  return {
    data: null,
    error: 'Please sign in with your registered email and password.',
  };
}

/**
 * Staff desk registers a student without replacing the active staff session:
 * creates the Auth user on an isolated secondary Firebase app instance, writes
 * users/{uid} + phoneIndex/{key} in a batch, cleans up the secondary instance,
 * and sends a password-reset email so the student can set their password.
 */
export async function registerStudentRecord(payload: {
  name: string;
  email: string;
  phone: string;
}): Promise<DbResult<DbStudent>> {
  const cfgErr = ensureConfigured<DbStudent>();
  if (cfgErr) return cfgErr;

  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanPhone = payload.phone.trim();

  if (cleanName.length < 2) {
    return { data: null, error: 'Student name must be at least 2 characters long.' };
  }
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid email address.' };
  }
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return { data: null, error: 'Please enter a valid phone number (7–15 digits).' };
  }

  const { auth: primaryAuth, db: primaryDb } = getReadyClients();
  if (!primaryAuth.currentUser) {
    return {
      data: null,
      error: 'Please sign in as lab staff before registering a student.',
      permissionDenied: true,
    };
  }

  const staffCheck = await fetchStaffProfile(primaryAuth.currentUser.uid);
  if (staffCheck.error || !staffCheck.data) {
    return {
      data: null,
      error: staffCheck.error || 'Only staff accounts can register students from the desk.',
      permissionDenied: true,
    };
  }

  let cleanupSecondary: (() => Promise<void>) | null = null;
  try {
    const sec = await createSecondaryFirebaseSession();
    cleanupSecondary = sec.cleanup;

    const tempPassword =
      Array.from(crypto.getRandomValues(new Uint8Array(18)))
        .map((b) => b.toString(36).padStart(2, '0'))
        .join('')
        .slice(0, 24) + 'Aa1!';

    const cred = await createUserWithEmailAndPassword(sec.auth, cleanEmail, tempPassword);
    const batchRes = await createUserProfileBatch(sec.db, cred.user.uid, {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
    });

    if (batchRes.error || !batchRes.data) {
      try {
        await deleteUser(cred.user);
      } catch {
        // Best-effort orphan Auth cleanup
      }
      return {
        data: null,
        error: batchRes.error || 'Failed to register student.',
        permissionDenied: batchRes.permissionDenied,
      };
    }

    await sec.cleanup();
    cleanupSecondary = null;

    // Best-effort password-reset email so the student can choose their own password
    await sendPasswordResetEmail(primaryAuth, cleanEmail).catch(() => {});

    const readBack = await getDoc(doc(primaryDb, 'users', cred.user.uid));
    if (readBack.exists()) {
      return {
        data: mapUserDocToStudent(
          readBack.id,
          readBack.data() as Record<string, unknown>
        ),
        error: null,
      };
    }

    return { data: batchRes.data, error: null };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to register student.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  } finally {
    if (cleanupSecondary) {
      await cleanupSecondary();
    }
  }
}

/**
 * Verifies staff credentials on a secondary Firebase Auth instance (checking staff/{uid})
 * and registers the student cleanly without replacing any existing staff session.
 */
export async function registerStudentWithStaffPermission(payload: {
  name: string;
  email: string;
  phone: string;
  staffEmail: string;
  staffPassword: string;
  keepStaffSignedIn: boolean;
}): Promise<
  DbResult<{ student: DbStudent; keptStaffSession: boolean; staffUser: User | null }>
> {
  const cfgErr = ensureConfigured<{
    student: DbStudent;
    keptStaffSession: boolean;
    staffUser: User | null;
  }>();
  if (cfgErr) return cfgErr;

  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanPhone = payload.phone.trim();
  const cleanStaffEmail = payload.staffEmail.trim().toLowerCase();

  if (cleanName.length < 2) {
    return { data: null, error: 'Student name must be at least 2 characters long.' };
  }
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid student email address.' };
  }
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return {
      data: null,
      error: 'Please enter a valid student phone number (7–15 digits).',
    };
  }
  if (!cleanStaffEmail || !EMAIL_PATTERN.test(cleanStaffEmail)) {
    return { data: null, error: 'Please enter a valid authorizing staff email address.' };
  }
  if (!payload.staffPassword) {
    return { data: null, error: 'Please enter the authorizing staff password.' };
  }

  let cleanupVerify: (() => Promise<void>) | null = null;
  let cleanupCreate: (() => Promise<void>) | null = null;

  try {
    const { auth: primaryAuth } = getReadyClients();

    // 1. Verify staff credentials & staff/{uid} doc on isolated secondary instance
    const secVerify = await createSecondaryFirebaseSession();
    cleanupVerify = secVerify.cleanup;

    const cleanStaffPassword =
      typeof payload.staffPassword === 'string' ? payload.staffPassword.trim() : '';
    const staffCred = await signInWithEmailAndPassword(
      secVerify.auth,
      cleanStaffEmail,
      cleanStaffPassword
    );
    const staffSnap = await getDoc(doc(secVerify.db, 'staff', staffCred.user.uid));
    if (!staffSnap.exists() && !isSuperAdminEmail(staffCred.user.email)) {
      return {
        data: null,
        error: 'The provided credentials do not belong to an authorized staff member.',
        permissionDenied: true,
      };
    }
    if (isSuperAdminEmail(staffCred.user.email) && !staffSnap.exists()) {
      await ensureBootstrappedSuperAdminRecord(secVerify.db, staffCred.user);
    }

    await secVerify.cleanup();
    cleanupVerify = null;

    // Optionally keep primary session signed in as staff if requested
    let activeStaffUser: User | null = primaryAuth.currentUser;
    if (payload.keepStaffSignedIn && (!activeStaffUser || activeStaffUser.uid !== staffCred.user.uid)) {
      const primaryCred = await signInWithEmailAndPassword(
        primaryAuth,
        cleanStaffEmail,
        cleanStaffPassword
      );
      activeStaffUser = primaryCred.user;
    }

    // 2. Create the student Auth user + profile batch on a second isolated instance
    const secCreate = await createSecondaryFirebaseSession();
    cleanupCreate = secCreate.cleanup;

    const tempPassword =
      Array.from(crypto.getRandomValues(new Uint8Array(18)))
        .map((b) => b.toString(36).padStart(2, '0'))
        .join('')
        .slice(0, 24) + 'Aa1!';

    const stuCred = await createUserWithEmailAndPassword(
      secCreate.auth,
      cleanEmail,
      tempPassword
    );
    const batchRes = await createUserProfileBatch(secCreate.db, stuCred.user.uid, {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
    });

    if (batchRes.error || !batchRes.data) {
      try {
        await deleteUser(stuCred.user);
      } catch {
        // Best-effort cleanup
      }
      return {
        data: null,
        error: batchRes.error || 'Could not save the student record.',
        permissionDenied: batchRes.permissionDenied,
      };
    }

    await secCreate.cleanup();
    cleanupCreate = null;

    await sendPasswordResetEmail(primaryAuth, cleanEmail).catch(() => {});

    return {
      data: {
        student: batchRes.data,
        keptStaffSession: payload.keepStaffSignedIn,
        staffUser: payload.keepStaffSignedIn ? activeStaffUser : null,
      },
      error: null,
    };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to complete authorized registration.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  } finally {
    if (cleanupVerify) await cleanupVerify();
    if (cleanupCreate) await cleanupCreate();
  }
}

export async function updateStudentRecord(
  studentId: string,
  payload: { name: string; email: string; phone: string }
): Promise<DbResult<DbStudent>> {
  const cfgErr = ensureConfigured<DbStudent>();
  if (cfgErr) return cfgErr;

  const cleanId = studentId.trim();
  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanPhone = payload.phone.trim();

  if (!cleanId) {
    return { data: null, error: 'Invalid student ID.' };
  }
  if (cleanName.length < 2) {
    return { data: null, error: 'Student name must be at least 2 characters long.' };
  }
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid email address.' };
  }
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return { data: null, error: 'Please enter a valid phone number (7–15 digits).' };
  }

  try {
    const { db: firestore } = getReadyClients();
    const userRef = doc(firestore, 'users', cleanId);
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      return { data: null, error: 'Student record was not found.' };
    }
    const existingData = existingSnap.data() as Record<string, unknown>;
    const oldPhoneKey = normalizePhoneKey(
      typeof existingData.phone === 'string' ? existingData.phone : ''
    );
    const newPhoneKey = normalizePhoneKey(cleanPhone);

    const batch = writeBatch(firestore);

    if (newPhoneKey !== oldPhoneKey) {
      const targetPhoneSnap = await getDoc(doc(firestore, 'phoneIndex', newPhoneKey));
      if (
        targetPhoneSnap.exists() &&
        (targetPhoneSnap.data() as { uid?: string }).uid !== cleanId
      ) {
        return {
          data: null,
          error: 'A student with this phone number is already registered.',
        };
      }
      if (oldPhoneKey) {
        batch.delete(doc(firestore, 'phoneIndex', oldPhoneKey));
      }
      batch.set(doc(firestore, 'phoneIndex', newPhoneKey), { uid: cleanId });
    }

    batch.update(userRef, {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const updatedSnap = await getDoc(userRef);
    return {
      data: mapUserDocToStudent(
        updatedSnap.id,
        updatedSnap.data() as Record<string, unknown>
      ),
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${cleanId}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to update student details.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

/* ========================================================================== */
/* Attendance Collection & OpenVisits Lock                                    */
/* ========================================================================== */

export async function fetchAttendanceLogs(): Promise<DbResult<DbAttendanceLog[]>> {
  const cfgErr = ensureConfigured<DbAttendanceLog[]>();
  if (cfgErr) return cfgErr;

  try {
    const { db: firestore } = getReadyClients();
    const q = query(collection(firestore, 'attendance'), orderBy('checkIn', 'desc'), limit(500));
    const snap = await getDocs(q);
    const logs = snap.docs.map((d) =>
      mapAttendanceDocToLog(d.id, d.data() as Record<string, unknown>)
    );
    return { data: logs, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.LIST, 'attendance');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load attendance logs.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function fetchAttendanceLogsForStudent(
  studentId: string
): Promise<DbResult<DbAttendanceLog[]>> {
  const cfgErr = ensureConfigured<DbAttendanceLog[]>();
  if (cfgErr) return cfgErr;

  const cleanId = studentId.trim();
  if (!cleanId) {
    return { data: null, error: 'Invalid student ID.' };
  }

  try {
    const { db: firestore } = getReadyClients();
    const q = query(
      collection(firestore, 'attendance'),
      where('studentId', '==', cleanId),
      orderBy('checkIn', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    const logs = snap.docs.map((d) =>
      mapAttendanceDocToLog(d.id, d.data() as Record<string, unknown>)
    );
    return { data: logs, error: null };
  } catch (err) {
    // Graceful fallback if composite index is still building
    const code = (err as FirebaseLikeError)?.code?.toLowerCase();
    if (code === 'failed-precondition') {
      try {
        const { db: firestore } = getReadyClients();
        const fallbackQ = query(
          collection(firestore, 'attendance'),
          where('studentId', '==', cleanId),
          limit(200)
        );
        const snap = await getDocs(fallbackQ);
        const logs = snap.docs
          .map((d) => mapAttendanceDocToLog(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.check_in.localeCompare(a.check_in));
        return { data: logs, error: null };
      } catch (innerErr) {
        if (isPermissionDeniedError(innerErr)) {
          handleFirestoreError(innerErr, OperationType.LIST, 'attendance');
        }
        return {
          data: null,
          error: formatSupabaseError(innerErr, 'Could not load your attendance history.'),
        };
      }
    }
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.LIST, 'attendance');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load your attendance history.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function getOpenVisitForStudent(
  studentId: string
): Promise<DbResult<DbAttendanceLog | null>> {
  const cfgErr = ensureConfigured<DbAttendanceLog | null>();
  if (cfgErr) return cfgErr;

  const cleanId = studentId.trim();
  if (!cleanId) {
    return { data: null, error: 'Invalid student ID.' };
  }

  try {
    const { db: firestore } = getReadyClients();
    const openSnap = await getDoc(doc(firestore, 'openVisits', cleanId));
    if (!openSnap.exists()) {
      return { data: null, error: null };
    }
    const openData = openSnap.data() as { logId?: string; checkIn?: unknown };
    if (openData.logId) {
      const logSnap = await getDoc(doc(firestore, 'attendance', openData.logId));
      if (logSnap.exists()) {
        return {
          data: mapAttendanceDocToLog(
            logSnap.id,
            logSnap.data() as Record<string, unknown>
          ),
          error: null,
        };
      }
    }
    return {
      data: {
        id: openData.logId || '',
        student_id: cleanId,
        log_date: getTodayIsoDate(),
        check_in: toIsoString(openData.checkIn, new Date().toISOString()),
        check_out: null,
        purpose: '',
        created_at: toIsoString(openData.checkIn, new Date().toISOString()),
      },
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, `openVisits/${cleanId}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not verify existing open visit.'),
    };
  }
}

/**
 * Checks a student in atomically using a Firestore writeBatch:
 * creates attendance/{logId} + openVisits/{studentId} with serverTimestamp().
 */
export async function checkInStudent(
  payload: {
    studentId: string;
    purpose: string;
  } & CheckInOptions
): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const cleanStudentId = payload.studentId.trim();
  const cleanPurpose = payload.purpose.trim();

  if (!cleanStudentId) {
    return { data: null, error: 'Please select a registered student first.' };
  }
  if (cleanPurpose.length < 3 || cleanPurpose.length > 300) {
    return {
      data: null,
      error: 'Please enter a purpose of visit (at least 3 characters).',
    };
  }

  try {
    const { auth: primaryAuth, db: firestore } = getReadyClients();
    const caller = primaryAuth.currentUser;
    if (!caller) {
      return { data: null, error: 'Please sign in to record a check-in.' };
    }

    const openSnap = await getDoc(doc(firestore, 'openVisits', cleanStudentId));
    if (openSnap.exists()) {
      const openData = openSnap.data() as { checkIn?: unknown };
      const timeLabel = formatIstTime12h(
        toIsoString(openData.checkIn, new Date().toISOString())
      );
      return {
        data: null,
        error: `You already have an open visit (checked in at ${timeLabel} IST). Please check out before checking in again.`,
      };
    }

    const userSnap = await getDoc(doc(firestore, 'users', cleanStudentId));
    if (!userSnap.exists()) {
      return { data: null, error: 'Selected student profile could not be found.' };
    }
    const userData = userSnap.data() as Record<string, unknown>;
    if (userData.status === 'blocked') {
      return {
        data: null,
        error: 'This student account is disabled. Contact lab staff.',
      };
    }

    const callerStaff = await fetchStaffProfile(caller.uid);
    const isStaffCaller = Boolean(callerStaff.data);
    const method = payload.checkInMethod || (isStaffCaller && caller.uid !== cleanStudentId ? 'Manual' : 'Direct');

    const attendanceRef = doc(collection(firestore, 'attendance'));
    const openVisitRef = doc(firestore, 'openVisits', cleanStudentId);
    const logDate = getTodayIsoDate();

    const attendanceDoc: Record<string, unknown> = {
      studentId: cleanStudentId,
      studentName: typeof userData.name === 'string' ? userData.name : 'Student',
      studentEmail: typeof userData.email === 'string' ? userData.email : '',
      logDate,
      checkIn: serverTimestamp(),
      checkOut: null,
      purpose: cleanPurpose,
      checkInMethod: method,
      recordedBy: method === 'Manual' ? caller.uid : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (payload.sectionId) {
      attendanceDoc.sectionId = payload.sectionId;
    }
    if (payload.sectionName) {
      attendanceDoc.sectionName = payload.sectionName;
    }
    if (payload.geo) {
      attendanceDoc.geo = payload.geo;
    }

    const batch = writeBatch(firestore);
    batch.set(attendanceRef, attendanceDoc);
    batch.set(openVisitRef, {
      logId: attendanceRef.id,
      checkIn: serverTimestamp(),
    });
    await batch.commit();

    const savedSnap = await getDoc(attendanceRef);
    if (!savedSnap.exists()) {
      return {
        data: {
          id: attendanceRef.id,
          student_id: cleanStudentId,
          log_date: logDate,
          check_in: new Date().toISOString(),
          check_out: null,
          purpose: cleanPurpose,
          created_at: new Date().toISOString(),
          section_id: payload.sectionId,
          section_name: payload.sectionName,
          check_in_method: method,
        },
        error: null,
        savedWithoutReadback: true,
      };
    }

    return {
      data: mapAttendanceDocToLog(
        savedSnap.id,
        savedSnap.data() as Record<string, unknown>
      ),
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      try {
        const { db: firestore } = getReadyClients();
        const recheck = await getDoc(doc(firestore, 'openVisits', cleanStudentId));
        if (recheck.exists()) {
          const openData = recheck.data() as { checkIn?: unknown };
          const timeLabel = formatIstTime12h(
            toIsoString(openData.checkIn, new Date().toISOString())
          );
          return {
            data: null,
            error: `You already have an open visit (checked in at ${timeLabel} IST). Please check out before checking in again.`,
          };
        }
      } catch {
        // Ignore follow-up check error
      }
      handleFirestoreError(err, OperationType.CREATE, 'attendance');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to check in student.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function checkOutStudent(
  studentId: string
): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const cleanStudentId = studentId.trim();
  if (!cleanStudentId) {
    return { data: null, error: 'Please select a student to check out.' };
  }

  const openCheck = await getOpenVisitForStudent(cleanStudentId);
  if (openCheck.error) {
    return { data: null, error: openCheck.error };
  }
  if (!openCheck.data || !openCheck.data.id) {
    return {
      data: null,
      error: 'No open visit found for this student. Check-out is only allowed when checked in.',
    };
  }

  return checkOutLogById(openCheck.data.id);
}

/**
 * Checks out an open attendance row and deletes openVisits/{studentId} in one batch.
 */
export async function checkOutLogById(logId: string): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const cleanLogId = logId.trim();
  if (!cleanLogId) {
    return { data: null, error: 'Invalid attendance log ID.' };
  }

  try {
    const { auth: primaryAuth, db: firestore } = getReadyClients();
    const caller = primaryAuth.currentUser;
    if (!caller) {
      return { data: null, error: 'Please sign in to record check-out.' };
    }

    const attendanceRef = doc(firestore, 'attendance', cleanLogId);
    const existingSnap = await getDoc(attendanceRef);

    if (!existingSnap.exists()) {
      return { data: null, error: 'No matching attendance visit was found.' };
    }

    const existingData = existingSnap.data() as Record<string, unknown>;
    if (existingData.checkOut !== null && existingData.checkOut !== undefined) {
      const checkOutIso = toIsoString(existingData.checkOut);
      return {
        data: null,
        error: `This visit was already checked out at ${formatIstTime12h(checkOutIso)} IST.`,
      };
    }

    let checkOutMethod: 'Staff' | 'Student' = 'Student';
    if (isSuperAdminEmail(caller.email)) {
      checkOutMethod = 'Staff';
    } else {
      const callerStaff = await fetchStaffProfile(caller.uid, caller);
      if (callerStaff.data) {
        checkOutMethod = 'Staff';
      }
    }

    const studentId =
      typeof existingData.studentId === 'string' ? existingData.studentId : '';
    const batch = writeBatch(firestore);
    batch.update(attendanceRef, {
      checkOut: serverTimestamp(),
      checkOutMethod,
      updatedAt: serverTimestamp(),
    });
    if (studentId) {
      batch.delete(doc(firestore, 'openVisits', studentId));
    }
    await batch.commit();

    const updatedSnap = await getDoc(attendanceRef);
    return {
      data: mapAttendanceDocToLog(
        updatedSnap.id,
        updatedSnap.data() as Record<string, unknown>
      ),
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, `attendance/${cleanLogId}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to save check-out time.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function updateAttendancePurpose(
  logId: string,
  purpose: string
): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const cleanLogId = logId.trim();
  const cleanPurpose = purpose.trim();
  if (!cleanLogId) {
    return { data: null, error: 'Invalid attendance log ID.' };
  }
  if (cleanPurpose.length < 3 || cleanPurpose.length > 300) {
    return {
      data: null,
      error: 'Purpose of visit must be between 3 and 300 characters long.',
    };
  }

  try {
    const { db: firestore } = getReadyClients();
    const attendanceRef = doc(firestore, 'attendance', cleanLogId);
    await updateDoc(attendanceRef, {
      purpose: cleanPurpose,
      updatedAt: serverTimestamp(),
    });
    const updatedSnap = await getDoc(attendanceRef);
    if (!updatedSnap.exists()) {
      return { data: null, error: 'Attendance visit not found.' };
    }
    return {
      data: mapAttendanceDocToLog(
        updatedSnap.id,
        updatedSnap.data() as Record<string, unknown>
      ),
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, `attendance/${cleanLogId}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to update purpose.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

/* ========================================================================== */
/* Daily Sheet Query (filtered by logDate YYYY-MM-DD in IST)                  */
/* ========================================================================== */

export async function fetchDailySheet(
  dateIso: string
): Promise<DbResult<DbDailySheetRow[]>> {
  const cfgErr = ensureConfigured<DbDailySheetRow[]>();
  if (cfgErr) return cfgErr;

  const cleanDate = dateIso.trim();
  if (!ISO_DATE_PATTERN.test(cleanDate)) {
    return { data: null, error: 'Invalid date filter format. Expected YYYY-MM-DD.' };
  }

  try {
    const { db: firestore } = getReadyClients();
    let docs: DbAttendanceLog[];
    const nameByLogId = new Map<string, string>();

    try {
      const q = query(
        collection(firestore, 'attendance'),
        where('logDate', '==', cleanDate),
        orderBy('checkIn', 'desc'),
        limit(500)
      );
      const snap = await getDocs(q);
      docs = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        if (typeof raw.studentName === 'string' && raw.studentName.trim()) {
          nameByLogId.set(d.id, raw.studentName.trim());
        }
        return mapAttendanceDocToLog(d.id, raw);
      });
    } catch (innerErr) {
      const code = (innerErr as FirebaseLikeError)?.code?.toLowerCase();
      if (code !== 'failed-precondition') throw innerErr;
      const fallbackQ = query(
        collection(firestore, 'attendance'),
        where('logDate', '==', cleanDate),
        limit(500)
      );
      const snap = await getDocs(fallbackQ);
      docs = snap.docs
        .map((d) => {
          const raw = d.data() as Record<string, unknown>;
          if (typeof raw.studentName === 'string' && raw.studentName.trim()) {
            nameByLogId.set(d.id, raw.studentName.trim());
          }
          return mapAttendanceDocToLog(d.id, raw);
        })
        .sort((a, b) => b.check_in.localeCompare(a.check_in));
    }

    const rows: DbDailySheetRow[] = docs.map((log) => ({
      Date: log.log_date,
      Name: nameByLogId.get(log.id) || 'Unknown Student',
      'Check-in': log.check_in,
      'Check-out': log.check_out,
      Purpose: log.purpose || null,
    }));

    return { data: rows, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.LIST, 'attendance');
    }
    return {
      data: null,
      error: formatSupabaseError(err, `Could not load daily sheet for ${cleanDate}.`),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

/* ========================================================================== */
/* Student Account Functions (Firebase Auth + Firestore users/{uid})          */
/* ========================================================================== */

export async function registerStudentAccount(payload: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<DbResult<{ student: DbStudent; alreadyRegistered?: boolean }>> {
  const cfgErr = ensureConfigured<{ student: DbStudent; alreadyRegistered?: boolean }>();
  if (cfgErr) return cfgErr;

  const cleanName = typeof payload.name === 'string' ? payload.name.trim() : '';
  const cleanEmail = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const cleanPhone = typeof payload.phone === 'string' ? payload.phone.trim() : '';
  const cleanPassword = typeof payload.password === 'string' ? payload.password.trim() : '';

  if (cleanName.length < 2) {
    return { data: null, error: 'Student name must be at least 2 characters long.' };
  }
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid email address.' };
  }
  if (isSuperAdminEmail(cleanEmail)) {
    return {
      data: null,
      error:
        'This email is reserved for the lab super admin. Please sign in on the Staff & Admin Login page.',
    };
  }
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15 || cleanPhone.length > 30) {
    return { data: null, error: 'Please enter a valid phone number (7–15 digits).' };
  }
  if (cleanPassword.length < 6) {
    return { data: null, error: 'Password must be at least 6 characters long.' };
  }

  const { auth: primaryAuth, db: firestore } = getReadyClients();

  try {
    const cred = await createUserWithEmailAndPassword(
      primaryAuth,
      cleanEmail,
      cleanPassword
    );

    const batchRes = await createUserProfileBatch(firestore, cred.user.uid, {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
    });

    if (batchRes.error || !batchRes.data) {
      // Best-effort cleanup of newly created Auth user so orphan accounts never block retries
      try {
        await deleteUser(cred.user);
      } catch {
        // Ignore cleanup failure
      }
      if (batchRes.permissionDenied && batchRes.rawError) {
        handleFirestoreError(batchRes.rawError, OperationType.WRITE, `users/${cred.user.uid}`);
      }
      return {
        data: null,
        error: batchRes.error || 'Could not save student registration.',
        permissionDenied: batchRes.permissionDenied,
      };
    }

    return { data: { student: batchRes.data }, error: null };
  } catch (err) {
    const code = (err as FirebaseLikeError)?.code?.toLowerCase();

    // Self-healing registration: if Auth user already exists, verify password and finish profile if missing
    if (code === 'auth/email-already-in-use') {
      try {
        const signInCred = await signInWithEmailAndPassword(
          primaryAuth,
          cleanEmail,
          payload.password
        );
        const existingSnap = await getDoc(doc(firestore, 'users', signInCred.user.uid));
        if (existingSnap.exists()) {
          const data = existingSnap.data() as Record<string, unknown>;
          if (data.status === 'blocked') {
            await firebaseSignOut(primaryAuth);
            return {
              data: null,
              error: 'This student account is disabled. Contact lab staff.',
            };
          }
          return {
            data: {
              student: mapUserDocToStudent(existingSnap.id, data),
              alreadyRegistered: true,
            },
            error: null,
          };
        }

        // Complete missing Firestore profile for this authenticated user
        const healRes = await createUserProfileBatch(firestore, signInCred.user.uid, {
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
        });
        if (healRes.error || !healRes.data) {
          await firebaseSignOut(primaryAuth);
          if (healRes.permissionDenied && healRes.rawError) {
            handleFirestoreError(
              healRes.rawError,
              OperationType.WRITE,
              `users/${signInCred.user.uid}`
            );
          }
          return {
            data: null,
            error: healRes.error || 'Could not complete student registration.',
          };
        }
        return { data: { student: healRes.data }, error: null };
      } catch (signInErr) {
        const signCode = (signInErr as FirebaseLikeError)?.code?.toLowerCase();
        if (
          signCode === 'auth/invalid-credential' ||
          signCode === 'auth/wrong-password'
        ) {
          return {
            data: null,
            error:
              'An account with this email is already registered. Please sign in on the Student Login page or reset your password.',
          };
        }
        return {
          data: null,
          error: formatSupabaseError(
            signInErr,
            'An account with this email is already registered.'
          ),
        };
      }
    }

    return {
      data: null,
      error: formatSupabaseError(err, 'Could not register student.'),
    };
  }
}

export async function signInStudentWithGoogle(payload?: {
  phone?: string;
  name?: string;
}): Promise<
  DbResult<{
    student?: DbStudent;
    logs?: DbAttendanceLog[];
    needsPhoneCompletion?: boolean;
    googleProfile?: { uid: string; name: string; email: string };
  }>
> {
  const cfgErr = ensureConfigured<{
    student?: DbStudent;
    logs?: DbAttendanceLog[];
    needsPhoneCompletion?: boolean;
    googleProfile?: { uid: string; name: string; email: string };
  }>();
  if (cfgErr) return cfgErr;

  try {
    const { auth: primaryAuth, db: firestore } = getReadyClients();
    let user = primaryAuth.currentUser;

    if (!user || !payload?.phone) {
      const googleRes = await attemptGooglePopupWithRedirectFallback(
        primaryAuth,
        'student'
      );
      if (googleRes.redirecting) {
        return { data: null, error: null, redirecting: true };
      }
      user = googleRes.user ?? null;
    }

    if (!user) {
      return {
        data: null,
        error: 'Google sign-in did not return a user account.',
      };
    }

    if (isSuperAdminEmail(user.email)) {
      await ensureBootstrappedSuperAdminRecord(firestore, user);
      await firebaseSignOut(primaryAuth);
      return {
        data: null,
        error:
          'This email belongs to the lab super admin account. Please sign in on the Staff & Admin Login page.',
      };
    }

    const userRef = doc(firestore, 'users', user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const userData = userSnap.data() as Record<string, unknown>;
      if (userData.status === 'blocked') {
        await firebaseSignOut(primaryAuth);
        return {
          data: null,
          error: 'This student account is disabled. Contact lab staff.',
        };
      }
      updateDoc(userRef, {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      const logsRes = await fetchAttendanceLogsForStudent(user.uid);
      return {
        data: {
          student: mapUserDocToStudent(userSnap.id, userData),
          logs: logsRes.data ?? [],
        },
        error: null,
      };
    }

    const cleanEmail = (user.email || '').trim().toLowerCase();
    const fallbackName =
      payload?.name?.trim() ||
      user.displayName?.trim() ||
      (cleanEmail ? cleanEmail.split('@')[0] : 'Student');
    const cleanPhone = (payload?.phone || '').trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '');

    if (!cleanPhone) {
      return {
        data: {
          needsPhoneCompletion: true,
          googleProfile: {
            uid: user.uid,
            name: fallbackName,
            email: cleanEmail,
          },
        },
        error: null,
      };
    }

    if (phoneDigits.length < 7 || phoneDigits.length > 15 || cleanPhone.length > 30) {
      return {
        data: null,
        error: 'Please enter a valid phone number (7–15 digits).',
      };
    }

    const batchRes = await createUserProfileBatch(firestore, user.uid, {
      name: fallbackName.length >= 2 ? fallbackName : `${fallbackName} Student`,
      email: cleanEmail,
      phone: cleanPhone,
    });

    if (batchRes.error || !batchRes.data) {
      if (batchRes.permissionDenied && batchRes.rawError) {
        handleFirestoreError(batchRes.rawError, OperationType.WRITE, `users/${user.uid}`);
      }
      return {
        data: null,
        error: batchRes.error || 'Could not complete Google registration.',
        permissionDenied: batchRes.permissionDenied,
      };
    }

    return {
      data: {
        student: batchRes.data,
        logs: [],
      },
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, 'users');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Google sign-in failed.'),
    };
  }
}

export async function loginStudentAccount(
  email: string,
  password: string
): Promise<DbResult<{ student: DbStudent; logs: DbAttendanceLog[] }>> {
  const cfgErr = ensureConfigured<{ student: DbStudent; logs: DbAttendanceLog[] }>();
  if (cfgErr) return cfgErr;

  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password.trim() : '';
  if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid registered email address.' };
  }
  if (!cleanPassword) {
    return { data: null, error: 'Please enter your password.' };
  }

  try {
    const { auth: primaryAuth, db: firestore } = getReadyClients();
    const cred = await signInWithEmailAndPassword(primaryAuth, cleanEmail, cleanPassword);
    const userRef = doc(firestore, 'users', cred.user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      const staffRes = await fetchStaffProfile(cred.user.uid, cred.user);
      if (staffRes.data) {
        await firebaseSignOut(primaryAuth);
        return {
          data: null,
          error:
            'This email belongs to a staff or admin account. Please sign in on the Staff & Admin Login page.',
        };
      }
      await firebaseSignOut(primaryAuth);
      return {
        data: null,
        error:
          'Your student profile was not found. Please register once to create your profile.',
      };
    }

    const userData = userSnap.data() as Record<string, unknown>;
    if (userData.status === 'blocked') {
      await firebaseSignOut(primaryAuth);
      return {
        data: null,
        error: 'This student account is disabled. Contact lab staff.',
      };
    }

    // Best-effort lastLoginAt + updatedAt update
    updateDoc(userRef, {
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {});

    const logsRes = await fetchAttendanceLogsForStudent(cred.user.uid);
    return {
      data: {
        student: mapUserDocToStudent(userSnap.id, userData),
        logs: logsRes.data ?? [],
      },
      error: null,
    };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, 'Invalid email or password.'),
    };
  }
}

export async function logoutStudentAccount(): Promise<DbResult<true>> {
  return signOutUser();
}

export async function fetchCurrentStudentAccount(): Promise<
  DbResult<{ student: DbStudent; logs: DbAttendanceLog[] }>
> {
  const cfgErr = ensureConfigured<{ student: DbStudent; logs: DbAttendanceLog[] }>();
  if (cfgErr) return cfgErr;

  try {
    const { auth: primaryAuth, db: firestore } = getReadyClients();
    await primaryAuth.authStateReady();
    const user = primaryAuth.currentUser;
    if (!user) {
      return { data: null, error: 'Please sign in as a student to continue.' };
    }

    const userSnap = await getDoc(doc(firestore, 'users', user.uid));
    if (!userSnap.exists()) {
      return {
        data: null,
        error: 'Student profile was not found. Please register to continue.',
      };
    }

    const userData = userSnap.data() as Record<string, unknown>;
    if (userData.status === 'blocked') {
      await firebaseSignOut(primaryAuth);
      return {
        data: null,
        error: 'This student account is disabled. Contact lab staff.',
      };
    }

    const logsRes = await fetchAttendanceLogsForStudent(user.uid);
    if (logsRes.error) {
      return { data: null, error: logsRes.error };
    }

    return {
      data: {
        student: mapUserDocToStudent(userSnap.id, userData),
        logs: logsRes.data ?? [],
      },
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(
        err,
        OperationType.GET,
        `users/${auth?.currentUser?.uid || 'current'}`
      );
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load your student account.'),
    };
  }
}

export async function updateCurrentStudentAccount(payload: {
  name: string;
  email: string;
  phone: string;
}): Promise<DbResult<DbStudent>> {
  const cfgErr = ensureConfigured<DbStudent>();
  if (cfgErr) return cfgErr;

  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();
  const cleanPhone = payload.phone.trim();

  if (cleanName.length < 2) {
    return { data: null, error: 'Student name must be at least 2 characters long.' };
  }
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return { data: null, error: 'Please enter a valid phone number (7–15 digits).' };
  }

  try {
    const { auth: primaryAuth, db: firestore } = getReadyClients();
    const user = primaryAuth.currentUser;
    if (!user) {
      return { data: null, error: 'Please sign in to update your profile.' };
    }

    const userRef = doc(firestore, 'users', user.uid);
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      return { data: null, error: 'Student profile was not found.' };
    }

    const existingData = existingSnap.data() as Record<string, unknown>;
    const existingEmail =
      typeof existingData.email === 'string' ? existingData.email.trim().toLowerCase() : '';
    if (cleanEmail && existingEmail && cleanEmail !== existingEmail) {
      return {
        data: null,
        error: 'Please ask lab staff to update your registered email address.',
      };
    }

    const oldPhoneKey = normalizePhoneKey(
      typeof existingData.phone === 'string' ? existingData.phone : ''
    );
    const newPhoneKey = normalizePhoneKey(cleanPhone);

    const batch = writeBatch(firestore);
    if (newPhoneKey !== oldPhoneKey) {
      const targetPhoneSnap = await getDoc(doc(firestore, 'phoneIndex', newPhoneKey));
      if (
        targetPhoneSnap.exists() &&
        (targetPhoneSnap.data() as { uid?: string }).uid !== user.uid
      ) {
        return {
          data: null,
          error: 'A student with this phone number is already registered.',
        };
      }
      if (oldPhoneKey) {
        batch.delete(doc(firestore, 'phoneIndex', oldPhoneKey));
      }
      batch.set(doc(firestore, 'phoneIndex', newPhoneKey), { uid: user.uid });
    }

    batch.update(userRef, {
      name: cleanName,
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const updatedSnap = await getDoc(userRef);
    return {
      data: mapUserDocToStudent(
        updatedSnap.id,
        updatedSnap.data() as Record<string, unknown>
      ),
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `users/${auth?.currentUser?.uid || 'current'}`
      );
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to update profile.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function checkInCurrentStudentAccount(
  purpose: string,
  options?: CheckInOptions
): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const { auth: primaryAuth } = getReadyClients();
  const user = primaryAuth.currentUser;
  if (!user) {
    return { data: null, error: 'Please sign in as a student to check in.' };
  }

  return checkInStudent({
    studentId: user.uid,
    purpose,
    ...options,
  });
}

export async function checkOutCurrentStudentAccount(
  logId?: string
): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const { auth: primaryAuth } = getReadyClients();
  const user = primaryAuth.currentUser;
  if (!user) {
    return { data: null, error: 'Please sign in to check out.' };
  }

  if (logId && logId.trim()) {
    return checkOutLogById(logId.trim());
  }
  return checkOutStudent(user.uid);
}

export async function updateCurrentStudentLogPurpose(
  logId: string,
  purpose: string
): Promise<DbResult<DbAttendanceLog>> {
  return updateAttendancePurpose(logId, purpose);
}

/* ========================================================================== */
/* Admin-Managed Config Persistence (settings/lab, notices, sections, slots)  */
/* ========================================================================== */

export interface PersistedLabConfig {
  settings: LabSettings | null;
  sections: LabSection[] | null;
  timeSlots: TimeSlot[] | null;
  notices: LabNotice[];
}

export async function fetchLabConfig(
  isStaffCaller = false
): Promise<DbResult<PersistedLabConfig>> {
  const cfgErr = ensureConfigured<PersistedLabConfig>();
  if (cfgErr) return cfgErr;

  try {
    const { db: firestore } = getReadyClients();
    const noticesQuery = isStaffCaller
      ? query(collection(firestore, 'notices'), limit(100))
      : query(collection(firestore, 'notices'), where('active', '==', true), limit(50));
    const sectionsQuery = isStaffCaller
      ? query(collection(firestore, 'sections'), limit(50))
      : query(
          collection(firestore, 'sections'),
          where('status', 'in', ['Open', 'Maintenance', 'Closed']),
          limit(50)
        );
    const timeSlotsQuery = isStaffCaller
      ? query(collection(firestore, 'timeSlots'), limit(50))
      : query(
          collection(firestore, 'timeSlots'),
          where('enabled', 'in', [true, false]),
          limit(50)
        );

    const [settingsSnap, labConfigSnap, sectionsSnap, slotsSnap, noticesSnap] =
      await Promise.all([
        getDoc(doc(firestore, 'settings', 'lab')),
        getDoc(doc(firestore, 'settings', 'labConfig')),
        getDocs(sectionsQuery),
        getDocs(timeSlotsQuery),
        getDocs(noticesQuery),
      ]);

    const labData = settingsSnap.exists()
      ? (settingsSnap.data() as Partial<LabSettings>)
      : {};
    const labConfigData = labConfigSnap.exists()
      ? (labConfigSnap.data() as Partial<LabSettings>)
      : null;

    const locationConfigured = Boolean(
      labConfigData &&
        (labConfigData.locationConfigured ??
          (typeof labConfigData.latitude === 'number' &&
            typeof labConfigData.longitude === 'number'))
    );

    const settingsData: LabSettings | null =
      settingsSnap.exists() || labConfigSnap.exists()
        ? {
            ...DEFAULT_LAB_SETTINGS,
            ...labData,
            latitude:
              typeof labConfigData?.latitude === 'number'
                ? labConfigData.latitude
                : DEFAULT_LAB_SETTINGS.latitude,
            longitude:
              typeof labConfigData?.longitude === 'number'
                ? labConfigData.longitude
                : DEFAULT_LAB_SETTINGS.longitude,
            geofenceRadiusMeters:
              typeof labConfigData?.geofenceRadiusMeters === 'number'
                ? labConfigData.geofenceRadiusMeters
                : DEFAULT_LAB_SETTINGS.geofenceRadiusMeters,
            locationConfigured,
          }
        : null;

    const sectionOrder = new Map(DEFAULT_SECTIONS.map((s, idx) => [s.id, idx]));
    const sectionsData =
      sectionsSnap.size > 0
        ? sectionsSnap.docs
            .map((d) => {
              const raw = d.data() as Omit<LabSection, 'id' | 'freeSeats'>;
              return {
                ...raw,
                id: d.id,
                freeSeats: typeof raw.totalSeats === 'number' ? raw.totalSeats : 0,
              } as LabSection;
            })
            .sort((a, b) => {
              const idxA = sectionOrder.get(a.id) ?? 999;
              const idxB = sectionOrder.get(b.id) ?? 999;
              return idxA !== idxB ? idxA - idxB : a.name.localeCompare(b.name);
            })
        : null;

    const slotsData =
      slotsSnap.size > 0
        ? slotsSnap.docs
            .map((d) => ({ ...(d.data() as Omit<TimeSlot, 'id'>), id: d.id } as TimeSlot))
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
        : null;

    const noticesData = noticesSnap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          title: typeof raw.title === 'string' ? raw.title : '',
          message: typeof raw.message === 'string' ? raw.message : '',
          type:
            raw.type === 'maintenance' || raw.type === 'policy' || raw.type === 'general'
              ? raw.type
              : 'general',
          active: typeof raw.active === 'boolean' ? raw.active : true,
          createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : getTodayDisplayDate(),
          _sort: toIsoString(raw.createdAtServer, ''),
        };
      })
      .sort((a, b) => b._sort.localeCompare(a._sort))
      .map(({ _sort: _ignored, ...rest }) => rest as LabNotice);

    return {
      data: {
        settings: settingsData,
        sections: sectionsData,
        timeSlots: slotsData,
        notices: noticesData,
      },
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, 'settings/labConfig');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load lab configuration.'),
    };
  }
}

export async function seedStaffDefaultsIfEmpty(): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    const [settingsSnap, sectionsSnap, slotsSnap] = await Promise.all([
      getDoc(doc(db, 'settings', 'lab')),
      getDocs(collection(db, 'sections')),
      getDocs(collection(db, 'timeSlots')),
    ]);

    const batch = writeBatch(db);
    let hasWrites = false;

    if (!settingsSnap.exists()) {
      batch.set(doc(db, 'settings', 'lab'), {
        ...DEFAULT_LAB_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (sectionsSnap.empty) {
      for (const sec of DEFAULT_SECTIONS) {
        const { freeSeats: _omitted, ...secDoc } = sec;
        batch.set(doc(db, 'sections', sec.id), secDoc);
      }
      hasWrites = true;
    }

    if (slotsSnap.empty) {
      for (const slot of DEFAULT_TIME_SLOTS) {
        batch.set(doc(db, 'timeSlots', slot.id), slot);
      }
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/lab');
    }
    console.error('[seedStaffDefaultsIfEmpty]', err);
  }
}

export async function saveLabSettingsDoc(
  settings: LabSettings
): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    await setDoc(
      doc(firestore, 'settings', 'lab'),
      {
        ...settings,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return { data: true, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/lab');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to save lab settings.'),
    };
  }
}

export async function saveLabLocationConfigDoc(payload: {
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
}): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;

  if (
    !Number.isFinite(payload.latitude) ||
    payload.latitude < -90 ||
    payload.latitude > 90
  ) {
    return { data: null, error: 'Latitude must be between -90 and 90.' };
  }
  if (
    !Number.isFinite(payload.longitude) ||
    payload.longitude < -180 ||
    payload.longitude > 180
  ) {
    return { data: null, error: 'Longitude must be between -180 and 180.' };
  }
  if (
    !Number.isFinite(payload.geofenceRadiusMeters) ||
    payload.geofenceRadiusMeters < 1 ||
    payload.geofenceRadiusMeters > 5000
  ) {
    return { data: null, error: 'Allowed radius must be between 1 and 5000 meters.' };
  }

  try {
    const { auth: primaryAuth, db: firestore } = getReadyClients();
    const updatedBy =
      primaryAuth.currentUser?.email || primaryAuth.currentUser?.uid || 'admin';
    const docData = {
      latitude: payload.latitude,
      longitude: payload.longitude,
      geofenceRadiusMeters: payload.geofenceRadiusMeters,
      locationConfigured: true,
      updatedBy,
      updatedAt: serverTimestamp(),
    };
    await Promise.all([
      setDoc(doc(firestore, 'settings', 'labConfig'), docData, { merge: true }),
      setDoc(
        doc(firestore, 'settings', 'lab'),
        {
          latitude: payload.latitude,
          longitude: payload.longitude,
          geofenceRadiusMeters: payload.geofenceRadiusMeters,
          locationConfigured: true,
          updatedBy,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
    ]);
    return { data: true, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/labConfig');
    }
    return {
      data: null,
      error: formatSupabaseError(
        err,
        'Failed to save Innovation Lab geofence coordinates. Only admins can update lab location.'
      ),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function saveSectionDoc(section: LabSection): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    const { freeSeats: _omitted, ...persistable } = section;
    await setDoc(doc(firestore, 'sections', section.id), persistable, { merge: true });
    return { data: true, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, `sections/${section.id}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to save lab bay.'),
    };
  }
}

export async function saveTimeSlotDoc(slot: TimeSlot): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    await setDoc(doc(firestore, 'timeSlots', slot.id), slot, { merge: true });
    return { data: true, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, `timeSlots/${slot.id}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to save time slot.'),
    };
  }
}

export async function addNoticeDoc(
  notice: Omit<LabNotice, 'id' | 'createdAt'>
): Promise<DbResult<LabNotice>> {
  const cfgErr = ensureConfigured<LabNotice>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    const createdAt = getTodayDisplayDate();
    const ref = await addDoc(collection(firestore, 'notices'), {
      ...notice,
      createdAt,
      createdAtServer: serverTimestamp(),
    });
    return {
      data: {
        ...notice,
        id: ref.id,
        createdAt,
      },
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.CREATE, 'notices');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to publish notice.'),
    };
  }
}

export async function toggleNoticeDoc(
  noticeId: string,
  active: boolean
): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    await updateDoc(doc(firestore, 'notices', noticeId), { active });
    return { data: true, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, `notices/${noticeId}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to update notice.'),
    };
  }
}

export async function deleteNoticeDoc(noticeId: string): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    await deleteDoc(doc(firestore, 'notices', noticeId));
    return { data: true, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.DELETE, `notices/${noticeId}`);
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to delete notice.'),
    };
  }
}

/* ========================================================================== */
/* Google Sheets Sync Configuration (settings/googleSheets)                   */
/* ========================================================================== */

export interface PersistedGoogleSheetsConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  permanentSheetName: string;
  dailySheetName: string;
  lastPermanentSyncAt?: string;
  lastDailySyncAt?: string;
  lastSyncedBy?: string;
}

export async function fetchGoogleSheetsConfig(): Promise<
  DbResult<PersistedGoogleSheetsConfig | null>
> {
  const cfgErr = ensureConfigured<PersistedGoogleSheetsConfig | null>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    const snap = await getDoc(doc(firestore, 'settings', 'googleSheets'));
    if (!snap.exists()) {
      return { data: null, error: null };
    }
    const raw = snap.data() as Record<string, unknown>;
    const spreadsheetId =
      typeof raw.spreadsheetId === 'string' ? raw.spreadsheetId.trim() : '';
    if (!spreadsheetId) {
      return { data: null, error: null };
    }
    return {
      data: {
        spreadsheetId,
        spreadsheetTitle:
          typeof raw.spreadsheetTitle === 'string' && raw.spreadsheetTitle.trim()
            ? raw.spreadsheetTitle.trim()
            : 'InnoLab Google Spreadsheet',
        spreadsheetUrl:
          typeof raw.spreadsheetUrl === 'string' && raw.spreadsheetUrl.trim()
            ? raw.spreadsheetUrl.trim()
            : `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
        permanentSheetName:
          typeof raw.permanentSheetName === 'string' && raw.permanentSheetName.trim()
            ? raw.permanentSheetName.trim()
            : 'Permanent Students',
        dailySheetName:
          typeof raw.dailySheetName === 'string' && raw.dailySheetName.trim()
            ? raw.dailySheetName.trim()
            : 'Daily Attendance',
        lastPermanentSyncAt:
          typeof raw.lastPermanentSyncAt === 'string' ? raw.lastPermanentSyncAt : undefined,
        lastDailySyncAt:
          typeof raw.lastDailySyncAt === 'string' ? raw.lastDailySyncAt : undefined,
        lastSyncedBy:
          typeof raw.lastSyncedBy === 'string' ? raw.lastSyncedBy : undefined,
      },
      error: null,
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.GET, 'settings/googleSheets');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load Google Sheets configuration.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function saveGoogleSheetsConfig(
  config: PersistedGoogleSheetsConfig
): Promise<DbResult<PersistedGoogleSheetsConfig>> {
  const cfgErr = ensureConfigured<PersistedGoogleSheetsConfig>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    const payload: Record<string, unknown> = {
      spreadsheetId: config.spreadsheetId.trim(),
      spreadsheetTitle: config.spreadsheetTitle.trim(),
      spreadsheetUrl: config.spreadsheetUrl.trim(),
      permanentSheetName: config.permanentSheetName.trim(),
      dailySheetName: config.dailySheetName.trim(),
      updatedAt: serverTimestamp(),
    };
    if (config.lastPermanentSyncAt) {
      payload.lastPermanentSyncAt = config.lastPermanentSyncAt;
    }
    if (config.lastDailySyncAt) {
      payload.lastDailySyncAt = config.lastDailySyncAt;
    }
    if (config.lastSyncedBy) {
      payload.lastSyncedBy = config.lastSyncedBy;
    }
    await setDoc(doc(firestore, 'settings', 'googleSheets'), payload, { merge: true });
    return { data: config, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/googleSheets');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to save Google Sheets configuration.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

export async function clearGoogleSheetsConfig(): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;
  try {
    const { db: firestore } = getReadyClients();
    await deleteDoc(doc(firestore, 'settings', 'googleSheets'));
    return { data: true, error: null };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      handleFirestoreError(err, OperationType.DELETE, 'settings/googleSheets');
    }
    return {
      data: null,
      error: formatSupabaseError(err, 'Failed to unlink Google Spreadsheet.'),
      permissionDenied: isPermissionDeniedError(err),
    };
  }
}

