import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase, supabaseConfigError } from './supabase';
import { formatIstTime12h } from '../utils/dates';

/**
 * Exact Supabase schema types (unchanged column names for Google Sheets linking).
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
}

interface SupabaseLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

export function formatSupabaseError(err: unknown, fallback = 'Database request failed.'): string {
  if (!err) return fallback;
  if (typeof err === 'string') return err;

  const e = err as SupabaseLikeError;
  const code = (e.code || '').toString();
  const message = (e.message || '').toString();
  const details = (e.details || '').toString();
  const combined = `${message} ${details}`.toLowerCase();

  // PostgreSQL unique constraint violation
  if (code === '23505' || combined.includes('duplicate key value')) {
    if (combined.includes('email')) {
      return 'A student with this email address is already registered.';
    }
    if (combined.includes('phone')) {
      return 'A student with this phone number is already registered.';
    }
    return 'A student with this email or phone number is already registered.';
  }

  // Foreign key violation
  if (code === '23503') {
    return 'Selected student record could not be found in the database.';
  }

  // Not-null constraint violation
  if (code === '23502') {
    return 'A required field is missing. Please fill in all required inputs and try again.';
  }

  // Invalid UUID / input syntax
  if (code === '22P02') {
    return 'Invalid input format sent to the database. Please refresh and try again.';
  }

  // Row Level Security / permission error
  if (code === '42501' || combined.includes('row-level security') || combined.includes('permission denied')) {
    return 'Permission denied by database policy. Please sign in with an authorized staff account.';
  }

  // Supabase Auth messages
  if (combined.includes('invalid login credentials') || combined.includes('invalid_credentials')) {
    return 'Invalid email or password. Please check your staff credentials and try again.';
  }
  if (combined.includes('email not confirmed')) {
    return 'This account email has not been confirmed in Supabase Auth yet.';
  }
  if (combined.includes('too many requests') || e.status === 429) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (combined.includes('failed to fetch') || combined.includes('networkerror') || combined.includes('network request failed')) {
    return 'Unable to reach Supabase. Check your internet connection and VITE_SUPABASE_URL.';
  }
  if (combined.includes('jwt expired') || combined.includes('session_not_found')) {
    return 'Your login session has expired. Please sign in again.';
  }

  return message || fallback;
}

function ensureConfigured<T>(): DbResult<T> | null {
  if (!isSupabaseConfigured) {
    return {
      data: null,
      error: supabaseConfigError || 'Supabase is not configured.',
    };
  }
  return null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/* ========================================================================== */
/* Supabase Auth (Email + Password only — NO public sign-up)                  */
/* ========================================================================== */

export async function getCurrentSession(): Promise<
  DbResult<{ session: Session | null; user: User | null }>
> {
  const cfgErr = ensureConfigured<{ session: Session | null; user: User | null }>();
  if (cfgErr) return cfgErr;

  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Failed to restore session.') };
    }
    return {
      data: { session: data.session ?? null, user: data.session?.user ?? null },
      error: null,
    };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to restore session.') };
  }
}

export function onAuthSessionChange(
  callback: (session: Session | null, user: User | null) => void
): () => void {
  if (!isSupabaseConfigured) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session ?? null, session?.user ?? null);
  });
  return () => {
    subscription.unsubscribe();
  };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<DbResult<{ session: Session; user: User }>> {
  const cfgErr = ensureConfigured<{ session: Session; user: User }>();
  if (cfgErr) return cfgErr;

  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid staff email address.' };
  }
  if (!password) {
    return { data: null, error: 'Please enter your password.' };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Sign in failed.') };
    }
    if (!data.session || !data.user) {
      return { data: null, error: 'Sign in succeeded but no active session was returned.' };
    }
    return { data: { session: data.session, user: data.user }, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Unable to sign in right now.') };
  }
}

export async function signOutUser(): Promise<DbResult<true>> {
  const cfgErr = ensureConfigured<true>();
  if (cfgErr) return cfgErr;

  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Failed to sign out.') };
    }
    return { data: true, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to sign out.') };
  }
}

/* ========================================================================== */
/* Students Table: id, name, email (unique), phone (unique), created_at       */
/* ========================================================================== */

