import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Download,
  FileSpreadsheet,
  KeyRound,
  MessageCircle,
  Search,
  Settings,
  Award,
  UserCog,
  Users,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { AuditCategory, AuditLogEntry } from '../types';
import { formatTimestampID } from '../lib/storage';

interface AuditLogScreenProps {
  logs: AuditLogEntry[];
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

const CATEGORY_META: Record<
  AuditCategory,
  { label: string; colorClass: string; icon: React.FC<{ className?: string }> }
> = {
  LOGIN: { label: 'Login', colorClass: 'text-slate-700', icon: KeyRound },
  ABSENSI: { label: 'Absensi', colorClass: 'text-school-800', icon: ClipboardList },
  SISWA: { label: 'Data Siswa', colorClass: 'text-emerald-700', icon: Users },
  IMPOR: { label: 'Impor Dapodik', colorClass: 'text-emerald-800', icon: FileSpreadsheet },
  KARAKTER: { label: 'Karakter', colorClass: 'text-amber-700', icon: Award },
  WHATSAPP: { label: 'Notifikasi WA', colorClass: 'text-emerald-700', icon: MessageCircle },
  PENGGUNA: { label: 'Pengguna', colorClass: 'text-school-900', icon: UserCog },
  PENGATURAN: { label: 'Pengaturan', colorClass: 'text-slate-700', icon: Settings },
};

export const AuditLogScreen: React.FC<AuditLogScreenProps> = ({ logs, onNotify }) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AuditCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (categoryFilter !== 'ALL' && log.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          log.action.toLowerCase().includes(q) ||
          log.details.toLowerCase().includes(q) ||
          log.actorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, categoryFilter, searchQuery]);

  const handleExportLogs = () => {
    const rows = filteredLogs.map((l, i) => ({
      No: i + 1,
      Waktu: formatTimestampID(l.timestamp),
      Kategori: CATEGORY_META[l.category].label,
      Pengguna: l.actorName,
      Peran: l.actorRole.toUpperCase(),
      Aktivitas: l.action,
      Rincian: l.details,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Audit Log');
    ws['!cols'] = [
      { wch: 5 },
      { wch: 20 },
      { wch: 15 },
      { wch: 24 },
      { wch: 10 },
      { wch: 26 },
      { wch: 54 },
    ];
    XLSX.writeFile(wb, 'Audit_Log_HadirKu_SMPN2PST.xlsx');
    onNotify('Riwayat Audit Log berhasil diunduh (.xlsx).', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Audit Log Aktivitas
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pantau riwayat perubahan status absensi, impor Dapodik, catatan karakter, dan waktu
            login pengguna.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportLogs}
          className="h-9 px-3.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor Log Excel</span>
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari aktivitas, nama petugas, atau detail..."
              className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded-lg text-xs outline-none focus:border-school-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {([
              'ALL',
              'ABSENSI',
              'WHATSAPP',
              'IMPOR',
              'SISWA',
              'KARAKTER',
              'PENGGUNA',
              'LOGIN',
              'PENGATURAN',
            ] as const).map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-school-900 shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat === 'ALL' ? 'Semua' : CATEGORY_META[cat].label}
                  </button>
                );
              })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Pengguna</th>
                <th className="py-3 px-4">Aktivitas</th>
                <th className="py-3 px-4">Rincian Perubahan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-sm text-slate-500">
                    Tidak ada catatan aktivitas pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const meta = CATEGORY_META[log.category];
                  const Icon = meta.icon;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatTimestampID(log.timestamp)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.colorClass}`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{meta.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-900">{log.actorName}</p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {log.actorRole === 'admin'
                            ? 'Admin / Operator'
                            : log.actorRole === 'kepsek'
                            ? 'Kepala Sekolah'
                            : log.actorRole === 'guru'
                            ? 'Guru / Wali Kelas'
                            : 'Siswa'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 min-w-[240px]">
                        {log.details}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
