import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LabProvider } from './context/LabContext';
import { PortalUtilityBar } from './components/common/PortalUtilityBar';

// Student Pages (1-7)
import { StudentRegistrationPage } from './pages/student/StudentRegistrationPage';
import { StudentLoginPage } from './pages/student/StudentLoginPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { NewBookingPage } from './pages/student/NewBookingPage';
import { BookingConfirmationPage } from './pages/student/BookingConfirmationPage';
import { MyBookingsPage } from './pages/student/MyBookingsPage';
import { GpsCheckInPage } from './pages/student/GpsCheckInPage';

// Admin Pages (8-15)
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { BookingManagementPage } from './pages/admin/BookingManagementPage';
import { StudentManagementPage } from './pages/admin/StudentManagementPage';
import { SectionManagementPage } from './pages/admin/SectionManagementPage';
import { TimeSlotManagementPage } from './pages/admin/TimeSlotManagementPage';
import { LabSettingsPage } from './pages/admin/LabSettingsPage';
import { ReportsAnalyticsPage } from './pages/admin/ReportsAnalyticsPage';

// Lab In-Charge Pages (16-18)
import { DailySchedulePage } from './pages/incharge/DailySchedulePage';
import { BookingVerificationPage } from './pages/incharge/BookingVerificationPage';
import { ManualCheckInPage } from './pages/incharge/ManualCheckInPage';

export default function App() {
  return (
    <LabProvider>
      <BrowserRouter>
        <PortalUtilityBar />
        <Routes>
          <Route path="/" element={<Navigate to="/student/dashboard" replace />} />

          {/* Student Portal (7 pages) */}
          <Route path="/register" element={<StudentRegistrationPage />} />
          <Route path="/login" element={<StudentLoginPage />} />
          <Route path="/student/dashboard" element={<StudentDashboardPage />} />
          <Route path="/student/book" element={<NewBookingPage />} />
          <Route path="/student/confirmation" element={<BookingConfirmationPage />} />
          <Route
            path="/student/confirmation/:bookingId"
            element={<BookingConfirmationPage />}
          />
          <Route path="/student/bookings" element={<MyBookingsPage />} />
          <Route path="/student/check-in" element={<GpsCheckInPage />} />
          <Route path="/student/check-in/:bookingId" element={<GpsCheckInPage />} />

          {/* Admin Console (8 pages) */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/bookings" element={<BookingManagementPage />} />
          <Route path="/admin/students" element={<StudentManagementPage />} />
          <Route path="/admin/sections" element={<SectionManagementPage />} />
          <Route path="/admin/slots" element={<TimeSlotManagementPage />} />
          <Route path="/admin/settings" element={<LabSettingsPage />} />
          <Route path="/admin/reports" element={<ReportsAnalyticsPage />} />

          {/* Lab In-Charge Desk (3 pages) */}
          <Route path="/incharge/schedule" element={<DailySchedulePage />} />
          <Route path="/incharge/verify" element={<BookingVerificationPage />} />
          <Route path="/incharge/manual-checkin" element={<ManualCheckInPage />} />

          <Route path="*" element={<Navigate to="/student/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </LabProvider>
  );
}
