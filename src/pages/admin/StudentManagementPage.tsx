import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  UserPlus,
  X,
  RotateCcw,
  LogOut,
  PlusCircle,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const StudentManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    students,
    registerStudent,
    checkOutByLogId,
    setCurrentStudentId,
    refreshAllData,
    dataLoading,
    dataError,
    saving,
    savingId,
  } = useLab();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Checked-in' | 'Idle'>('All');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasFilters = query.trim() !== '' || statusFilter !== 'All';

  const filtered = students.filter((s) => {
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q);
    const matchStatus =
      statusFilter === 'All' ||
      (statusFilter === 'Checked-in' && s.hasOpenVisit) ||
      (statusFilter === 'Idle' && !s.hasOpenVisit);
    return matchQ && matchStatus;
  });

  const checkedInCount = students.filter((s) => s.hasOpenVisit).length;
  const idleCount = students.length - checkedInCount;

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || saving) return;
    setModalError(null);

    setSubmitting(true);
    const res = await registerStudent({
      name: newName.trim(),
      email: newEmail.trim().toLowerCase(),
      phone: newPhone.trim(),
    });
    setSubmitting(false);

    if (!res.ok) {
      setModalError(res.error || 'Could not register student.');
      return;
    }

    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setShowAddModal(false);
  };

  return (
    <AdminLayout
      title="Students Directory"
      subtitle="Live records from Supabase students table (id, name, email, phone, created_at)"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshAllData()}
            disabled={dataLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#091426] disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Student</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {dataError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{dataError}</span>
          </div>
        )}

        {/* Summary Metrics Bar */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Registered Students</p>
            <p className="text-xl font-bold font-mono text-[#091426] mt-1 tabular-nums">
              {students.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Currently Checked-In</p>
            <p className="text-xl font-bold font-mono text-emerald-700 mt-1 tabular-nums">
              {checkedInCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Not In Lab</p>
            <p className="text-xl font-bold font-mono text-slate-700 mt-1 tabular-nums">
              {idleCount}
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, email, or phone..."
                className="w-full pl-10 pr-3.5 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
              />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('All');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 hover:text-[#091426] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(['All', 'Checked-in', 'Idle'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                  statusFilter === st
                    ? 'bg-[#091426] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-[#091426]'
                }`}
              >
                {st} (
                {st === 'All'
                  ? students.length
                  : st === 'Checked-in'
                  ? checkedInCount
                  : idleCount}
                )
              </button>
            ))}
          </div>
        </div>

        {/* Students Table */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Registered (IST)</th>
                  <th className="py-3 px-4 text-right">Visits</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {dataLoading && students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                        <span>Loading students from Supabase…</span>
                      </span>
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      {students.length === 0
                        ? 'No students registered yet. Click "Add Student" above to register one.'
                        : 'No students match the selected filters.'}
                    </td>
                  </tr>
                ) : (
                  filtered.map((stu) => {
                    const rowBusy = saving && stu.openLogId && savingId === stu.openLogId;
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-[#091426] text-teal-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                              {stu.initials}
                            </div>
                            <span className="font-semibold text-[#091426]">
                              {stu.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700">
                          {stu.email}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-[#091426] whitespace-nowrap">
                          {stu.phone}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                          {stu.registeredAt}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#091426]">
                          {stu.totalBookings}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge
                            status={stu.hasOpenVisit ? 'Checked-in' : 'Idle'}
                          />
                        </td>
                        <td className="py-3 px-4 text-right">
                          {stu.hasOpenVisit && stu.openLogId ? (
                            <button
                              type="button"
                              disabled={Boolean(rowBusy)}
                              onClick={() => void checkOutByLogId(stu.openLogId!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 text-red-700 font-semibold whitespace-nowrap transition-colors"
                            >
                              {rowBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <LogOut className="w-3 h-3" />
                              )}
                              <span>{rowBusy ? 'Saving…' : 'Check Out'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setCurrentStudentId(stu.id);
                                navigate('/student/book');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#091426] font-semibold whitespace-nowrap transition-colors"
                            >
                              <PlusCircle className="w-3 h-3 text-teal-600" />
                              <span>Check In</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#091426]">
                Register Student in Supabase
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#091426] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleAddStudent} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Full Name <span className="text-[#E1524B]">*</span>
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Arjun Mehta"
                  disabled={submitting || saving}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Email (unique, saved lowercase) <span className="text-[#E1524B]">*</span>
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g., arjun.m@college.edu"
                  disabled={submitting || saving}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Phone (unique) <span className="text-[#E1524B]">*</span>
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="e.g., 9876543210"
                  disabled={submitting || saving}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono text-[#091426] placeholder:font-sans focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submitting || saving}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] disabled:bg-slate-300 text-white text-xs font-semibold"
                >
                  {(submitting || saving) && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>{submitting || saving ? 'Saving…' : 'Save Student'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
