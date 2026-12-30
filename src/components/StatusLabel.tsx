import React from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Thermometer,
  XCircle,
  MinusCircle,
} from 'lucide-react';
import { AttendanceStatus } from '../types';

interface StatusLabelProps {
  status: AttendanceStatus | 'Belum Absen';
  compact?: boolean;
}

const STATUS_META: Record<
  AttendanceStatus | 'Belum Absen',
  {
    textClass: string;
    icon: React.FC<{ className?: string }>;
    label: string;
  }
> = {
  Hadir: {
    textClass: 'text-emerald-700',
    icon: CheckCircle2,
    label: 'Hadir',
  },
  Terlambat: {
    textClass: 'text-amber-700',
    icon: Clock,
    label: 'Terlambat',
  },
  Izin: {
    textClass: 'text-yellow-700',
    icon: FileText,
    label: 'Izin',
  },
  Sakit: {
    textClass: 'text-amber-600',
    icon: Thermometer,
    label: 'Sakit',
  },
  Alpha: {
    textClass: 'text-red-700',
    icon: XCircle,
    label: 'Alpha',
  },
  'Belum Absen': {
    textClass: 'text-slate-500',
    icon: MinusCircle,
    label: 'Belum Absen',
  },
};

export const StatusLabel: React.FC<StatusLabelProps> = ({ status, compact = false }) => {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
        compact ? 'text-xs' : 'text-sm'
      } ${meta.textClass}`}
    >
      <Icon className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
      <span>{meta.label}</span>
    </span>
  );
};
