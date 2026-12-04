import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  X,
  PlusCircle,
  RotateCw,
  LogOut,
  Loader2,
  AlertCircle,
  Pencil,
} from 'lucide-react';
import { StudentLayout } from '../../components/layouts/StudentLayout';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useLab } from '../../context/LabContext';
import { Booking } from '../../types/lab';

export const MyBookingsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    students,
    currentStudent,
    setCurrentStudentId,
    bookings,
    checkOutByLogId,
    updateLogPurpose,
    saving,
    savingId,
    dataError,
    isStaffAuthenticated,
  } = useLab();

  const [scope, setScope] = useState<'selected' | 'all'>('selected');
  const [activeTab, setActiveTab] = useState<'open' | 'completed'>('open');
  const [editingLog, setEditingLog] = useState<Booking | null>(null);
  const [newPurpose, setNewPurpose] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const scopedBookings =
    scope === 'all' || !currentStudent
      ? bookings
      : bookings.filter((b) => b.studentId === currentStudent.id);

  const openList = scopedBookings.filter((b) => b.status === 'Checked-in');
  const completedList = scopedBookings.filter((b) => b.status === 'Checked-out');
  const displayedList = activeTab === 'open' ? openList : completedList;

  const openEditModal = (booking: Booking) => {
    setEditingLog(booking);
    setNewPurpose(booking.purpose);
    setModalError(null);
  };

  const confirmEditPurpose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;
    setModalError(null);
    if (newPurpose.trim().length < 3) {
      setModalError('Purpose of visit must be at least 3 characters.');
      return;
    }
    const res = await updateLogPurpose(editingLog.id, newPurpose.trim());
    if (!res.ok) {
      setModalError(res.error || 'Could not update purpose.');
      return;
    }
    setEditingLog(null);
  };

  const handleCheckOut = async (booking: Booking) => {
    setActionError(null);
    const res = await checkOutByLogId(booking.id);
    if (!res.ok) {
      setActionError(res.error || 'Failed to check out visit.');
    }
  };

  return (
    <StudentLayout headerVariant="brand">
      <div className="space-y-6">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#091426] tracking-tight">
              Visit History
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Permanent <code className="font-mono">attendance_logs</code> from Supabase
              displayed in IST (12-hour format)
            </p>
          </div>
          <Link
            to="/student/book"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#162442] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>New Check-In</span>
          </Link>
        </div>

        {(dataError || actionError) && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{actionError || dataError}</span>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-2 p-1 bg-slate-200/70 rounded-lg min-w-[260px]">
            <button
              type="button"
              onClick={() => setActiveTab('open')}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-all tabular-nums whitespace-nowrap ${
                activeTab === 'open'
                  ? 'bg-white text-[#091426] shadow-xs'
                  : 'text-slate-600 hover:text-[#091426]'
              }`}
            >
              Open Visits ({openList.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('completed')}
              className={`py-2 px-3 rounded-md text-xs font-semibold transition-all tabular-nums whitespace-nowrap ${
                activeTab === 'completed'
                  ? 'bg-white text-[#091426] shadow-xs'
                  : 'text-slate-600 hover:text-[#091426]'
              }`}
            >
              Completed ({completedList.length})
            </button>
          </div>

          {isStaffAuthenticated && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={scope === 'all' ? '__all__' : currentStudent?.id || '__all__'}
                onChange={(e) => {
                  if (e.target.value === '__all__') {
                    setScope('all');
                  } else {
                    setScope('selected');
                    setCurrentStudentId(e.target.value);
                  }
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#091426]"
              >
                <option value="__all__">All Students ({bookings.length})</option>
                {students.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name} ({stu.totalBookings})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Visits List */}
        {displayedList.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-bold text-[#091426]">
              No {activeTab === 'open' ? 'open visits' : 'completed visits'}
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {activeTab === 'open'
                ? 'When a student checks into the Innovation Lab, their active visit appears here until checked out.'
                : 'Checked-out visits with both check-in and check-out IST times appear here.'}
            </p>
            {activeTab === 'open' && (
              <Link
                to="/student/book"
                className="inline-block mt-4 px-4 py-2 rounded-lg bg-[#091426] text-white text-xs font-semibold"
              >
                Start a Check-In
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedList.map((booking) => {
              const isOpen = booking.status === 'Checked-in';
              const rowBusy = saving && savingId === booking.id;

              return (
                <div
                  key={booking.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-[#091426] truncate">
                          {booking.studentName}
                        </h2>
                        <p className="text-xs font-mono text-slate-500 mt-0.5 tabular-nums truncate">
                          {booking.refCode} · {booking.studentPhone}
                        </p>
                      </div>
                      <StatusBadge status={booking.status} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-700 tabular-nums">
                      <span>{booking.displayDate}</span>
                      <span className="text-emerald-700 font-semibold">
                        In: {booking.checkInIst} IST
                      </span>
                      <span>
                        Out:{' '}
                        {booking.checkOutIst ? `${booking.checkOutIst} IST` : 'Active'}
                      </span>
                      <span className="text-slate-500">({booking.durationLabel})</span>
                    </div>

                    <p className="text-xs text-slate-600 mt-2 leading-relaxed break-words">
                      {booking.purpose}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                    {isOpen ? (
                      <>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => void handleCheckOut(booking)}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#E1524B] hover:bg-[#c8413a] disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          {rowBusy ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Checking Out…</span>
                            </>
                          ) : (
                            <>
                              <LogOut className="w-3.5 h-3.5" />
                              <span>Check Out</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => openEditModal(booking)}
                          className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Purpose</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/student/confirmation/${booking.id}`)}
                          className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#091426] whitespace-nowrap"
                        >
                          Slip
                        </button>
                      </>
                    ) : (
                      <div className="w-full flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/student/confirmation/${booking.id}`)}
                          className="text-xs font-semibold text-[#091426] hover:underline whitespace-nowrap"
                        >
                          View Slip →
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(booking)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-600"
                          >
                            Edit Purpose
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCurrentStudentId(booking.studentId);
                              const params = new URLSearchParams({
                                reason: booking.purpose,
                              });
                              navigate(`/student/book?${params.toString()}`);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-teal-700 transition-colors whitespace-nowrap"
                          >
                            <RotateCw className="w-3 h-3" />
                            <span>Check In Again</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Purpose Modal */}
      {editingLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#091426]">Update Purpose of Visit</h3>
              <button
                type="button"
                onClick={() => setEditingLog(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={confirmEditPurpose} className="mt-4 space-y-4">
              <p className="text-xs text-slate-500">
                Updating <strong className="text-[#091426]">{editingLog.studentName}</strong> ·{' '}
                <span className="font-mono">{editingLog.displayDate}</span> ({editingLog.checkInIst} IST)
              </p>

              {modalError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {modalError}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#091426]">
                    Purpose of Visit
                  </label>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {newPurpose.length}/250
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={250}
                  value={newPurpose}
                  onChange={(e) => setNewPurpose(e.target.value)}
                  disabled={saving}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm text-[#091426] focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLog(null)}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || newPurpose.trim().length < 3}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#091426] hover:bg-[#132544] disabled:bg-slate-300 text-white text-xs font-semibold transition-colors"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{saving ? 'Saving…' : 'Save Purpose'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </StudentLayout>
  );
};
