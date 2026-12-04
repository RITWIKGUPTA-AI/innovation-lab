import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IdCard, Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { BrandMark } from '../../components/common/BrandMark';
import { useLab } from '../../context/LabContext';

export const StudentRegistrationPage: React.FC = () => {
  const navigate = useNavigate();
  const { registerStudent, sections } = useLab();

  const [rollNumber, setRollNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [pin, setPin] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [error, setError] = useState<string | null>(null);
  const [alreadyRegisteredPreview, setAlreadyRegisteredPreview] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = registerStudent({
      rollNumber,
      fullName,
      pin,
      department,
    });
    if (!result.ok) {
      setError(result.error || 'Unable to register.');
      return;
    }
    navigate('/student/dashboard');
  };

  const toggleAlreadyRegisteredPreview = () => {
    if (!alreadyRegisteredPreview) {
      setRollNumber('ME21B042');
      setFullName('Rahul Sharma');
      setError('Roll Number ME21B042 is already registered. Please sign in instead.');
      setAlreadyRegisteredPreview(true);
    } else {
      setRollNumber('');
      setFullName('');
      setError(null);
      setAlreadyRegisteredPreview(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-40px)] bg-[#F8FAFC] flex flex-col">
      {/* Top Bar matching Stitch */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandMark subtitle="Engineering Innovation Center" />
          <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium whitespace-nowrap">
            One-Time Setup
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Registration Form Card (exact Stitch structure) */}
        <div className="lg:col-span-7 max-w-md w-full mx-auto lg:mx-0">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
            <h1 className="text-2xl font-bold text-[#0B162C] tracking-tight">
              Student Registration
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
              Register once with your college roll number to book lab seats across Robotics,
              Drone, and AI bays.
            </p>

            {error && (
              <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <div>
                  <p className="font-semibold">Already Registered</p>
                  <p className="mt-0.5">{error}</p>
                  <Link
                    to="/login"
                    className="inline-block mt-1.5 font-semibold text-[#0B162C] underline"
                  >
                    Go to Student Login →
                  </Link>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reg-roll"
                  className="block text-xs font-semibold text-[#0B162C] mb-1.5"
                >
                  Roll Number
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-roll"
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g., CS22B104"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-semibold text-[#0B162C] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Ananya Verma"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-dept"
                  className="block text-xs font-semibold text-[#0B162C] mb-1.5"
                >
                  Department
                </label>
                <select
                  id="reg-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                >
                  <option value="Computer Science">Computer Science</option>
                  <option value="Mechanical Engineering">Mechanical Engineering</option>
                  <option value="Electronics & Comm.">Electronics & Comm.</option>
                  <option value="Aerospace Engineering">Aerospace Engineering</option>
                  <option value="Electrical Engineering">Electrical Engineering</option>
                  <option value="AI & Data Science">AI & Data Science</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="reg-pin"
                    className="block text-xs font-semibold text-[#0B162C]"
                  >
                    4-Digit PIN
                  </label>
                  <span className="text-[11px] text-slate-400">Optional</span>
                </div>
                <input
                  id="reg-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="• • • •"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm tracking-widest text-[#0B162C] focus:outline-none focus:ring-2 focus:ring-[#0B162C]/15 focus:border-[#0B162C]"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Add a PIN if you share your device or want extra security.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p>
                  We only store your Roll Number, Full Name, and booking history for lab
                  attendance and seat allocation.
                </p>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 rounded-xl bg-[#0B162C] hover:bg-[#162442] text-white text-sm font-semibold transition-colors"
              >
                Register for InnoLab
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">Already have a pass?</span>
              <Link to="/login" className="font-semibold text-[#0B162C] hover:underline">
                Student Login
              </Link>
            </div>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={toggleAlreadyRegisteredPreview}
              className="text-xs text-slate-500 hover:text-[#0B162C] underline underline-offset-2"
            >
              {alreadyRegisteredPreview
                ? 'Reset registration form'
                : 'Preview "Already registered" state'}
            </button>
          </div>
        </div>

        {/* Desktop Companion Panel: Lab Bays Overview */}
        <aside className="hidden lg:block lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-sm font-bold text-[#0B162C]">
              Available Innovation Lab Bays
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              One-time registration unlocks seat booking across all three specialized bays.
            </p>

            <div className="mt-4 divide-y divide-slate-100">
              {sections.map((sec) => (
                <div key={sec.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0B162C]">{sec.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{sec.description}</p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                    {sec.totalSeats} seats
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>50-metre GPS check-in within 15 minutes of slot start</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Instant booking reference & printable confirmation slip</span>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};
