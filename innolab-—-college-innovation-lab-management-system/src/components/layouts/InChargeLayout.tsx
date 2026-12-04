import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarClock, ShieldCheck, UserCheck } from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { useLab } from '../../context/LabContext';

interface InChargeLayoutProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const INCHARGE_NAV = [
  { label: 'Daily Schedule', path: '/incharge/schedule', icon: CalendarClock },
  { label: 'Booking Verification', path: '/incharge/verify', icon: ShieldCheck },
  { label: 'Manual Check-in', path: '/incharge/manual-checkin', icon: UserCheck },
];

export const InChargeLayout: React.FC<InChargeLayoutProps> = ({
  title,
  subtitle,
  actions,
  children,
}) => {
  const { pathname } = useLocation();
  const { manualRequests } = useLab();
  const pendingCount = manualRequests.filter((r) => r.status === 'Pending').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark subtitle="Lab In-Charge Desk" />

          <nav className="hidden md:flex items-center gap-1.5">
            {INCHARGE_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0B162C] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B162C]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.path === '/incharge/manual-checkin' && pendingCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        active ? 'bg-amber-400 text-[#0B162C]' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-semibold text-[#0B162C]">M. Venkatesh</p>
              <p className="text-[11px] text-slate-500">Duty Lab In-Charge</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#0B162C] text-white text-xs font-bold flex items-center justify-center">
              MV
            </div>
          </div>
        </div>

        {/* Mobile sub-nav */}
        <div className="md:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-1.5 overflow-x-auto bg-white">
          {INCHARGE_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#0B162C] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.path === '/incharge/manual-checkin' && pendingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-[#0B162C]">
                    {pendingCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Page Title Bar */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0B162C] tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2.5">{actions}</div>}
      </div>

      {/* Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 pb-12">
        {children}
      </main>
    </div>
  );
};
