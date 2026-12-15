export type { DbStudent, DbAttendanceLog, DbDailySheetRow, DbResult } from '../lib/db';

export type BookingStatus =
  | 'Booked'
  | 'Checked-in'
  | 'Checked-out'
  | 'Cancelled'
  | 'No-show'
  | 'Manual Pending';

export type CheckInMethod = 'GPS' | 'Manual' | 'Verification Desk' | null;

export type SectionStatus = 'Open' | 'Maintenance' | 'Closed';

export type StaffRole = 'admin' | 'incharge';

export interface AuthUserProfile {
  id: string;
  email: string;
  displayName: string;
  initials: string;
}

export interface Student {
  id: string; // Supabase students.id (uuid)
  name: string; // Supabase students.name
  fullName: string; // alias for compatibility with existing views
  email: string; // Supabase students.email (unique, lowercased)
  phone: string; // Supabase students.phone (unique)
  createdAt: string; // Supabase students.created_at (UTC ISO)
  registeredAt: string; // formatted in IST
  initials: string;
  totalBookings: number;
  completedVisits: number;
  hasOpenVisit: boolean;
  openLogId: string | null;
  status: 'Active' | 'Checked-in';
}

export interface LabSection {
  id: string;
  shortName: string;
  name: string;
  description: string;
  totalSeats: number;
  freeSeats: number;
  seatPrefix: string;
  status: SectionStatus;
  supervisor: string;
  equipment: string[];
  maintenanceNote?: string;
  imageUrl?: string;
}

export interface TimeSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  enabled: boolean;
  defaultCapacity: number;
  seatsLeftBySection: Record<string, number>;
}

/**
 * Enriched representation of a Supabase `attendance_logs` row joined with `students`.
 */
export interface Booking {
  id: string; // attendance_logs.id (uuid)
  refCode: string; // short readable code derived from uuid
  studentId: string; // attendance_logs.student_id (FK -> students.id)
  studentName: string; // students.name
  studentEmail: string; // students.email
  studentPhone: string; // students.phone
  date: string; // attendance_logs.log_date (YYYY-MM-DD)
  displayDate: string; // formatted date (e.g., "04 Dec 2026")
  checkInIso: string; // attendance_logs.check_in (UTC)
  checkOutIso: string | null; // attendance_logs.check_out (UTC | null)
  checkInIst: string; // IST 12-hour format (e.g., "02:15 PM")
  checkOutIst: string | null; // IST 12-hour format or null if open
  purpose: string; // attendance_logs.purpose
  reason: string; // alias of purpose
  status: 'Checked-in' | 'Checked-out';
  createdAt: string; // attendance_logs.created_at (UTC)
  sectionName: string;
  durationLabel: string;
  checkInMethod?: string;
  geoDistanceMeters?: number;
  geoAccuracyMeters?: number;
  geoVerifiedAt?: string;
}

export interface LabNotice {
  id: string;
  title: string;
  message: string;
  type: 'maintenance' | 'policy' | 'general';
  active: boolean;
  createdAt: string;
}

export interface LabSettings {
  labName: string;
  institutionName: string;
  geofenceRadiusMeters: number;
  latitude: number;
  longitude: number;
  locationConfigured?: boolean;
  checkInWindowMinutes: number;
  maxActiveBookingsPerStudent: number;
  advanceBookingDays: number;
  autoNoShowCutoffMinutes: number;
  requirePinForLogin: boolean;
  allowManualOverride: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info';
}

export interface GoogleSheetsConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  permanentSheetName: string;
  dailySheetName: string;
  lastPermanentSyncAt?: string;
  lastDailySyncAt?: string;
  lastSyncedBy?: string;
}