export async function fetchStudents(): Promise<DbResult<DbStudent[]>> {
  const cfgErr = ensureConfigured<DbStudent[]>();
  if (cfgErr) return cfgErr;

  try {
    const { data, error } = await supabase
      .from('students')
      .select('id, name, email, phone, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Could not load students list.') };
    }
    return { data: (data ?? []) as DbStudent[], error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Could not load students list.') };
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
    const { data, error } = await supabase
      .from('students')
      .select('id, name, email, phone, created_at')
      .eq('id', cleanId)
      .maybeSingle();

    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Could not load student record.') };
    }
    if (!data) {
      return { data: null, error: 'Student record was not found in Supabase.' };
    }
    return { data: data as DbStudent, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Could not load student record.') };
  }
}

export async function findStudentByCredentials(
  email: string,
  phone: string
): Promise<DbResult<DbStudent>> {
  const cfgErr = ensureConfigured<DbStudent>();
  if (cfgErr) return cfgErr;

  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();

  if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
    return { data: null, error: 'Please enter a valid registered email address.' };
  }
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return { data: null, error: 'Please enter your registered phone number (7–15 digits).' };
  }

  try {
    const { data, error } = await supabase
      .from('students')
      .select('id, name, email, phone, created_at')
      .eq('email', cleanEmail)
      .eq('phone', cleanPhone)
      .maybeSingle();

    if (error) {
      return {
        data: null,
        error: formatSupabaseError(error, 'Could not verify student credentials.'),
      };
    }
    if (!data) {
      return {
        data: null,
        error:
          'No registered student matched that email and phone number. Check your details or register first.',
      };
    }
    return { data: data as DbStudent, error: null };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not verify student credentials.'),
    };
  }
}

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

  try {
    const { data, error } = await supabase
      .from('students')
      .insert({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
      })
      .select('id, name, email, phone, created_at')
      .single();

    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Failed to register student.') };
    }
    return { data: data as DbStudent, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to register student.') };
  }
}

export async function updateStudentRecord(
  studentId: string,
  payload: { name: string; email: string; phone: string }
): Promise<DbResult<DbStudent>> {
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

  try {
    const { data, error } = await supabase
      .from('students')
      .update({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
      })
      .eq('id', studentId)
      .select('id, name, email, phone, created_at')
      .single();

    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Failed to update student details.') };
    }
    return { data: data as DbStudent, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to update student details.') };
  }
}

/* ========================================================================== */
/* Attendance Logs: id, student_id, log_date, check_in, check_out, purpose    */
/* ========================================================================== */

export async function fetchAttendanceLogs(): Promise<DbResult<DbAttendanceLog[]>> {
  const cfgErr = ensureConfigured<DbAttendanceLog[]>();
  if (cfgErr) return cfgErr;

  try {
    const { data, error } = await supabase
      .from('attendance_logs')
      .select('id, student_id, log_date, check_in, check_out, purpose, created_at')
      .order('check_in', { ascending: false });

    if (error) {
      return {
        data: null,
        error: formatSupabaseError(error, 'Could not load attendance logs.'),
      };
    }
    return { data: (data ?? []) as DbAttendanceLog[], error: null };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load attendance logs.'),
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
    const { data, error } = await supabase
      .from('attendance_logs')
      .select('id, student_id, log_date, check_in, check_out, purpose, created_at')
      .eq('student_id', cleanId)
      .order('check_in', { ascending: false });

    if (error) {
      return {
        data: null,
        error: formatSupabaseError(error, 'Could not load your attendance history.'),
      };
    }
    return { data: (data ?? []) as DbAttendanceLog[], error: null };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not load your attendance history.'),
    };
  }
}

export async function getOpenVisitForStudent(
  studentId: string
): Promise<DbResult<DbAttendanceLog | null>> {
  const cfgErr = ensureConfigured<DbAttendanceLog | null>();
  if (cfgErr) return cfgErr;

  try {
    const { data, error } = await supabase
      .from('attendance_logs')
      .select('id, student_id, log_date, check_in, check_out, purpose, created_at')
      .eq('student_id', studentId)
      .is('check_out', null)
      .order('check_in', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return {
        data: null,
        error: formatSupabaseError(error, 'Could not verify existing open visit.'),
      };
    }
    return { data: (data as DbAttendanceLog | null) ?? null, error: null };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, 'Could not verify existing open visit.'),
    };
  }
}

/**
 * Checks a student in by inserting ONLY (student_id, purpose).
 * The database automatically sets check_in and log_date.
 * Blocks check-in if the student already has an open visit (check_out IS NULL).
 */
