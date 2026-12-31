import React, { useRef, useState } from 'react';
import { CalendarOff, Database, Download, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { AppDatabase, HolidayEntry, HolidayType, SchoolSettings } from '../types';
import { getDatabaseConnectionStatus } from '../firebase';
import { downloadDatabaseBackup, formatIndonesianDate, parseBackupFile } from '../lib/storage';
import {
  DEFAULT_REGENCY_LOGO,
  DEFAULT_SCHOOL_LOGO,
  LogoImage,
} from './BrandLogos';
import { SyncState } from '../lib/firestoreSync';
import { SyncStatusBadge } from './SyncStatusBadge';

interface SettingsScreenProps {
  database: AppDatabase;
  settings: SchoolSettings;
  syncState: SyncState;
  onSaveSettings: (next: SchoolSettings) => void;
  onAddHoliday: (entry: Omit<HolidayEntry, 'id'>) => void;
  onDeleteHoliday: (entry: HolidayEntry) => void;
  onRestoreDatabase: (restored: AppDatabase, fileName: string) => void;
  onResetDemoData: () => void;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

const HOLIDAY_TYPES: HolidayType[] = [
  'Hari Libur Nasional',
  'Libur Semester',
  'Kegiatan Sekolah/Non-KBM',
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  database,
  settings,
  syncState,
  onSaveSettings,
  onAddHoliday,
  onDeleteHoliday,
  onRestoreDatabase,
  onResetDemoData,
  onNotify,
}) => {
  const [form, setForm] = useState<SchoolSettings>({ ...settings });
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayName, setHolidayName] = useState('');
  const [holidayType, setHolidayType] = useState<HolidayType>('Hari Libur Nasional');
  const [pendingRestore, setPendingRestore] = useState<{
    db: AppDatabase;
    fileName: string;
  } | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const dbStatus = getDatabaseConnectionStatus();

  const sortedHolidays = [...(database.holidays || [])].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const handleAddHolidaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = holidayName.trim();
    if (!holidayDate) {
      onNotify('Pilih tanggal hari libur terlebih dahulu.', 'warning');
      return;
    }
    if (!trimmedName) {
      onNotify('Isi keterangan atau nama hari libur.', 'warning');
      return;
    }
    onAddHoliday({
      date: holidayDate,
      name: trimmedName,
      type: holidayType,
    });
    setHolidayDate('');
    setHolidayName('');
  };

  const handleDownloadBackup = () => {
    downloadDatabaseBackup(database);
    onNotify('File backup database (.json) berhasil diunduh.', 'success');
  };

  const handleRestoreFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = typeof evt.target?.result === 'string' ? evt.target.result : '';
      const parsed = parseBackupFile(text);
      if (!parsed) {
        onNotify(
          'File cadangan tidak valid. Pastikan menggunakan file .json hasil backup HadirKu.',
          'error'
        );
        return;
      }
      setPendingRestore({ db: parsed, fileName: file.name });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      lateToleranceMinutes: Math.max(0, Number(form.lateToleranceMinutes) || 0),
      latePenaltyPoints: -Math.abs(Number(form.latePenaltyPoints) || 2),
      alphaPenaltyPoints: -Math.abs(Number(form.alphaPenaltyPoints) || 5),
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Pengaturan &amp; Identitas Sekolah
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Atur jam masuk sekolah, identitas pimpinan/operator, logo instansi, serta reset data demo.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* School Identity */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Identitas Satuan Pendidikan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ditampilkan pada dashboard, kop cetak rekap absensi, dan kartu QR siswa.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Sekolah
              </label>
              <input
                type="text"
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN</label>
              <input
                type="text"
                value={form.npsn}
                onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums outline-none focus:border-school-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <input
                type="text"
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums outline-none focus:border-school-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat Lengkap Sekolah
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Kepala Sekolah
              </label>
              <input
                type="text"
                value={form.principalName}
                onChange={(e) => setForm({ ...form, principalName: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                NIP Kepala Sekolah
              </label>
              <input
                type="text"
                value={form.principalNip}
                onChange={(e) => setForm({ ...form, principalNip: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums outline-none focus:border-school-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Operator / Admin Tata Usaha
              </label>
              <input
                type="text"
                value={form.operatorName}
                onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
              />
            </div>
          </div>

          {/* Logo Previews */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <LogoImage
                src={form.schoolLogoUrl}
                alt="Preview Logo Sekolah"
                className="w-12 h-12 bg-slate-50 border border-slate-200 rounded-lg p-1"
                fallbackType="school"
              />
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Path Logo Sekolah
                </label>
                <input
                  type="text"
                  value={form.schoolLogoUrl}
                  onChange={(e) => setForm({ ...form, schoolLogoUrl: e.target.value })}
                  placeholder={DEFAULT_SCHOOL_LOGO}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-start gap-3">
              <LogoImage
                src={form.regencyLogoUrl}
                alt="Preview Logo Deli Serdang"
                className="w-12 h-12 bg-slate-50 border border-slate-200 rounded-lg p-1"
                fallbackType="regency"
              />
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Path Logo Kab. Deli Serdang
                </label>
                <input
                  type="text"
                  value={form.regencyLogoUrl}
                  onChange={(e) => setForm({ ...form, regencyLogoUrl: e.target.value })}
                  placeholder={DEFAULT_REGENCY_LOGO}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg text-xs font-mono"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Attendance Time & Character Integration Rules */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Jam Masuk &amp; Aturan Pembinaan Karakter
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menentukan ambang deteksi otomatis status Terlambat saat siswa melakukan scan QR atau
              input NISN.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Masuk Sekolah (WIB)
              </label>
              <input
                type="time"
                value={form.schoolStartTime}
                onChange={(e) => setForm({ ...form, schoolStartTime: e.target.value })}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Toleransi Terlambat (Menit)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={form.lateToleranceMinutes}
                onChange={(e) =>
                  setForm({ ...form, lateToleranceMinutes: Number(e.target.value) })
                }
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Poin Penalti Terlambat
              </label>
              <input
                type="number"
                value={Math.abs(form.latePenaltyPoints)}
                min={1}
                max={20}
                onChange={(e) =>
                  setForm({ ...form, latePenaltyPoints: -Math.abs(Number(e.target.value) || 1) })
                }
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Poin Penalti Alpha
              </label>
              <input
                type="number"
                value={Math.abs(form.alphaPenaltyPoints)}
                min={1}
                max={50}
                onChange={(e) =>
                  setForm({ ...form, alphaPenaltyPoints: -Math.abs(Number(e.target.value) || 1) })
                }
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.autoCharacterPointOnLate}
              onChange={(e) =>
                setForm({ ...form, autoCharacterPointOnLate: e.target.checked })
              }
              className="rounded border-slate-300 text-school-900"
            />
            <span>
              Catat poin pelanggaran karakter secara otomatis saat siswa berstatus Terlambat atau
              Alpha.
            </span>
          </label>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            className="h-10 px-5 bg-school-900 hover:bg-school-800 text-white rounded-lg text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Pengaturan</span>
          </button>
        </div>
      </form>

      {/* Kalender Aktif & Hari Libur */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-50 text-amber-700 shrink-0">
            <CalendarOff className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Kalender Aktif &amp; Hari Libur
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Tandai tanggal Libur Nasional, Libur Semester, atau Kegiatan Sekolah/Non-KBM. Hari{' '}
              <strong className="text-slate-700">Minggu</strong> otomatis dihitung sebagai hari
              libur akhir pekan sehingga siswa tidak masuk hitungan Alpha atau Belum Absen.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddHolidaySubmit}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1"
        >
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal</label>
            <input
              type="date"
              value={holidayDate}
              onChange={(e) => setHolidayDate(e.target.value)}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums outline-none focus:border-school-700"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
            <select
              value={holidayType}
              onChange={(e) => setHolidayType(e.target.value as HolidayType)}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:border-school-700"
            >
              {HOLIDAY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama / Keterangan
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
                placeholder="Mis. Hari Kemerdekaan RI"
                className="flex-1 min-w-0 h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
              />
              <button
                type="submit"
                className="h-10 px-3.5 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah</span>
              </button>
            </div>
          </div>
        </form>

        <div className="border border-slate-200 rounded-lg overflow-hidden">
          {sortedHolidays.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              Belum ada tanggal libur khusus yang ditambahkan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Tanggal</th>
                    <th className="py-2.5 px-4">Keterangan Hari Libur</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Kategori</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedHolidays.map((item) => {
                    const typeColor =
                      item.type === 'Hari Libur Nasional'
                        ? 'text-red-700 bg-red-50 border-red-200'
                        : item.type === 'Libur Semester'
                        ? 'text-school-900 bg-school-50 border-school-200'
                        : 'text-amber-800 bg-amber-50 border-amber-200';
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <p className="text-xs font-semibold text-slate-900">
                            {formatIndonesianDate(item.date)}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            {item.date}
                          </p>
                        </td>
                        <td className="py-2.5 px-4 text-xs sm:text-sm font-medium text-slate-800">
                          {item.name}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${typeColor}`}
                          >
                            {item.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onDeleteHoliday(item)}
                            title={`Hapus ${item.name}`}
                            aria-label={`Hapus ${item.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Backup & Restore Database */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Backup &amp; Restore Data</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Unduh seluruh database lokal (siswa, absensi, poin karakter, hari libur, audit log, dan
            pengaturan) ke satu file cadangan <span className="font-mono">.json</span>, atau pulihkan
            kembali kapan saja.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Cadangkan Database</p>
              <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                {database.students.length} siswa · {database.attendance.length} absensi ·{' '}
                {database.characterRecords.length} poin · {(database.holidays || []).length} libur ·{' '}
                {database.auditLogs.length} log
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer self-start"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Backup (.json)</span>
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Pulihkan Database</p>
              <p className="text-xs text-slate-500 mt-1">
                Unggah file <span className="font-mono">.json</span> cadangan. Anda akan diminta
                konfirmasi sebelum data lama ditimpa.
              </p>
            </div>
            <div>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="h-9 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore Data (.json)</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Storage Mode & Reset Demo Data */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-slate-100 text-slate-700 shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Penyimpanan &amp; Koneksi Firebase
              </h2>
              <SyncStatusBadge syncState={syncState} />
            </div>
            <p className="text-xs font-semibold text-school-800 mt-1.5">{dbStatus.label}</p>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{dbStatus.description}</p>
            {syncState.lastSyncedAt && (
              <p className="text-[11px] text-slate-500 mt-1.5 font-mono tabular-nums">
                Sinkron terakhir:{' '}
                {new Intl.DateTimeFormat('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'medium',
                }).format(new Date(syncState.lastSyncedAt))}
              </p>
            )}
            {syncState.errorMessage && (
              <div className="mt-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
                <p className="font-semibold">Status Koneksi: {syncState.errorMessage}</p>
                {syncState.errorCode === 'permission-denied' && (
                  <p className="mt-1">
                    Buka <strong>Firebase Console &rarr; Firestore Database &rarr; Rules</strong> pada
                    proyek <span className="font-mono">{dbStatus.projectId}</span> dan pastikan
                    aturan baca/tulis sudah aktif untuk pengujian aplikasi.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Reset Data Demo</p>
            <p className="text-xs text-slate-500">
              Kembalikan seluruh daftar siswa, absensi, poin karakter, dan pengaturan ke data awal
              SMPN 2 Percut Sei Tuan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="h-9 px-4 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Data Demo</span>
          </button>
        </div>
      </section>

      {/* Restore Confirmation Modal */}
      {pendingRestore && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Konfirmasi Restore Database</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Seluruh data yang tersimpan saat ini akan ditimpa dengan isi berkas{' '}
              <strong className="text-slate-900 break-all">{pendingRestore.fileName}</strong>:
            </p>
            <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 font-mono tabular-nums space-y-1">
              <p>Data Siswa: {pendingRestore.db.students.length} baris</p>
              <p>Catatan Absensi: {pendingRestore.db.attendance.length} baris</p>
              <p>Poin Karakter: {pendingRestore.db.characterRecords.length} baris</p>
              <p>Audit Log: {pendingRestore.db.auditLogs.length} baris</p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestoreDatabase(pendingRestore.db, pendingRestore.fileName);
                  setForm({ ...pendingRestore.db.settings });
                  setPendingRestore(null);
                }}
                className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Ya, Pulihkan Data
              </button>
            </div>
          </div>
        </div>
      )}

      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Reset Semua Data Demo?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Seluruh perubahan yang tersimpan di browser ini akan diganti dengan data contoh awal
              UPT SPF SMPN 2 Percut Sei Tuan.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setShowResetConfirm(false);
                }}
                className="h-9 px-4 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Ya, Reset Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
