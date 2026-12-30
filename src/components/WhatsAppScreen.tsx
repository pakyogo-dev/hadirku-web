import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  ListChecks,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  Square,
  X,
} from 'lucide-react';
import {
  AttendanceFilter,
  AttendanceRecord,
  AuthUser,
  SchoolSettings,
  Student,
} from '../types';
import { DEFAULT_WA_TEMPLATE } from '../data/seedData';
import {
  buildWhatsAppUrl,
  formatIndonesianDate,
  normalizeIndonesianPhone,
  renderWhatsAppMessage,
} from '../lib/storage';
import { StatusLabel } from './StatusLabel';

interface WhatsAppScreenProps {
  user: AuthUser;
  students: Student[];
  attendance: AttendanceRecord[];
  settings: SchoolSettings;
  todayISO: string;
  onSaveTemplate: (template: string) => void;
  onLogSend: (studentName: string, className: string, status: string, phone: string) => void;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

const TEMPLATE_VARIABLES = ['{nama}', '{kelas}', '{status}', '{jam}', '{jam_pulang}', '{tanggal}'];

export const WhatsAppScreen: React.FC<WhatsAppScreenProps> = ({
  user,
  students,
  attendance,
  settings,
  todayISO,
  onSaveTemplate,
  onLogSend,
  onNotify,
}) => {
  const canEditTemplate =
    user.role === 'admin' || user.role === 'kepsek' || user.role === 'guru';
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [statusFilter, setStatusFilter] = useState<AttendanceFilter>('Terlambat');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [targetMode, setTargetMode] = useState<'all' | 'selected'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [queueOpen, setQueueOpen] = useState(false);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [templateDraft, setTemplateDraft] = useState(
    settings.waMessageTemplate || DEFAULT_WA_TEMPLATE
  );

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const classes = useMemo(
    () => Array.from(new Set(activeStudents.map((s) => s.className))).sort(),
    [activeStudents]
  );

  const dayMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    attendance
      .filter((a) => a.date === selectedDate)
      .forEach((a) => map.set(a.studentId, a));
    return map;
  }, [attendance, selectedDate]);

  const rows = useMemo(() => {
    return activeStudents
      .map((student) => {
        const rec = dayMap.get(student.id);
        return {
          student,
          record: rec,
          status: rec?.status ?? ('Belum Absen' as const),
          time: rec?.jamDatang ?? rec?.time ?? '-',
          jamPulang: rec?.jamPulang ?? '-',
        };
      })
      .filter((item) => {
        if (classFilter !== 'ALL' && item.student.className !== classFilter) return false;
        if (statusFilter !== 'ALL') {
          if (statusFilter === 'IZIN_SAKIT') {
            if (item.status !== 'Izin' && item.status !== 'Sakit') return false;
          } else if (statusFilter === 'BELUM_ABSEN') {
            if (item.record) return false;
          } else if (item.status !== statusFilter) {
            return false;
          }
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            item.student.name.toLowerCase().includes(q) ||
            item.student.nisn.includes(q) ||
            (item.student.parentName ?? '').toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [activeStudents, dayMap, classFilter, statusFilter, searchQuery]);

  const targets = useMemo(() => {
    if (targetMode === 'all') return rows;
    return rows.filter((r) => selectedIds.has(r.student.id));
  }, [targetMode, rows, selectedIds]);

  const queueItems = useMemo(() => {
    return activeStudents
      .filter((s) => selectedIds.has(s.id))
      .map((student) => {
        const rec = dayMap.get(student.id);
        const status = rec?.status ?? ('Belum Absen' as const);
        const time = rec?.jamDatang ?? rec?.time ?? '-';
        const jamPulang = rec?.jamPulang ?? '-';
        const normalizedPhone = normalizeIndonesianPhone(student.parentPhone);
        const message = renderWhatsAppMessage(templateDraft, {
          nama: student.name,
          kelas: student.className,
          status,
          jam: time !== '-' ? time : settings.schoolStartTime,
          jamPulang,
          tanggal: formatIndonesianDate(selectedDate),
        });
        const waUrl = buildWhatsAppUrl(student.parentPhone, message);
        return {
          student,
          status,
          time,
          normalizedPhone,
          waUrl,
        };
      });
  }, [activeStudents, selectedIds, dayMap, templateDraft, settings.schoolStartTime, selectedDate]);

  const nextUnsentQueueItem = useMemo(
    () => queueItems.find((item) => item.waUrl && !sentIds.has(item.student.id)) ?? null,
    [queueItems, sentIds]
  );

  const sentCount = useMemo(
    () => queueItems.filter((item) => sentIds.has(item.student.id)).length,
    [queueItems, sentIds]
  );

  const markQueueSent = (item: (typeof queueItems)[number]) => {
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(item.student.id);
      return next;
    });
    onLogSend(
      item.student.name,
      item.student.className,
      item.status,
      item.normalizedPhone ?? ''
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    const allSelected =
      rows.length > 0 && rows.every((r) => selectedIds.has(r.student.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rows.map((r) => r.student.id)));
    }
  };

  const handleInsertVariable = (variable: string) => {
    setTemplateDraft((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${variable}`);
  };

  const handleSaveTemplate = () => {
    if (!templateDraft.trim()) {
      onNotify('Template pesan tidak boleh kosong.', 'error');
      return;
    }
    onSaveTemplate(templateDraft.trim());
    onNotify('Template pesan WhatsApp berhasil disimpan.', 'success');
  };

  const previewRow = targets[0] ?? rows[0];
  const formattedDate = formatIndonesianDate(selectedDate);
  const previewMessage = renderWhatsAppMessage(templateDraft, {
    nama: previewRow?.student.name ?? 'Muhammad Rizky Pratama',
    kelas: previewRow?.student.className ?? 'VIII-A',
    status: previewRow?.status ?? 'Terlambat',
    jam: previewRow?.time && previewRow.time !== '-' ? previewRow.time : settings.schoolStartTime,
    jamPulang: previewRow?.jamPulang && previewRow.jamPulang !== '-' ? previewRow.jamPulang : '13:15',
    tanggal: formattedDate,
  });

  const validPhoneCount = targets.filter((t) =>
    Boolean(normalizeIndonesianPhone(t.student.parentPhone))
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Notifikasi WhatsApp Orang Tua
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Siapkan pesan otomatis dan kirim langsung melalui WhatsApp (`wa.me/62...`) ke nomor
            orang tua/wali siswa.
          </p>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          aria-label="Pilih tanggal laporan WA"
          className="h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 font-mono tabular-nums self-start lg:self-auto"
        />
      </div>

      {/* Template Editor & Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Template Pesan Otomatis
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Gunakan variabel dinamis agar pesan terisi otomatis sesuai data siswa.
              </p>
            </div>

            {canEditTemplate && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTemplateDraft(DEFAULT_WA_TEMPLATE)}
                  className="h-8 px-2.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  className="h-8 px-3 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Template</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Sisipkan variabel:</span>
            {TEMPLATE_VARIABLES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => handleInsertVariable(v)}
                className="px-2 py-1 bg-school-50 hover:bg-school-100 border border-school-900/15 rounded text-xs font-mono text-school-900 cursor-pointer"
              >
                {v}
              </button>
            ))}
          </div>

          <textarea
            rows={6}
            value={templateDraft}
            onChange={(e) => setTemplateDraft(e.target.value)}
            disabled={!canEditTemplate}
            className="w-full flex-1 p-3.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 leading-relaxed outline-none focus:border-school-700 disabled:bg-slate-50"
          />
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <h2 className="text-base font-bold text-slate-900 mb-1">Pratinjau Pesan</h2>
          <p className="text-xs text-slate-500 mb-3">
            Contoh tampilan pesan untuk{' '}
            <span className="font-semibold text-slate-700">
              {previewRow?.student.name ?? 'siswa contoh'}
            </span>
            .
          </p>
          <div className="flex-1 bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-4 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
            {previewMessage}
          </div>
        </section>
      </div>

      {/* Filters & Recipients Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-60">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, NISN, atau wali..."
                  className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded-lg text-xs outline-none focus:border-school-700"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AttendanceFilter)}
                aria-label="Filter status siswa"
                className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-700"
              >
                <option value="Terlambat">Khusus Terlambat</option>
                <option value="Alpha">Khusus Alpha</option>
                <option value="BELUM_ABSEN">Khusus Belum Absen</option>
                <option value="IZIN_SAKIT">Izin / Sakit</option>
                <option value="Hadir">Hadir</option>
                <option value="ALL">Semua Status</option>
              </select>

              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter kelas"
                className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    Kelas {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setTargetMode('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  targetMode === 'all'
                    ? 'bg-white text-school-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Siswa ({rows.length})
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('selected')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  targetMode === 'selected'
                    ? 'bg-white text-school-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pilih Tertentu ({selectedIds.size})
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs text-slate-600 space-y-0.5">
              <p>
                Target aktif: <strong className="font-mono tabular-nums">{targets.length}</strong>{' '}
                siswa ({validPhoneCount} memiliki nomor HP valid).
              </p>
              <p className="text-slate-500">
                Format nomor otomatis dinormalisasi ke <span className="font-mono">62...</span>{' '}
                (mendukung <span className="font-mono">08...</span> maupun{' '}
                <span className="font-mono">62...</span>).
              </p>
            </div>

            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => {
                setSentIds(new Set());
                setQueueOpen(true);
              }}
              className="h-10 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors self-start sm:self-auto"
            >
              <ListChecks className="w-4 h-4 shrink-0" />
              <span>Kirim ke Semua yang Dicentang ({selectedIds.size} siswa)</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-10">
                  <button
                    type="button"
                    onClick={toggleSelectAllVisible}
                    aria-label="Pilih semua baris"
                    className="text-slate-500 hover:text-school-900 cursor-pointer flex items-center"
                  >
                    {rows.length > 0 && rows.every((r) => selectedIds.has(r.student.id)) ? (
                      <CheckSquare className="w-4 h-4 text-school-900" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-4">Siswa</th>
                <th className="py-3 px-4">Status Hari Ini</th>
                <th className="py-3 px-4">Jam</th>
                <th className="py-3 px-4">Orang Tua / Wali</th>
                <th className="py-3 px-4">No. HP (WA)</th>
                <th className="py-3 px-4 text-right">Kirim</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    Tidak ada siswa pada filter status/kelas ini.
                  </td>
                </tr>
              ) : (
                rows.map((item) => {
                  const isChecked = selectedIds.has(item.student.id);
                  const normalizedPhone = normalizeIndonesianPhone(item.student.parentPhone);
                  const message = renderWhatsAppMessage(templateDraft, {
                    nama: item.student.name,
                    kelas: item.student.className,
                    status: item.status,
                    jam: item.time !== '-' ? item.time : settings.schoolStartTime,
                    jamPulang: item.jamPulang,
                    tanggal: formattedDate,
                  });
                  const waUrl = buildWhatsAppUrl(item.student.parentPhone, message);
                  const muted = targetMode === 'selected' && !isChecked;

                  return (
                    <tr
                      key={item.student.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        muted ? 'opacity-50' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            toggleSelect(item.student.id);
                            if (targetMode !== 'selected') setTargetMode('selected');
                          }}
                          aria-label={`Pilih ${item.student.name}`}
                          className="text-slate-500 hover:text-school-900 cursor-pointer flex items-center"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-school-900" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{item.student.name}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {item.student.nisn} · {item.student.className}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={item.status} compact />
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {item.time}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {item.student.parentName || '-'}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {normalizedPhone ? `+${normalizedPhone}` : 'Belum diisi'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              onLogSend(
                                item.student.name,
                                item.student.className,
                                item.status,
                                normalizedPhone ?? ''
                              )
                            }
                            className="inline-flex items-center gap-1.5 h-8 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Kirim WA</span>
                            <ExternalLink className="w-3 h-3 opacity-80" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">No. tidak valid</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sequential Send Queue Modal */}
      {queueOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Antrean Kirim WhatsApp Berurutan"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-5"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Antrean Kirim WA Berurutan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dikirim satu per satu agar tidak terblokir popup blocker browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                aria-label="Tutup antrean"
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Progress & Next Action */}
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 flex-1">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>Progres Pengiriman</span>
                  <span className="font-mono tabular-nums">
                    {sentCount} / {queueItems.length} selesai
                  </span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 transition-all duration-200"
                    style={{
                      width: `${
                        queueItems.length > 0
                          ? Math.round((sentCount / queueItems.length) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {nextUnsentQueueItem ? (
                <a
                  href={nextUnsentQueueItem.waUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markQueueSent(nextUnsentQueueItem)}
                  className="h-10 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Buka WA Berikutnya</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>
              ) : (
                <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Semua antrean selesai</span>
                </span>
              )}
            </div>

            {/* Queue List */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 divide-y divide-slate-100">
              {queueItems.map((item, idx) => {
                const isSent = sentIds.has(item.student.id);
                const isNext = nextUnsentQueueItem?.student.id === item.student.id;
                return (
                  <div
                    key={item.student.id}
                    className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-2.5 rounded-lg ${
                      isNext ? 'bg-emerald-50/70' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          {idx + 1}.
                        </span>
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {item.student.name}
                        </p>
                      </div>
                      <p className="text-xs text-slate-500 pl-5 mt-0.5 font-mono tabular-nums">
                        Kelas {item.student.className} · {item.status} ·{' '}
                        {item.normalizedPhone ? `+${item.normalizedPhone}` : 'Nomor tidak valid'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pl-5 sm:pl-0 shrink-0">
                      {isSent ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Sudah Dikirim</span>
                        </span>
                      ) : item.waUrl ? (
                        <a
                          href={item.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => markQueueSent(item)}
                          className="h-8 px-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Buka WA</span>
                        </a>
                      ) : (
                        <span className="text-xs text-red-600 font-medium">No. HP invalid</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Klik &ldquo;Buka WA Berikutnya&rdquo; berurutan hingga seluruh siswa berstatus
                Sudah Dikirim.
              </p>
              <button
                type="button"
                onClick={() => setQueueOpen(false)}
                className="h-9 px-4 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
