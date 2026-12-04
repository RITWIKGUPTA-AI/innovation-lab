import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LabProvider, useLab } from './context/LabContext';
import { StaffRole } from './types/lab';

// Student Pages
import { StudentRegistrationPage } from './pages/student/StudentRegistrationPage';
import { StudentLoginPage } from './pages/student/StudentLoginPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { NewBookingPage } from './pages/student/NewBookingPage';
import { BookingConfirmationPage } from './pages/student/BookingConfirmationPage';
import { MyBookingsPage } from './pages/student/MyBookingsPage';
import { GpsCheckInPage } from './pages/student/GpsCheckInPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';
import { ToastViewport } from './components/common/ToastViewport';

// Admin Pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { BookingManagementPage } from './pages/admin/BookingManagementPage';
import { StudentManagementPage } from './pages/admin/StudentManagementPage';
import { SectionManagementPage } from './pages/admin/SectionManagementPage';
import { TimeSlotManagementPage } from './pages/admin/TimeSlotManagementPage';
import { LabSettingsPage } from './pages/admin/LabSettingsPage';
import { ReportsAnalyticsPage } from './pages/admin/ReportsAnalyticsPage';

// Lab In-Charge Pages
import { DailySchedulePage } from './pages/incharge/DailySchedulePage';
import { BookingVerificationPage } from './pages/incharge/BookingVerificationPage';
import { ManualCheckInPage } from './pages/incharge/ManualCheckInPage';

const HomeRedirect: React.FC = () => {
  const { isStudentAuthenticated, isAdminAuthenticated, isInChargeAuthenticated } = useLab();

  if (isStudentAuthenticated) {
    return <Navigate to="/student/dashboard" replace />;
  }
  if (isAdminAuthenticated) {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (isInChargeAuthenticated) {
    return <Navigate to="/incharge/schedule" replace />;
  }
  return <Navigate to="/login" replace />;
};

const RequireStudentAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isStudentAuthenticated } = useLab();
  const location = useLocation();

  if (!isStudentAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
};

const RequireStaffAuth: React.FC<{
  allowedRole: StaffRole;
  children: React.ReactElement;
}> = ({ allowedRole, children }) => {
  const { currentStaff } = useLab();
  const location = useLocation();

  if (!currentStaff || currentStaff.role !== allowedRole) {
    return (
      <Navigate
        to={`/admin/login?role=${allowedRole}`}
        replace
        state={{ from: location.pathname, role: allowedRole }}
      />
    );
  }
  return children;
};

export default function App() {
  return (
    <LabProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          {/* Public Auth Entry Routes */}
          <Route path="/login" element={<StudentLoginPage />} />
          <Route path="/register" element={<StudentRegistrationPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Protected Student Portal */}
          <Route
            path="/student/dashboard"
            element={
              <RequireStudentAuth>
                <StudentDashboardPage />
              </RequireStudentAuth>
            }
          />
          <Route
            path="/student/book"
            element={
              <RequireStudentAuth>
                <NewBookingPage />
              </RequireStudentAuth>
            }
          />
          <Route
            path="/student/confirmation"
            element={
              <RequireStudentAuth>
                <BookingConfirmationPage />
              </RequireStudentAuth>
            }
          />
          <Route
            path="/student/confirmation/:bookingId"
            element={
              <RequireStudentAuth>
                <BookingConfirmationPage />
              </RequireStudentAuth>
            }
          />
          <Route
            path="/student/bookings"
            element={
              <RequireStudentAuth>
                <MyBookingsPage />
              </RequireStudentAuth>
            }
          />
          <Route
            path="/student/check-in"
            element={
              <RequireStudentAuth>
                <GpsCheckInPage />
              </RequireStudentAuth>
            }
          />
          <Route
            path="/student/check-in/:bookingId"
            element={
              <RequireStudentAuth>
                <GpsCheckInPage />
              </RequireStudentAuth>
            }
          />
          <Route
            path="/student/profile"
            element={
              <RequireStudentAuth>
                <StudentProfilePage />
              </RequireStudentAuth>
            }
          />

          {/* Protected Admin Console */}
          <Route
            path="/admin/dashboard"
            element={
              <RequireStaffAuth allowedRole="admin">
                <AdminDashboardPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <RequireStaffAuth allowedRole="admin">
                <BookingManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/students"
            element={
              <RequireStaffAuth allowedRole="admin">
                <StudentManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/sections"
            element={
              <RequireStaffAuth allowedRole="admin">
                <SectionManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/slots"
            element={
              <RequireStaffAuth allowedRole="admin">
                <TimeSlotManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequireStaffAuth allowedRole="admin">
                <LabSettingsPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <RequireStaffAuth allowedRole="admin">
                <ReportsAnalyticsPage />
              </RequireStaffAuth>
            }
          />

          {/* Protected Lab In-Charge Desk */}
          <Route
            path="/incharge/schedule"
            element={
              <RequireStaffAuth allowedRole="incharge">
                <DailySchedulePage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/incharge/verify"
            element={
              <RequireStaffAuth allowedRole="incharge">
                <BookingVerificationPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/incharge/manual-checkin"
            element={
              <RequireStaffAuth allowedRole="incharge">
                <ManualCheckInPage />
              </RequireStaffAuth>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
        <ToastViewport />
      </BrowserRouter>
    </LabProvider>
  );
}
