import React from 'react';
import { Cloud, CloudOff, Loader2, AlertTriangle } from 'lucide-react';
import { SyncState } from '../lib/firestoreSync';

interface SyncStatusBadgeProps {
  syncState: SyncState;
  compact?: boolean;
  darkSurface?: boolean;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  syncState,
  compact = false,
  darkSurface = false,
}) => {
  const { status, errorMessage } = syncState;

  if (status === 'online') {
    return (
      <span
        title="Terhubung real-time ke Firebase Firestore (hadirku-smpn2pst)"
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
          darkSurface
            ? 'bg-emerald-500/15 border-emerald-300/30 text-emerald-100'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
        <Cloud className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Online / Sinkron</span>
      </span>
    );
  }

  if (status === 'syncing') {
    return (
      <span
        title="Sedang menyinkronkan data dengan Firebase Firestore..."
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
          darkSurface
            ? 'bg-sky-500/15 border-sky-300/30 text-sky-100'
            : 'bg-sky-50 border-sky-200 text-sky-800'
        }`}
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Menyinkronkan...</span>
      </span>
    );
  }

  if (status === 'connecting') {
    return (
      <span
        title="Menghubungkan ke Firebase Firestore..."
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
          darkSurface
            ? 'bg-white/10 border-white/20 text-slate-200'
            : 'bg-slate-100 border-slate-200 text-slate-600'
        }`}
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Menghubungkan...</span>
      </span>
    );
  }

  if (status === 'error') {
    return (
      <span
        title={errorMessage || 'Kendala koneksi ke Firebase Firestore'}
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
          darkSurface
            ? 'bg-red-500/20 border-red-300/35 text-red-100'
            : 'bg-red-50 border-red-200 text-red-700'
        }`}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Error Sinkron</span>
      </span>
    );
  }

  return (
    <span
      title={errorMessage || 'Sedang offline — perubahan tersimpan di cache lokal perangkat'}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
        darkSurface
          ? 'bg-amber-500/20 border-amber-300/30 text-amber-100'
          : 'bg-amber-50 border-amber-200 text-amber-800'
      }`}
    >
      <CloudOff className="w-3.5 h-3.5 shrink-0" />
      <span className={compact ? 'hidden sm:inline' : ''}>Offline / Lokal</span>
    </span>
  );
};
