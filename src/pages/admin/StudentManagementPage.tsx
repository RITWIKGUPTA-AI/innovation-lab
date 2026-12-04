import React, { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  KeyRound,
  Ban,
  CheckCircle,
  X,
  RotateCcw,
} from 'lucide-react';
import { AdminLayout } from '../../components/layouts/AdminLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';

export const StudentManagementPage: React.FC = () => {
  const { students, addStudent, toggleStudentRestriction, resetStudentPin } = useLab();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Restricted'>('All');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [newRoll, setNewRoll] = useState('');
  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState('Computer Science');
  const [newYear, setNewYear] = useState('3rd Year');

  const departments = useMemo(
    () => Array.from(new Set(students.map((s) => s.department))).sort(),
    [students]
  );

  const hasFilters =
    query.trim() !== '' || statusFilter !== 'All' || deptFilter !== 'all';

  const filtered = students.filter((s) => {
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      s.rollNumber.toLowerCase().includes(q) ||
      s.fullName.toLowerCase().includes(q) ||
      s.department.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'All' || s.status === statusFilter;
    const matchDept = deptFilter === 'all' || s.department === deptFilter;
    return matchQ && matchStatus && matchDept;
  });

  const activeCount = students.filter((s) => s.status === 'Active').length;
  const restrictedCount = students.filter((s) => s.status === 'Restricted').length;
  const totalNoShows = students.reduce((sum, s) => sum + s.noShows, 0);

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoll.trim() || !newName.trim()) return;
    addStudent({
      rollNumber: newRoll.trim().toUpperCase(),
      fullName: newName.trim(),
      department: newDept,
      year: newYear,
      email: `${newRoll.trim().toLowerCase()}@college.edu`,
      status: 'Active',
    });
    setToast(`Registered ${newName.trim()} (${newRoll.trim().toUpperCase()}).`);
    setNewRoll('');
    setNewName('');
    setShowAddModal(false);
  };

  return (
    <AdminLayout
      title="Student Management"
      subtitle="View registered students, monitor no-show strikes, and manage access"
      actions={
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Add Student</span>
        </button>
      }
    >
      <div className="space-y-5">
        {toast && (
          <div
            role="status"
            className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between gap-3"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-emerald-700 hover:underline font-semibold whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Summary Metrics Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Registered Students</p>
            <p className="text-xl font-bold font-mono text-[#091426] mt-1 tabular-nums">
              {students.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Active Passes</p>
            <p className="text-xl font-bold font-mono text-emerald-700 mt-1 tabular-nums">
              {activeCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Restricted</p>
            <p className="text-xl font-bold font-mono text-red-700 mt-1 tabular-nums">
              {restrictedCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs font-medium text-slate-500">Recorded No-Shows</p>
            <p className="text-xl font-bold font-mono text-amber-700 mt-1 tabular-nums">
              {totalNoShows}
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
                placeholder="Search by roll number, name, or department..."
                className="w-full pl-10 pr-3.5 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#091426] focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-[#091426]"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('All');
                  setDeptFilter('all');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 hover:text-[#091426] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(['All', 'Active', 'Restricted'] as const).map((st) => (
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
                  : st === 'Active'
                  ? activeCount
                  : restrictedCount}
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
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Roll Number</th>
                  <th className="py-3 px-4">Department &amp; Year</th>
                  <th className="py-3 px-4 text-right">Bookings</th>
                  <th className="py-3 px-4 text-right">No-Shows</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No registered students match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((stu) => (
                    <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-[#091426] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {stu.initials}
                          </div>
                          <div>
                            <p className="font-semibold text-[#091426]">{stu.fullName}</p>
                            <p className="text-[11px] text-slate-500">{stu.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#091426] whitespace-nowrap">
                        {stu.rollNumber}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {stu.department} · {stu.year}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#091426]">
                        {stu.totalBookings}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                        <span
                          className={
                            stu.noShows >= 2 ? 'text-red-700' : 'text-slate-600'
                          }
                        >
                          {stu.noShows}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={stu.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              resetStudentPin(stu.id);
                              setToast(`PIN reset to 0000 for ${stu.rollNumber}.`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold whitespace-nowrap transition-colors"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Reset PIN</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStudentRestriction(stu.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                              stu.status === 'Active'
                                ? 'bg-red-50 hover:bg-red-100 text-red-700'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {stu.status === 'Active' ? (
                              <>
                                <Ban className="w-3 h-3" />
                                <span>Restrict</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle className="w-3 h-3" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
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
                Register Student Manually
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
            <form onSubmit={handleAddStudent} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Roll Number
                </label>
                <input
                  type="text"
                  value={newRoll}
                  onChange={(e) => setNewRoll(e.target.value)}
                  placeholder="e.g., CS23B012"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#091426] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Arjun Mehta"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Department
                  </label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    <option>Computer Science</option>
                    <option>Mechanical Engineering</option>
                    <option>Electronics &amp; Comm.</option>
                    <option>Aerospace Engineering</option>
                    <option>AI &amp; Data Science</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#091426] mb-1">
                    Year
                  </label>
                  <select
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    <option>1st Year</option>
                    <option>2nd Year</option>
                    <option>3rd Year</option>
                    <option>4th Year</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold"
                >
                  Add Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
