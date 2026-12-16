import React from 'react';
import {
  CheckCircle2,
  Clock,
  CalendarCheck2,
  XCircle,
  AlertTriangle,
  Wrench,
  ShieldAlert,
  LogOut,
} from 'lucide-react';
import { BookingStatus, SectionStatus } from '../../types/lab';

interface StatusBadgeProps {
  status:
    | BookingStatus
    | SectionStatus
    | 'Active'
    | 'Idle'
    | 'Open Visit'
    | 'Completed'
    | 'Restricted'
    | 'Pending'
    | 'Approved'
    | 'Declined';
}

const STATUS_CONFIG: Record<
  string,
  { text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Booked: { text: 'text-blue-700', icon: CalendarCheck2 },
  'Checked-in': { text: 'text-emerald-700', icon: CheckCircle2 },
  'Open Visit': { text: 'text-emerald-700', icon: CheckCircle2 },
  'Checked-out': { text: 'text-slate-600', icon: LogOut },
  Completed: { text: 'text-slate-600', icon: CheckCircle2 },
  Cancelled: { text: 'text-red-700', icon: XCircle },
  'No-show': { text: 'text-slate-500', icon: AlertTriangle },
  'Manual Pending': { text: 'text-amber-700', icon: Clock },
  Open: { text: 'text-emerald-700', icon: CheckCircle2 },
  Maintenance: { text: 'text-amber-700', icon: Wrench },
  Closed: { text: 'text-red-700', icon: XCircle },
  Active: { text: 'text-emerald-700', icon: CheckCircle2 },
  Idle: { text: 'text-slate-500', icon: Clock },
  Restricted: { text: 'text-red-700', icon: ShieldAlert },
  Pending: { text: 'text-amber-700', icon: Clock },
  Approved: { text: 'text-emerald-700', icon: CheckCircle2 },
  Declined: { text: 'text-red-700', icon: XCircle },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const cfg = STATUS_CONFIG[status] || {
    text: 'text-slate-600',
    icon: Clock,
  };
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.text}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
};
