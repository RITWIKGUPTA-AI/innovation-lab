import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, User, AlertCircle } from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { useLab } from '../../context/LabContext';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginAdmin } = useLab();

  const [role, setRole] = useState<'admin' | 'incharge'>('admin');
  const [staffId, setStaffId] = useState('FAC-IL-01');
  const [password, setPassword] = useState('innolab2026');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginAdmin(staffId, password);
    if (!res.ok) {
      setError(res.error || 'Invalid credentials.');
      return;
    }
    navigate(role === 'admin' ? '/admin/dashboard' : '/incharge/schedule');
  };

  return (
    <div className="min-h-[calc(100vh-40px)] bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandMark subtitle="Staff & Admin Console" />
          <Link
            to="/login"
            className="text-xs font-medium text-slate-500 hover:text-[#0B162C] transition-colors"
          >
            ← Back to Student Portal
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B162C] flex items-center justify-center mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>

          <h1 className="text-2xl font-bold text-[#0B162C] tracking-tight">
            Admin & Staff Sign In
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Access lab capacity controls, seat verification, and operational analytics.
          </p>

          {/* Role Toggle */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/70 mt-5">
            <button
              type="button"
              onClick={() => {
                setRole('admin');
                setStaffId('FAC-IL-01');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                role === 'admin'
                  ? 'bg-white text-[#0B162C] shadow-xs'
                  : 'text-slate-500 hover:text-[#0B162C]'
              }`}
            >
              Lab Administrator
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('incharge');
                setStaffId('LAB-IC-02');
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                role === 'incharge'
                  ? 'bg-white text-[#0B162C] shadow-xs'
                  : 'text-slate-500 hover:text-[#0B162C]'
              }`}
            >
              Lab In-Charge
            </button>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="staff-id"
                className="block text-xs font-semibold text-[#0B162C] mb-1.5"
              >
                Staff ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="staff-id"
                  type="text"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="block text-xs font-semibold text-[#0B162C] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="staff-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-sm font-semibold transition-colors"
            >
              {role === 'admin' ? 'Sign In to Admin Console' : 'Sign In to In-Charge Desk'}
            </button>
          </form>

          <p className="text-[11px] text-slate-400 text-center mt-5">
            Demo credentials pre-filled for immediate preview.
          </p>
        </div>
      </main>
    </div>
  );
};
