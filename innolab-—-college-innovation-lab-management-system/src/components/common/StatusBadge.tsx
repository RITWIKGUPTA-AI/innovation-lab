import React from 'react';
import { BookingStatus, SectionStatus } from '../../types/lab';

interface StatusBadgeProps {
  status: BookingStatus | SectionStatus | 'Active' | 'Restricted' | 'Pending' | 'Approved' | 'Declined';
}

const STYLE_MAP: Record<string, { bg: string; text: string; dot: string }> = {
  Booked: { bg: 'bg-blue-50', text: 'text-blue-600', dot: 'bg-blue-500' },
  'Checked-in': { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  Cancelled: { bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-500' },
  'No-show': { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400' },
  'Manual Pending': { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  Open: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  Maintenance: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  Closed: { bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-500' },
  Active: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  Restricted: { bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-500' },
  Pending: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500' },
  Approved: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  Declined: { bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-500' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const style = STYLE_MAP[status] || {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    dot: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${style.bg} ${style.text}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {status}
    </span>
  );
};
