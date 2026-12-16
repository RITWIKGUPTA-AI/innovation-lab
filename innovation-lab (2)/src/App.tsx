import React, { Component, ErrorInfo, ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { LabProvider, useLab } from './context/LabContext';
import { BrandMark } from './components/common/BrandMark';

// Student / Check-In Desk Pages
import { StudentRegistrationPage } from './pages/student/StudentRegistrationPage';
import { StudentLoginPage } from './pages/student/StudentLoginPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { NewBookingPage } from './pages/student/NewBookingPage';
import { BookingConfirmationPage } from './pages/student/BookingConfirmationPage';
import { MyBookingsPage } from './pages/student/MyBookingsPage';
import { GpsCheckInPage } from './pages/student/GpsCheckInPage';
import { StudentProfilePage } from './pages/student/StudentProfilePage';
import { ToastViewport } from './components/common/ToastViewport';

// Admin Console Pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { BookingManagementPage } from './pages/admin/BookingManagementPage';
import { StudentManagementPage } from './pages/admin/StudentManagementPage';
import { SectionManagementPage } from './pages/admin/SectionManagementPage';
import { TimeSlotManagementPage } from './pages/admin/TimeSlotManagementPage';
import { LabSettingsPage } from './pages/admin/LabSettingsPage';
import { ReportsAnalyticsPage } from './pages/admin/ReportsAnalyticsPage';
import { GoogleSheetsPage } from './pages/admin/GoogleSheetsPage';

// Lab In-Charge / Daily Sheet Pages
import { DailySchedulePage } from './pages/incharge/DailySchedulePage';
import { BookingVerificationPage } from './pages/incharge/BookingVerificationPage';
import { ManualCheckInPage } from './pages/incharge/ManualCheckInPage';

const SessionLoadingScreen: React.FC = () => (
  <div className="min-h-screen bg-[#091426] flex flex-col items-center justify-center gap-4 text-white px-4">
    <BrandMark tone="light" />
    <div className="flex items-center gap-2.5 text-sm text-slate-300 mt-2">
      <Loader2 className="w-4 h-4 animate-spin text-teal-400" />
      <span>Restoring session…</span>
    </div>
  </div>
);

const HomeRedirect: React.FC = () => {
  const { isAuthenticated, isStaffAuthenticated, authLoading } = useLab();
  if (authLoading) return <SessionLoadingScreen />;
  if (isStaffAuthenticated) return <Navigate to="/admin/dashboard" replace />;
  if (isAuthenticated) return <Navigate to="/student/dashboard" replace />;
  return <Navigate to="/login" replace />;
};

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, authLoading } = useLab();
  const location = useLocation();

  if (authLoading) {
    return <SessionLoadingScreen />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
};

const RequireStaffAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isStaffAuthenticated, authLoading } = useLab();
  const location = useLocation();

  if (authLoading) {
    return <SessionLoadingScreen />;
  }
  if (!isStaffAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  return children;
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class FirestoreErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-[#091426]">
                  Something went wrong
                </h1>
                <p className="text-xs text-slate-600 mt-1 break-words">
                  {this.state.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <FirestoreErrorBoundary>
      <LabProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          {/* All Three Portal Entry Screens over the animated Innovation Lab backdrop */}
          <Route path="/login" element={<StudentLoginPage />} />
          <Route path="/register" element={<StudentRegistrationPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />

          {/* Protected Student / Check-In Portal */}
          <Route
            path="/student/dashboard"
            element={
              <RequireAuth>
                <StudentDashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/student/book"
            element={
              <RequireAuth>
                <NewBookingPage />
              </RequireAuth>
            }
          />
          <Route
            path="/student/confirmation"
            element={
              <RequireAuth>
                <BookingConfirmationPage />
              </RequireAuth>
            }
          />
          <Route
            path="/student/confirmation/:bookingId"
            element={
              <RequireAuth>
                <BookingConfirmationPage />
              </RequireAuth>
            }
          />
          <Route
            path="/student/bookings"
            element={
              <RequireAuth>
                <MyBookingsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/student/check-in"
            element={
              <RequireAuth>
                <GpsCheckInPage />
              </RequireAuth>
            }
          />
          <Route
            path="/student/check-in/:bookingId"
            element={
              <RequireAuth>
                <GpsCheckInPage />
              </RequireAuth>
            }
          />
          <Route
            path="/student/profile"
            element={
              <RequireAuth>
                <StudentProfilePage />
              </RequireAuth>
            }
          />

          {/* Protected Admin Console (Supabase Auth staff session required) */}
          <Route
            path="/admin/dashboard"
            element={
              <RequireStaffAuth>
                <AdminDashboardPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <RequireStaffAuth>
                <BookingManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/students"
            element={
              <RequireStaffAuth>
                <StudentManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/sections"
            element={
              <RequireStaffAuth>
                <SectionManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/slots"
            element={
              <RequireStaffAuth>
                <TimeSlotManagementPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequireStaffAuth>
                <LabSettingsPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <RequireStaffAuth>
                <ReportsAnalyticsPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/admin/sheets"
            element={
              <RequireStaffAuth>
                <GoogleSheetsPage />
              </RequireStaffAuth>
            }
          />

          {/* Protected Lab In-Charge / Daily Sheet Desk (Supabase Auth staff session required) */}
          <Route
            path="/incharge/schedule"
            element={
              <RequireStaffAuth>
                <DailySchedulePage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/incharge/verify"
            element={
              <RequireStaffAuth>
                <BookingVerificationPage />
              </RequireStaffAuth>
            }
          />
          <Route
            path="/incharge/manual-checkin"
            element={
              <RequireStaffAuth>
                <ManualCheckInPage />
              </RequireStaffAuth>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
        <ToastViewport />
      </BrowserRouter>
    </LabProvider>
    </FirestoreErrorBoundary>
  );
}
