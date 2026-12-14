import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Read Supabase public config & optional server-only service key
const SUPABASE_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ''
).trim();
const SUPABASE_ANON_KEY = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

// Server-side HMAC session secret (in-memory random fallback when unset)
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const revokedTokenIds = new Map<string, number>();

// Persistent SQLite database stored inside git-ignored ./data directory
const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
const DB_PATH = path.join(DATA_DIR, 'innolab.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    supabase_id TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS attendance_logs (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    log_date TEXT NOT NULL,
    check_in TEXT NOT NULL,
    check_out TEXT,
    purpose TEXT NOT NULL,
    supabase_id TEXT,
    supabase_checkout_synced INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_logs_student_open
    ON attendance_logs(student_id, check_out);
  CREATE INDEX IF NOT EXISTS idx_logs_date
    ON attendance_logs(log_date);
`);

interface StudentRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  password_salt: string;
  supabase_id: string | null;
  created_at: string;
}

interface PublicStudent {
  id: string;
  name: string;
  email: string;
  phone: string;
  created_at: string;
}

interface AttendanceLogRow {
  id: string;
  student_id: string;
  log_date: string;
  check_in: string;
  check_out: string | null;
  purpose: string;
  supabase_id: string | null;
  supabase_checkout_synced: number;
  created_at: string;
}

interface PublicAttendanceLog {
  id: string;
  student_id: string;
  log_date: string;
  check_in: string;
  check_out: string | null;
  purpose: string;
  created_at: string;
}

interface AuthenticatedStudentRequest extends Request {
  studentId?: string;
  tokenJti?: string;
  tokenExp?: number;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toPublicStudent(row: StudentRow): PublicStudent {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    created_at: row.created_at,
  };
}

function toPublicLog(row: AttendanceLogRow): PublicAttendanceLog {
  return {
    id: row.id,
    student_id: row.student_id,
    log_date: row.log_date,
    check_in: row.check_in,
    check_out: row.check_out,
    purpose: row.purpose,
    created_at: row.created_at,
  };
}

function getIstIsoDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function formatIstTime12h(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

// Password hashing with scrypt + random salt + timing-safe comparison
function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// Compact HMAC-SHA256 Bearer token signing/verification
function signStudentToken(studentId: string): string {
  const now = Date.now();
  const payload = {
    sub: studentId,
    role: 'student',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function verifyStudentToken(
  token: string
): { studentId: string; jti: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }
  if (expectedSig.length !== actualSig.length) return null;
  if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { sub?: unknown; role?: unknown; jti?: unknown; exp?: unknown };
    if (
      typeof parsed.sub !== 'string' ||
      parsed.role !== 'student' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    return { studentId: parsed.sub, jti: parsed.jti, exp: parsed.exp };
  } catch {
    return null;
  }
}

function extractBearer(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function requireStudentAuth(
  req: AuthenticatedStudentRequest,
  res: Response,
  next: NextFunction
) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in as a student to continue.' });
    return;
  }
  const verified = verifyStudentToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Your student session expired. Please sign in again.' });
    return;
  }
  req.studentId = verified.studentId;
  req.tokenJti = verified.jti;
  req.tokenExp = verified.exp;
  next();
}

// Lightweight in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function rateLimitAuth(req: Request, res: Response, next: NextFunction) {
  const ip =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (entry.count >= 40) {
    res
      .status(429)
      .json({ error: 'Too many attempts. Please wait a minute and try again.' });
    return;
  }
  entry.count += 1;
  next();
}

// Periodically prune expired revoked tokens and rate-limit buckets
setInterval(() => {
  const now = Date.now();
  for (const [jti, exp] of revokedTokenIds.entries()) {
    if (now > exp) revokedTokenIds.delete(jti);
  }
  for (const [ip, entry] of authAttempts.entries()) {
    if (now > entry.resetAt) authAttempts.delete(ip);
  }
}, 5 * 60_000).unref();

// Optional Supabase client helper (server service key OR verified staff JWT)
function makeSupabaseAdminClient(staffJwt?: string) {
  if (!SUPABASE_URL) return null;
  if (staffJwt && SUPABASE_ANON_KEY) {
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${staffJwt}` } },
    });
  }
  if (SUPABASE_SERVICE_ROLE_KEY) {
    return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return null;
}

