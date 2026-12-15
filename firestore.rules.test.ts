/**
 * Payload-First Security TDD specification for InnoLab Firestore Rules.
 * Verifies all "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on student profile PII',
    operation: 'get',
    path: '/users/student_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-student PII read',
    operation: 'get',
    path: '/users/student_2',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow field & privilege escalation on user create',
    operation: 'create',
    path: '/users/student_1',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    payload: {
      name: 'Alice',
      email: 's1@college.edu',
      phone: '9876543210',
      status: 'active',
      isAdmin: true,
      createdAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Mutating immutable createdAt or status on user update',
    operation: 'update',
    path: '/users/student_1',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    payload: { status: 'blocked', name: 'Alice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified email spoofing write',
    operation: 'create',
    path: '/users/student_1',
    auth: { uid: 'student_1', email: 'ritwikgupta.302007@gmail.com', email_verified: false },
    payload: {
      name: 'Spoofed Admin',
      email: 'ritwikgupta.302007@gmail.com',
      phone: '9876543210',
      status: 'active',
      createdAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Oversized path variable ID poisoning (>128 chars)',
    operation: 'get',
    path: `/users/${'a'.repeat(200)}`,
    auth: { uid: 'a'.repeat(200), email: 's@college.edu', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Identity spoofing on attendance create',
    operation: 'create',
    path: '/attendance/log_1',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    payload: {
      studentId: 'student_2',
      logDate: '2026-12-15',
      purpose: 'Robotics work',
      checkOut: null,
      checkIn: 'REQUEST_TIME',
      createdAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphan attendance create without atomic openVisits lock',
    operation: 'create',
    path: '/attendance/log_orphan',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    payload: {
      studentId: 'student_1',
      logDate: '2026-12-15',
      purpose: 'Bypass openVisits lock',
      checkOut: null,
      checkIn: 'REQUEST_TIME',
      createdAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-spoofed checkIn timestamp on attendance create',
    operation: 'create',
    path: '/attendance/log_backdated',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    payload: {
      studentId: 'student_1',
      logDate: '2026-12-15',
      purpose: 'Backdated timestamp',
      checkOut: null,
      checkIn: '2020-01-01T00:00:00Z',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Mutating attendance after terminal checkOut state',
    operation: 'update',
    path: '/attendance/log_closed',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    payload: { checkOut: null },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Non-staff writing to staff collection or lab settings',
    operation: 'create',
    path: '/staff/student_1',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    payload: { role: 'admin', name: 'Hacker', email: 's1@college.edu' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unscoped attendance list query by student',
    operation: 'list',
    path: '/attendance',
    auth: { uid: 'student_1', email: 's1@college.edu', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
