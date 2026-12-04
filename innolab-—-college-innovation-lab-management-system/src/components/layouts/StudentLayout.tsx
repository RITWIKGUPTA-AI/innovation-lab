import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  PlusCircle,
  CalendarDays,
  Crosshair,
  LogOut,
  ArrowLeft,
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
  { label: 'Book', path: '/student/book', icon: PlusCircle },
  { label: 'Bookings', path: '/student/bookings', icon: CalendarDays },
  { label: 'Check-in', path: '/student/check-in', icon: Crosshair },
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
  const { currentStudent, logoutStudent } = useLab();

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Main responsive container */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8 flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar Navigation (replaces bottom tabs cleanly on desktop) */}
        {!hideBottomNav && (
          <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col justify-between bg-white border border-slate-200 rounded-2xl p-4 h-fit sticky top-6">
            <div>
              <div className="pb-4 mb-4 border-b border-slate-100">
                <BrandMark subtitle="Student Portal" />
              </div>

              <div className="mb-4 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#0B162C] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {currentStudent.initials}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0B162C] truncate">
                    {currentStudent.fullName}
                  </p>
                  <p className="text-xs font-mono text-slate-500">
                    {currentStudent.rollNumber}
                  </p>
                </div>
              </div>

              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.path || pathname.startsWith(item.path + '/');
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0B162C] text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B162C]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 mt-6 border-t border-slate-100 space-y-1">
              <Link
                to="/login"
                onClick={() => logoutStudent()}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-[#0B162C] hover:bg-slate-100 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Switch / Sign Out</span>
              </Link>
            </div>
          </aside>
        )}

        {/* Primary Content Column */}
        <main className="flex-1 min-w-0">
          {/* Mobile / Tablet Header matching Stitch screenshots */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            {headerVariant === 'brand' ? (
              <header className="px-4 sm:px-6 h-14 border-b border-slate-100 flex items-center justify-between gap-4 bg-white">
                <Link to="/student/dashboard" className="shrink-0">
                  <BrandMark size="sm" />
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono text-xs font-semibold tabular-nums">
                    {currentStudent.rollNumber}
                  </span>
                  <Link
                    to="/login"
                    title="Student Account"
                    className="w-8 h-8 rounded-full bg-[#0B162C] text-white text-xs font-bold flex items-center justify-center hover:opacity-90 transition-opacity"
                  >
                    {currentStudent.initials}
                  </Link>
                </div>
              </header>
            ) : (
              <header className="px-4 sm:px-6 py-3.5 border-b border-slate-100 flex items-center gap-3 bg-white">
                <button
                  type="button"
                  onClick={() => navigate(backTo)}
                  className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-[#0B162C] shrink-0 transition-colors"
                  aria-label="Go back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-[15px] font-bold text-[#0B162C] truncate">
                    {backTitle}
                  </h1>
                  {backSubtitle && (
                    <p className="text-xs text-slate-500 truncate">{backSubtitle}</p>
                  )}
                </div>
              </header>
            )}

            <div className="p-4 sm:p-6">{children}</div>
          </div>
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar matching Stitch */}
      {!hideBottomNav && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200">
          <div className="max-w-md mx-auto grid grid-cols-4 h-16">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.path || pathname.startsWith(item.path + '/');
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                    active ? 'text-[#0B162C] font-semibold' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                  <span className="text-[11px] leading-none">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