// Sync unsynced SQLite students & attendance logs into Supabase PostgreSQL
async function syncLocalToSupabase(staffJwt?: string): Promise<{
  syncedStudents: number;
  syncedLogs: number;
  syncedCheckouts: number;
}> {
  const client = makeSupabaseAdminClient(staffJwt);
  if (!client) {
    return { syncedStudents: 0, syncedLogs: 0, syncedCheckouts: 0 };
  }

  let syncedStudents = 0;
  let syncedLogs = 0;
  let syncedCheckouts = 0;

  const unsyncedStudents = db
    .prepare('SELECT * FROM students WHERE supabase_id IS NULL ORDER BY created_at ASC')
    .all() as unknown as StudentRow[];

  const setStudentSynced = db.prepare(
    'UPDATE students SET supabase_id = ? WHERE id = ?'
  );

  for (const stu of unsyncedStudents) {
    // Check if student already exists remotely by email or phone
    const { data: byEmail } = await client
      .from('students')
      .select('id')
      .eq('email', stu.email)
      .maybeSingle();

    if (byEmail?.id) {
      setStudentSynced.run(String(byEmail.id), stu.id);
      syncedStudents += 1;
      continue;
    }

    const { data: byPhone } = await client
      .from('students')
      .select('id')
      .eq('phone', stu.phone)
      .maybeSingle();

    if (byPhone?.id) {
      setStudentSynced.run(String(byPhone.id), stu.id);
      syncedStudents += 1;
      continue;
    }

    const { data: inserted, error: insertErr } = await client
      .from('students')
      .insert({
        name: stu.name,
        email: stu.email,
        phone: stu.phone,
      })
      .select('id')
      .single();

    if (!insertErr && inserted?.id) {
      setStudentSynced.run(String(inserted.id), stu.id);
      syncedStudents += 1;
    }
  }

  // Sync unsynced attendance_logs (insert ONLY student_id + purpose so DB sets check_in/log_date)
  const unsyncedLogs = db
    .prepare(
      `SELECT l.*, s.supabase_id AS student_supabase_id
       FROM attendance_logs l
       JOIN students s ON s.id = l.student_id
       WHERE l.supabase_id IS NULL AND s.supabase_id IS NOT NULL
       ORDER BY l.check_in ASC`
    )
    .all() as unknown as Array<AttendanceLogRow & { student_supabase_id: string }>;

  const setLogSynced = db.prepare(
    'UPDATE attendance_logs SET supabase_id = ?, supabase_checkout_synced = ? WHERE id = ?'
  );

  for (const log of unsyncedLogs) {
    const { data: insertedLog, error: logErr } = await client
      .from('attendance_logs')
      .insert({
        student_id: log.student_supabase_id,
        purpose: log.purpose,
      })
      .select('id')
      .single();

    if (!logErr && insertedLog?.id) {
      const remoteLogId = String(insertedLog.id);
      let checkoutDone = 0;
      if (log.check_out) {
        const { error: outErr } = await client
          .from('attendance_logs')
          .update({ check_out: log.check_out })
          .eq('id', remoteLogId)
          .is('check_out', null);
        if (!outErr) {
          checkoutDone = 1;
          syncedCheckouts += 1;
        }
      }
      setLogSynced.run(remoteLogId, checkoutDone, log.id);
      syncedLogs += 1;
    }
  }

  // Sync any check-outs on previously synced open logs
  const pendingCheckouts = db
    .prepare(
      `SELECT id, supabase_id, check_out
       FROM attendance_logs
       WHERE supabase_id IS NOT NULL
         AND check_out IS NOT NULL
         AND supabase_checkout_synced = 0`
    )
    .all() as unknown as Array<{
    id: string;
    supabase_id: string;
    check_out: string;
  }>;

  const markCheckoutSynced = db.prepare(
    'UPDATE attendance_logs SET supabase_checkout_synced = 1 WHERE id = ?'
  );

  for (const row of pendingCheckouts) {
    const { error: outErr } = await client
      .from('attendance_logs')
      .update({ check_out: row.check_out })
      .eq('id', row.supabase_id)
      .is('check_out', null);

    if (!outErr) {
      markCheckoutSynced.run(row.id);
      syncedCheckouts += 1;
    }
  }

  return { syncedStudents, syncedLogs, syncedCheckouts };
}

