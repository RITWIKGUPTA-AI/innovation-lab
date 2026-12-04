export type BookingStatus =
  | 'Booked'
  | 'Checked-in'
  | 'Cancelled'
  | 'No-show'
  | 'Manual Pending';

export type CheckInMethod = 'GPS' | 'Manual' | 'Verification Desk' | null;

export type SectionStatus = 'Open' | 'Maintenance' | 'Closed';

export type StaffRole = 'admin' | 'incharge';

export interface StaffUser {
  id: string;
  staffId: string;
  name: string;
  title: string;
  initials: string;
  role: StaffRole;
}

export interface Student {
  id: string;
  rollNumber: string;
  fullName: string;
  initials: string;
  department: string;
  year: string;
  email: string;
  pin?: string;
  status: 'Active' | 'Restricted';
  registeredAt: string;
  totalBookings: number;
  noShows: number;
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

export interface Booking {
  id: string;
  refCode: string;
  studentRoll: string;
  studentName: string;
  sectionId: string;
  sectionName: string;
  seatNumber: string;
  date: string; // YYYY-MM-DD
  displayDate: string; // e.g., "02 Dec 2026"
  slotId: string;
  slotLabel: string;
  reason: string;
  status: BookingStatus;
  checkInMethod: CheckInMethod;
  checkedInAt?: string;
  distanceMeters?: number;
  createdAt: string;
  notes?: string;
  requestedEquipment?: string[];
  teammates?: string;
}

export interface LabNotice {
  id: string;
  title: string;
  message: string;
  type: 'maintenance' | 'policy' | 'general';
  active: boolean;
  createdAt: string;
}

export interface ManualCheckInRequest {
  id: string;
  bookingRef: string;
  studentRoll: string;
  studentName: string;
  sectionName: string;
  seatNumber: string;
  slotLabel: string;
  reason: string;
  requestedAt: string;
  gpsDistanceMeters?: number;
  status: 'Pending' | 'Approved' | 'Declined';
  handledBy?: string;
}

export interface LabSettings {
  labName: string;
  institutionName: string;
  geofenceRadiusMeters: number;
  latitude: number;
  longitude: number;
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
