import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ShieldCheck, GraduationCap, ClipboardCheck, Layers } from 'lucide-react';

const ALL_PAGES = [
  {
    group: 'Student Portal (7)',
    items: [
      { label: '1. Registration', path: '/register' },
      { label: '2. Login', path: '/login' },
      { label: '3. Dashboard', path: '/student/dashboard' },
      { label: '4. New Booking', path: '/student/book' },
      { label: '5. Booking Confirmation', path: '/student/confirmation' },
      { label: '6. My Bookings', path: '/student/bookings' },
      { label: '7. GPS Check-in', path: '/student/check-in' },
    ],
  },
  {
    group: 'Admin Console (8)',
    items: [
      { label: '8. Admin Login', path: '/admin/login' },
      { label: '9. Admin Dashboard', path: '/admin/dashboard' },
      { label: '10. Booking Management', path: '/admin/bookings' },
      { label: '11. Student Management', path: '/admin/students' },
      { label: '12. Section Management', path: '/admin/sections' },
      { label: '13. Time Slot Management', path: '/admin/slots' },
      { label: '14. Lab Settings', path: '/admin/settings' },
      { label: '15. Reports & Analytics', path: '/admin/reports' },
    ],
  },
  {
    group: 'Lab In-Charge (3)',
    items: [
      { label: '16. Daily Schedule', path: '/incharge/schedule' },
      { label: '17. Booking Verification', path: '/incharge/verify' },
      { label: '18. Manual Check-in', path: '/incharge/manual-checkin' },
    ],
  },
];

export const PortalUtilityBar: React.FC = () => {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAdmin = pathname.startsWith('/admin');
  const isInCharge = pathname.startsWith('/incharge');
  const isStudent = !isAdmin && !isInCharge;

  return (
    <div className="no-print bg-[#0B162C] text-slate-300 border-b border-slate-800 relative z-50">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-10 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
          <Link
            to="/student/dashboard"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
              isStudent
                ? 'bg-white/15 text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Student</span>
          </Link>
          <Link
            to="/admin/dashboard"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
              isAdmin
                ? 'bg-white/15 text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin</span>
          </Link>
          <Link
            to="/incharge/schedule"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors ${
              isInCharge
                ? 'bg-white/15 text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Lab In-Charge</span>
          </Link>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/15 text-white font-medium whitespace-nowrap transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">All Screens (18)</span>
            <span className="sm:hidden">Screens</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setMenuOpen(false)}
                aria-hidden="true"
              />
              <div className="absolute right-0 mt-2 w-72 sm:w-80 max-h-[80vh] overflow-y-auto bg-white text-[#0B162C] rounded-xl border border-slate-200 shadow-xl z-50 p-3">
                <div className="space-y-3">
                  {ALL_PAGES.map((group) => (
                    <div key={group.group}>
                      <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                        {group.group}
                      </div>
                      <div className="space-y-0.5">
                        {group.items.map((item) => {
                          const active = pathname === item.path;
                          return (
                            <Link
                              key={item.path}
                              to={item.path}
                              onClick={() => setMenuOpen(false)}
                              className={`block px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                active
                                  ? 'bg-[#0B162C] text-white'
                                  : 'text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {item.label}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