function formatSqliteConstraintError(err: unknown): string | null {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  if (lower.includes('unique constraint failed')) {
    if (lower.includes('students.email')) {
      return 'A student with this email address is already registered.';
    }
    if (lower.includes('students.phone')) {
      return 'A student with this phone number is already registered.';
    }
    return 'A student with this email or phone number is already registered.';
  }
  return null;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Minimal safe headers (do NOT set X-Frame-Options because preview runs inside an iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

/* ========================================================================== */
/* Student Self-Registration, Auth, Check-In & Check-Out API                  */
/* ========================================================================== */

app.post('/api/student/register', rateLimitAuth, async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 120) {
    res.status(400).json({ error: 'Student name must be between 2 and 120 characters.' });
    return;
  }
  if (!EMAIL_PATTERN.test(email) || email.length > 160) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    res.status(400).json({ error: 'Please enter a valid phone number (7–15 digits).' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }

  const existingEmail = db
    .prepare('SELECT id FROM students WHERE email = ?')
    .get(email) as { id: string } | undefined;
  if (existingEmail) {
    res
      .status(409)
      .json({ error: 'A student with this email address is already registered.' });
    return;
  }

  const existingPhone = db
    .prepare('SELECT id FROM students WHERE phone = ?')
    .get(phone) as { id: string } | undefined;
  if (existingPhone) {
    res
      .status(409)
      .json({ error: 'A student with this phone number is already registered.' });
    return;
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const { salt, hash } = hashPassword(password);

  try {
    db.prepare(
      `INSERT INTO students (id, name, email, phone, password_hash, password_salt, supabase_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`
    ).run(id, name, email, phone, hash, salt, createdAt);
  } catch (err) {
    const dup = formatSqliteConstraintError(err);
    if (dup) {
      res.status(409).json({ error: dup });
      return;
    }
    res.status(500).json({ error: 'Could not save student registration. Please try again.' });
    return;
  }

  // Optional real-time mirror to Supabase when server service role key is configured
  if (SUPABASE_SERVICE_ROLE_KEY) {
    syncLocalToSupabase().catch(() => {
      // Student is already safely persisted in local DB; staff login will also sync.
    });
  }

  const saved = db
    .prepare('SELECT * FROM students WHERE id = ?')
    .get(id) as unknown as StudentRow;

  const token = signStudentToken(saved.id);
  res.status(201).json({
    token,
    student: toPublicStudent(saved),
  });
});

app.post('/api/student/login', rateLimitAuth, (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_PATTERN.test(email) || !password) {
    res.status(400).json({ error: 'Please enter your registered email and password.' });
    return;
  }

  const row = db
    .prepare('SELECT * FROM students WHERE email = ?')
    .get(email) as unknown as StudentRow | undefined;

  if (!row || !verifyPassword(password, row.password_salt, row.password_hash)) {
    res.status(401).json({
      error: 'Invalid email or password. If you are a new student, please register first.',
    });
    return;
  }

  const logs = db
    .prepare('SELECT * FROM attendance_logs WHERE student_id = ? ORDER BY check_in DESC')
    .all(row.id) as unknown as AttendanceLogRow[];

  const token = signStudentToken(row.id);
  res.json({
    token,
    student: toPublicStudent(row),
    logs: logs.map(toPublicLog),
  });
});

app.post('/api/student/logout', (req, res) => {
  const token = extractBearer(req);
  if (token) {
    const verified = verifyStudentToken(token);
    if (verified) {
      revokedTokenIds.set(verified.jti, verified.exp);
    }
  }
  res.json({ ok: true });
});

app.get('/api/student/me', requireStudentAuth, (req: AuthenticatedStudentRequest, res) => {
  const row = db
    .prepare('SELECT * FROM students WHERE id = ?')
    .get(req.studentId!) as unknown as StudentRow | undefined;
  if (!row) {
    res.status(404).json({ error: 'Student account not found.' });
    return;
  }
  const logs = db
    .prepare('SELECT * FROM attendance_logs WHERE student_id = ? ORDER BY check_in DESC')
    .all(row.id) as unknown as AttendanceLogRow[];

  res.json({
    student: toPublicStudent(row),
    logs: logs.map(toPublicLog),
  });
});

app.patch(
  '/api/student/profile',
  requireStudentAuth,
  (req: AuthenticatedStudentRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({ error: 'Student name must be at least 2 characters long.' });
      return;
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 160) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      res.status(400).json({ error: 'Please enter a valid phone number (7–15 digits).' });
      return;
    }

    try {
      db.prepare('UPDATE students SET name = ?, email = ?, phone = ? WHERE id = ?').run(
        name,
        email,
        phone,
        req.studentId!
      );
    } catch (err) {
      const dup = formatSqliteConstraintError(err);
      if (dup) {
        res.status(409).json({ error: dup });
        return;
      }
      res.status(500).json({ error: 'Failed to update student profile.' });
      return;
    }

    const updated = db
      .prepare('SELECT * FROM students WHERE id = ?')
      .get(req.studentId!) as unknown as StudentRow | undefined;
    if (!updated) {
      res.status(404).json({ error: 'Student record not found.' });
      return;
    }

    res.json({ student: toPublicStudent(updated) });
  }
);

