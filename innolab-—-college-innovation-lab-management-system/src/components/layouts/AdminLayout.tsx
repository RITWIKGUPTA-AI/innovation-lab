import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarCheck2,
  Users,
  Cpu,
  Clock,
  Settings,
  BarChart3,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { BrandMark } from '../common/BrandMark';
import { useLab } from '../../context/LabContext';

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const ADMIN_NAV = [
  { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Bookings', path: '/admin/bookings', icon: CalendarCheck2 },
  { label: 'Students', path: '/admin/students', icon: Users },
  { label: 'Sections', path: '/admin/sections', icon: Cpu },
  { label: 'Time Slots', path: '/admin/slots', icon: Clock },
  { label: 'Lab Settings', path: '/admin/settings', icon: Settings },
  { label: 'Reports & Analytics', path: '/admin/reports', icon: BarChart3 },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  title,
  subtitle,
  actions,
  children,
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logoutAdmin } = useLab();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const renderNavLinks = (onSelect?: () => void) => (
    <nav className="space-y-1">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.path;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onSelect}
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
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col justify-between bg-white border-r border-slate-200 p-5 min-h-[calc(100vh-40px)]">
        <div>
          <div className="pb-5 mb-5 border-b border-slate-100">
            <BrandMark subtitle="Admin Console" />
          </div>
          {renderNavLinks()}
        </div>

        <div className="pt-5 mt-6 border-t border-slate-100 space-y-3">
          <div className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
            <p className="text-xs font-semibold text-[#0B162C]">Dr. Arvind Menon</p>
            <p className="text-[11px] text-slate-500">Lab Administrator</p>
          </div>
          <button
            type="button"
            onClick={() => {
              logoutAdmin();
              navigate('/admin/login');
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-[#0B162C] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full p-5 flex flex-col justify-between shadow-xl z-10">
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                <BrandMark subtitle="Admin Console" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderNavLinks(() => setDrawerOpen(false))}
            </div>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                logoutAdmin();
                navigate('/admin/login');
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Open admin navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#0B162C] tracking-tight truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
        </header>

        <main className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
};
