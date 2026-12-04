import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IdCard, AlertCircle, ArrowRight } from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { useLab } from '../../context/LabContext';

export const StudentLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { loginStudent, students } = useLab();

  const [rollNumber, setRollNumber] = useState('ME21B042');
  const [pin, setPin] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginStudent(rollNumber, pin);
    if (!res.ok) {
      setError(res.error || 'Sign in failed.');
      return;
    }
    navigate('/student/dashboard');
  };

  const toggleErrorPreview = () => {
    if (!previewError) {
      setRollNumber('CS99Z000');
      setError(
        'No student record found for Roll Number "CS99Z000". Register once to continue.'
      );
      setPreviewError(true);
    } else {
      setRollNumber('ME21B042');
      setError(null);
      setPreviewError(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-40px)] bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandMark subtitle="Student Portal" />
          <Link
            to="/admin/login"
            className="text-xs font-medium text-slate-500 hover:text-[#0B162C] transition-colors"
          >
            Staff & Admin Login →
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 max-w-md w-full mx-auto lg:mx-0">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
            <h1 className="text-2xl font-bold text-[#0B162C] tracking-tight">
              Welcome back
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Sign in with your college roll number to book a seat or check in.
            </p>

            {error && (
              <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <div>
                  <p className="font-semibold">Unable to Sign In</p>
                  <p className="mt-0.5">{error}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-roll"
                  className="block text-xs font-semibold text-[#0B162C] mb-1.5"
                >
                  Roll Number
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-roll"
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="ME21B042"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono uppercase text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-pin"
                    className="block text-xs font-semibold text-[#0B162C]"
                  >
                    4-Digit PIN
                  </label>
                  <span className="text-[11px] text-slate-400">
                    If set during registration
                  </span>
                </div>
                <input
                  id="login-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="• • • •"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm tracking-widest text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B162C] focus:ring-[#0B162C]"
                />
                <span className="text-xs font-medium text-slate-700">
                  Remember this device for faster check-in
                </span>
              </label>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-sm font-semibold transition-colors"
              >
                Sign In
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">First time at InnoLab?</span>
              <Link to="/register" className="font-semibold text-[#0B162C] hover:underline">
                Register Once
              </Link>
            </div>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={toggleErrorPreview}
              className="text-xs text-slate-500 hover:text-[#0B162C] underline underline-offset-2"
            >
              {previewError ? 'Clear error preview' : 'Preview error state'}
            </button>
          </div>
        </div>

        {/* Quick Demo Student Accounts */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[#0B162C]">Quick Demo Student Accounts</h2>
            <p className="text-xs text-slate-500 mt-1">
              Click any registered student roll number below to populate and sign in.
            </p>
            <div className="mt-3 space-y-2">
              {students.slice(0, 4).map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => {
                    setRollNumber(stu.rollNumber);
                    setPin(stu.pin || '');
                    setError(null);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-[#0B162C] hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#0B162C]">{stu.fullName}</p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {stu.rollNumber} {stu.pin ? `· PIN ${stu.pin}` : '· No PIN'}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};