app.post(
  '/api/student/check-in',
  requireStudentAuth,
  (req: AuthenticatedStudentRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : '';

    if (purpose.length < 3 || purpose.length > 300) {
      res
        .status(400)
        .json({ error: 'Please enter a purpose of visit (3–300 characters).' });
      return;
    }

    // Block check-in if student already has an open visit
    const existingOpen = db
      .prepare(
        `SELECT * FROM attendance_logs
         WHERE student_id = ? AND check_out IS NULL
         ORDER BY check_in DESC LIMIT 1`
      )
      .get(req.studentId!) as unknown as AttendanceLogRow | undefined;

    if (existingOpen) {
      const timeLabel = formatIstTime12h(existingOpen.check_in);
      res.status(409).json({
        error: `You already have an open visit (checked in at ${timeLabel} IST). Please check out before checking in again.`,
      });
      return;
    }

    const id = crypto.randomUUID();
    const now = new Date();
    const nowUtc = now.toISOString();
    const logDate = getIstIsoDate(now);

    db.prepare(
      `INSERT INTO attendance_logs (id, student_id, log_date, check_in, check_out, purpose, supabase_id, supabase_checkout_synced, created_at)
       VALUES (?, ?, ?, ?, NULL, ?, NULL, 0, ?)`
    ).run(id, req.studentId!, logDate, nowUtc, purpose, nowUtc);

    if (SUPABASE_SERVICE_ROLE_KEY) {
      syncLocalToSupabase().catch(() => {});
    }

    const created = db
      .prepare('SELECT * FROM attendance_logs WHERE id = ?')
      .get(id) as unknown as AttendanceLogRow;

    res.status(201).json({ log: toPublicLog(created) });
  }
);