export async function checkInStudent(payload: {
  studentId: string;
  purpose: string;
}): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const cleanStudentId = payload.studentId.trim();
  const cleanPurpose = payload.purpose.trim();

  if (!cleanStudentId) {
    return { data: null, error: 'Please select a registered student first.' };
  }
  if (cleanPurpose.length < 3) {
    return {
      data: null,
      error: 'Please enter a purpose of visit (at least 3 characters).',
    };
  }

  // Block duplicate open visit
  const openCheck = await getOpenVisitForStudent(cleanStudentId);
  if (openCheck.error) {
    return { data: null, error: openCheck.error };
  }
  if (openCheck.data) {
    const timeLabel = formatIstTime12h(openCheck.data.check_in);
    return {
      data: null,
      error: `This student already has an open visit (checked in at ${timeLabel} IST). Please check out before checking in again.`,
    };
  }

  try {
    const { data, error } = await supabase
      .from('attendance_logs')
      .insert({
        student_id: cleanStudentId,
        purpose: cleanPurpose,
      })
      .select('id, student_id, log_date, check_in, check_out, purpose, created_at')
      .single();

    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Failed to check in student.') };
    }
    return { data: data as DbAttendanceLog, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to check in student.') };
  }
}

/**
 * Checks a student out by updating check_out (UTC ISO string) on the SAME open row.
 * Never inserts a new row. Blocks if no open visit exists.
 */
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
  if (!openCheck.data) {
    return {
      data: null,
      error: 'No open visit found for this student. Check-out is only allowed when checked in.',
    };
  }

  return checkOutLogById(openCheck.data.id);
}

/**
 * Updates check_out (UTC ISO string) on a specific open attendance_logs row.
 * Never creates a new row. Blocks if row is already checked out or missing.
 */
export async function checkOutLogById(logId: string): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const cleanLogId = logId.trim();
  if (!cleanLogId) {
    return { data: null, error: 'Invalid attendance log ID.' };
  }

  try {
    // Verify row is still open
    const { data: existing, error: readError } = await supabase
      .from('attendance_logs')
      .select('id, check_out')
      .eq('id', cleanLogId)
      .maybeSingle();

    if (readError) {
      return {
        data: null,
        error: formatSupabaseError(readError, 'Could not verify attendance row.'),
      };
    }
    if (!existing) {
      return { data: null, error: 'No matching attendance visit was found.' };
    }
    if (existing.check_out !== null) {
      return {
        data: null,
        error: `This visit was already checked out at ${formatIstTime12h(existing.check_out)} IST.`,
      };
    }

    const nowUtc = new Date().toISOString();
    const { data, error } = await supabase
      .from('attendance_logs')
      .update({ check_out: nowUtc })
      .eq('id', cleanLogId)
      .is('check_out', null)
      .select('id, student_id, log_date, check_in, check_out, purpose, created_at')
      .maybeSingle();

    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Failed to save check-out time.') };
    }
    if (!data) {
      return {
        data: null,
        error: 'No open visit was updated. The student may have already checked out.',
      };
    }
    return { data: data as DbAttendanceLog, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to save check-out time.') };
  }
}

export async function updateAttendancePurpose(
  logId: string,
  purpose: string
): Promise<DbResult<DbAttendanceLog>> {
  const cfgErr = ensureConfigured<DbAttendanceLog>();
  if (cfgErr) return cfgErr;

  const cleanPurpose = purpose.trim();
  if (cleanPurpose.length < 3) {
    return {
      data: null,
      error: 'Purpose of visit must be at least 3 characters long.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('attendance_logs')
      .update({ purpose: cleanPurpose })
      .eq('id', logId)
      .select('id, student_id, log_date, check_in, check_out, purpose, created_at')
      .single();

    if (error) {
      return { data: null, error: formatSupabaseError(error, 'Failed to update purpose.') };
    }
    return { data: data as DbAttendanceLog, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err, 'Failed to update purpose.') };
  }
}

/* ========================================================================== */
/* View daily_sheet: Date, Name, Check-in, Check-out, Purpose                 */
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
    const { data, error } = await supabase
      .from('daily_sheet')
      .select('Date, Name, "Check-in", "Check-out", Purpose')
      .eq('Date', cleanDate);

    if (error) {
      return {
        data: null,
        error: formatSupabaseError(error, `Could not load daily sheet for ${cleanDate}.`),
      };
    }
    return { data: (data ?? []) as DbDailySheetRow[], error: null };
  } catch (err) {
    return {
      data: null,
      error: formatSupabaseError(err, `Could not load daily sheet for ${cleanDate}.`),
    };
  }
}
