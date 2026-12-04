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
  const { logoutAdmin, currentStaff } = useLab();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const staffName = currentStaff?.name || 'Dr. Arvind Menon';
  const staffTitle = currentStaff?.title || 'Lab Administrator';
  const staffInitials = currentStaff?.initials || 'AM';

  const handleSignOut = () => {
    logoutAdmin();
    navigate('/admin/login');
  };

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
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col justify-between bg-white border-r border-slate-200 p-5 min-h-screen sticky top-0 h-screen">
        <div>
          <div className="pb-5 mb-5 border-b border-slate-100">
            <Link to="/admin/dashboard" className="inline-block">
              <BrandMark subtitle="Admin Console" />
            </Link>
          </div>
          {renderNavLinks()}
        </div>

        <div className="pt-5 mt-6 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-9 h-9 rounded-lg bg-[#091426] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {staffInitials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#091426] truncate">{staffName}</p>
              <p className="text-xs text-slate-500 truncate">{staffTitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-[#091426] transition-colors"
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
                handleSignOut();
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
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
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
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Admin Console</span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-[#091426] truncate">{title}</span>
              </div>
            </div>
          </div>
          {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-[#091426] tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 mt-1">{subtitle}</p>
            )}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
};