app.post(
  '/api/student/check-out',
  requireStudentAuth,
  (req: AuthenticatedStudentRequest, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const requestedLogId =
      typeof body.logId === 'string' ? body.logId.trim() : '';

    const openRow = requestedLogId
      ? (db
          .prepare(
            `SELECT * FROM attendance_logs
             WHERE id = ? AND student_id = ?`
          )
          .get(requestedLogId, req.studentId!) as unknown as AttendanceLogRow | undefined)
      : (db
          .prepare(
            `SELECT * FROM attendance_logs
             WHERE student_id = ? AND check_out IS NULL
             ORDER BY check_in DESC LIMIT 1`
          )
          .get(req.studentId!) as unknown as AttendanceLogRow | undefined);

    if (!openRow) {
      res.status(409).json({
        error: 'No open visit found. Check-out is only allowed when checked in.',
      });
      return;
    }
    if (openRow.check_out !== null) {
      res.status(409).json({
        error: `This visit was already checked out at ${formatIstTime12h(openRow.check_out)} IST.`,
      });
      return;
    }

    const nowUtc = new Date().toISOString();
    const result = db
      .prepare(
        `UPDATE attendance_logs
         SET check_out = ?
         WHERE id = ? AND student_id = ? AND check_out IS NULL`
      )
      .run(nowUtc, openRow.id, req.studentId!);

    if (Number(result.changes) === 0) {
      res.status(409).json({ error: 'This visit was already checked out.' });
      return;
    }

    if (SUPABASE_SERVICE_ROLE_KEY) {
      syncLocalToSupabase().catch(() => {});
    }

    const updated = db
      .prepare('SELECT * FROM attendance_logs WHERE id = ?')
      .get(openRow.id) as unknown as AttendanceLogRow;

    res.json({ log: toPublicLog(updated) });
  }
);

app.patch(
  '/api/student/logs/:logId/purpose',
  requireStudentAuth,
  (req: AuthenticatedStudentRequest, res) => {
    const logId = String(req.params.logId || '').trim();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : '';

    if (purpose.length < 3 || purpose.length > 300) {
      res
        .status(400)
        .json({ error: 'Purpose of visit must be between 3 and 300 characters.' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM attendance_logs WHERE id = ? AND student_id = ?')
      .get(logId, req.studentId!) as unknown as AttendanceLogRow | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Attendance visit not found.' });
      return;
    }

    db.prepare(
      'UPDATE attendance_logs SET purpose = ? WHERE id = ? AND student_id = ?'
    ).run(purpose, logId, req.studentId!);

    const updated = db
      .prepare('SELECT * FROM attendance_logs WHERE id = ?')
      .get(logId) as unknown as AttendanceLogRow;

    res.json({ log: toPublicLog(updated) });
  }
);

/* ========================================================================== */
/* Staff-Only Sync Route (Strictly requires verified Supabase Auth JWT)       */
/* ========================================================================== */

app.post('/api/staff/sync-to-supabase', async (req, res) => {
  const token = extractBearer(req);
  if (!token || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    res.status(401).json({ error: 'Staff Supabase session required.' });
    return;
  }

  try {
    const verifier = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await verifier.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired staff Supabase session.' });
      return;
    }

    const summary = await syncLocalToSupabase(token);
    res.json({ ok: true, ...summary });
  } catch {
    res.status(500).json({ error: 'Could not sync app registrations to Supabase.' });
  }
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

/* ========================================================================== */
/* Vite Dev Middleware / Production Static Serving                            */
/* ========================================================================== */

let viteMiddleware: express.RequestHandler | null = null;
let viteInitError: unknown = null;
let viteReadyPromise: Promise<void> | null = null;

function initFrontendMiddleware(): Promise<void> {
  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
    return Promise.resolve();
  }

  return (async () => {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteMiddleware = vite.middlewares as unknown as express.RequestHandler;
  })().catch((err) => {
    viteInitError = err;
    console.error('Failed to initialize Vite dev middleware:', err);
  });
}

if (!IS_PROD) {
  viteReadyPromise = initFrontendMiddleware();
  app.use(async (req, res, next) => {
    if (viteReadyPromise) {
      await viteReadyPromise;
    }
    if (viteInitError) {
      res.status(500).send('Frontend dev server failed to initialize.');
      return;
    }
    if (viteMiddleware) {
      viteMiddleware(req, res, next);
      return;
    }
    next();
  });
} else {
  void initFrontendMiddleware();
}

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`InnoLab server listening on http://0.0.0.0:${PORT}`);
});

server.on('error', (err) => {
  console.error('InnoLab server listen error:', err);
  process.exit(1);
});
