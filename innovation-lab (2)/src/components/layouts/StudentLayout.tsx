import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  PlusCircle,
  CalendarDays,
  Crosshair,
  LogOut,
  ArrowLeft,
  User,
  UserPlus,
  Loader2,
  ClipboardList,
  LayoutDashboard,
} from 'lucide-react';
import { useLab } from '../../context/LabContext';
import { BrandMark } from '../common/BrandMark';

interface StudentLayoutProps {
  children: React.ReactNode;
  headerVariant?: 'brand' | 'back';
  backTitle?: string;
  backSubtitle?: string;
  backTo?: string;
  hideBottomNav?: boolean;
}

const NAV_ITEMS = [
  { label: 'Home', path: '/student/dashboard', icon: Home },
  { label: 'Check In', path: '/student/book', icon: PlusCircle },
  { label: 'Visit History', path: '/student/bookings', icon: CalendarDays },
  { label: 'GPS Check-in', path: '/student/check-in', icon: Crosshair },
  { label: 'Student Profile', path: '/student/profile', icon: User },
];

export const StudentLayout: React.FC<StudentLayoutProps> = ({
  children,
  headerVariant = 'brand',
  backTitle,
  backSubtitle,
  backTo = '/student/dashboard',
  hideBottomNav = false,
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { currentStudent, authUser, isStaffAuthenticated, signOut, signingOut } = useLab();

  const handleSignOut = async () => {
    const res = await signOut();
    if (res.ok) {
      navigate('/login', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      {!hideBottomNav && (
        <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col justify-between bg-white border-r border-slate-200 p-5 min-h-screen sticky top-0 h-screen">
          <div>
            <div className="pb-5 mb-5 border-b border-slate-100">
              <Link to="/student/dashboard" className="inline-block">
                <BrandMark subtitle="Student Portal" />
              </Link>
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.path || pathname.startsWith(item.path + '/');
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#091426] text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#091426]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {isStaffAuthenticated && (
                <Link
                  to="/register"
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-teal-700 hover:bg-teal-50 transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Register Student</span>
                </Link>
              )}
            </nav>

            {isStaffAuthenticated && (
              <div className="mt-6 pt-5 border-t border-slate-100 space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Switch Desk
                </p>
                <Link
                  to="/incharge/schedule"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-[#091426] transition-colors"
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                  <span>Daily Sheet &amp; Desk</span>
                </Link>
                <Link
                  to="/admin/dashboard"
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-[#091426] transition-colors"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                  <span>Admin Console</span>
                </Link>
              </div>
            )}
          </div>

          <div className="pt-5 mt-6 border-t border-slate-100 space-y-3">
            {(authUser || currentStudent) && (
              <div className="flex items-center gap-3 px-2 py-1">
                <div className="w-9 h-9 rounded-lg bg-[#091426] text-teal-300 text-xs font-bold flex items-center justify-center shrink-0">
                  {authUser ? authUser.initials : currentStudent?.initials || 'ST'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#091426] truncate">
                    {authUser ? authUser.displayName : currentStudent?.name}
                  </p>
                  <p
                    className="text-[11px] text-slate-500 truncate"
                    title={authUser ? authUser.email : currentStudent?.email}
                  >
                    {authUser ? authUser.email : currentStudent?.email}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-[#091426] hover:bg-slate-100 disabled:opacity-50 transition-colors"
            >
              {signingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>{signingOut ? 'Signing Out…' : 'Logout'}</span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        {/* Top Context Header */}
        <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          {headerVariant === 'brand' ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <div className="lg:hidden">
                  <Link to="/student/dashboard">
                    <BrandMark size="sm" />
                  </Link>
                </div>
                <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500">
                  <span>Check-In Desk</span>
                  <span aria-hidden="true">/</span>
                  <span className="font-semibold text-[#091426]">
                    {NAV_ITEMS.find(
                      (i) => pathname === i.path || pathname.startsWith(i.path + '/')
                    )?.label || 'Workspace'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {currentStudent && (
                  <span className="hidden md:inline text-xs text-slate-500 truncate max-w-[220px]">
                    Active: <strong className="text-[#091426]">{currentStudent.name}</strong>
                  </span>
                )}
                {isStaffAuthenticated && (
                  <Link
                    to="/incharge/schedule"
                    className="lg:hidden px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700"
                  >
                    Daily Sheet
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#091426] disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{signingOut ? '…' : 'Logout'}</span>
                </button>
                <Link
                  to="/student/book"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>New Check-In</span>
                </Link>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between gap-4 w-full">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => navigate(backTo)}
                  className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-[#091426] shrink-0 transition-colors"
                  aria-label="Go back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-bold text-[#091426] truncate">
                    {backTitle}
                  </h1>
                  {backSubtitle && (
                    <p className="text-xs text-slate-500 truncate">{backSubtitle}</p>
                  )}
                </div>
              </div>
              {currentStudent && (
                <span className="hidden sm:inline text-xs text-slate-500 shrink-0 truncate max-w-[200px]">
                  {currentStudent.name}
                </span>
              )}
            </div>
          )}
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      {!hideBottomNav && (
        <nav className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200">
          <div className="max-w-md mx-auto grid grid-cols-5 h-14">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.path || pathname.startsWith(item.path + '/');
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                    active
                      ? 'text-[#091426] font-semibold'
                      : 'text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={active ? 2.25 : 1.75} />
                  <span className="text-[11px] leading-none whitespace-nowrap">
                    {item.label
                      .replace('Student ', '')
                      .replace('Visit ', '')
                      .replace('GPS ', '')}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
