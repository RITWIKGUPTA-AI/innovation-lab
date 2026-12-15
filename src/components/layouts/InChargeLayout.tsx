import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  ShieldCheck,
  UserCheck,
  LogOut,
  Loader2,
} from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { useLab } from '../../context/LabContext';

interface InChargeLayoutProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const INCHARGE_NAV = [
  { label: 'Daily Sheet', path: '/incharge/schedule', icon: CalendarClock },
  { label: 'Scan & Verify', path: '/incharge/verify', icon: ShieldCheck },
  { label: 'Check-In / Out Desk', path: '/incharge/manual-checkin', icon: UserCheck },
];

export const InChargeLayout: React.FC<InChargeLayoutProps> = ({
  title,
  subtitle,
  actions,
  children,
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { openVisits, authUser, signOut, signingOut } = useLab();
  const openCount = openVisits.length;

  const staffName = authUser?.displayName || 'Lab Staff';
  const staffEmail = authUser?.email || '';
  const staffInitials = authUser?.initials || 'ST';

  const handleSignOut = async () => {
    const res = await signOut();
    if (res.ok) {
      navigate('/login', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          <Link to="/incharge/schedule" className="shrink-0">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {INCHARGE_NAV.map((item) => {
              const active = pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`inline-flex items-center gap-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#091426] font-semibold underline underline-offset-8 decoration-2 decoration-teal-600'
                      : 'text-slate-600 hover:text-[#091426]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.path === '/incharge/manual-checkin' && openCount > 0 && (
                    <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                      ({openCount})
                    </span>
                  )}
                </Link>
              );
            })}
            <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <Link
              to="/student/dashboard"
              className="text-xs font-medium text-slate-500 hover:text-[#091426] whitespace-nowrap"
            >
              Student Portal
            </Link>
            <Link
              to="/admin/sheets"
              className="text-xs font-medium text-slate-500 hover:text-[#091426] whitespace-nowrap"
            >
              Google Sheets
            </Link>
            <Link
              to="/admin/dashboard"
              className="text-xs font-medium text-slate-500 hover:text-[#091426] whitespace-nowrap"
            >
              Admin
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2.5">
              <div className="text-right">
                <p className="text-xs font-semibold text-[#091426] whitespace-nowrap">
                  {staffName}
                </p>
                <p
                  className="text-[11px] text-slate-500 whitespace-nowrap max-w-[160px] truncate"
                  title={staffEmail}
                >
                  {staffEmail}
                </p>
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#091426] text-teal-300 text-xs font-bold flex items-center justify-center">
                {staffInitials}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
            >
              {signingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              <span>{signingOut ? 'Signing Out…' : 'Logout'}</span>
            </button>
          </div>
        </div>

        {/* Mobile sub-nav */}
        <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-2 overflow-x-auto bg-white">
          {INCHARGE_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#091426] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.path === '/incharge/manual-checkin' && openCount > 0 && (
                  <span className="font-mono font-bold tabular-nums">({openCount})</span>
                )}
              </Link>
            );
          })}
          <Link
            to="/student/dashboard"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-600 whitespace-nowrap shrink-0"
          >
            Student Portal
          </Link>
          <Link
            to="/admin/sheets"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-600 whitespace-nowrap shrink-0"
          >
            Google Sheets
          </Link>
          <Link
            to="/admin/dashboard"
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-slate-600 whitespace-nowrap shrink-0"
          >
            Admin
          </Link>
        </div>
      </header>

      {/* Page Title Bar */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-6 pb-2 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#091426] tracking-tight">
            {title}
          </h1>
          {subtitle && <p className="text-xs sm:text-sm text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
      </div>

      {/* Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-4 pb-12">
        {children}
      </main>
    </div>
  );
};
