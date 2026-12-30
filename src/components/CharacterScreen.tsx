import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AuthUser, CharacterRecord, CharacterType, Student } from '../types';
import { formatIndonesianDate } from '../lib/storage';

interface CharacterScreenProps {
  user: AuthUser;
  students: Student[];
  characterRecords: CharacterRecord[];
  todayISO: string;
  onAddRecord: (payload: Omit<CharacterRecord, 'id' | 'createdAt'>) => void;
  onDeleteRecord: (record: CharacterRecord) => void;
}

const PRESET_CATEGORIES: Record<CharacterType, string[]> = {
  Prestasi: [
    'Akademik & Olimpiade',
    'Kedisiplinan & Keteladanan',
    'Organisasi & Kepemimpinan',
    'Olahraga & Seni',
    'Kepedulian Lingkungan',
  ],
  Pelanggaran: [
    'Keterlambatan',
    'Ketidakhadiran Tanpa Keterangan',
    'Kerapian & Seragam',
    'Tata Tertib Kelas',
    'Sikap & Etika',
  ],
};

export const CharacterScreen: React.FC<CharacterScreenProps> = ({
  user,
  students,
  characterRecords,
  todayISO,
  onAddRecord,
  onDeleteRecord,
}) => {
  const canEdit = user.role !== 'siswa';
  const [activeTab, setActiveTab] = useState<'history' | 'summary'>('history');
  const [typeFilter, setTypeFilter] = useState<'ALL' | CharacterType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);

  // Add Form state
  const [formStudentId, setFormStudentId] = useState(students[0]?.id ?? '');
  const [formType, setFormType] = useState<CharacterType>('Prestasi');
  const [formCategory, setFormCategory] = useState(PRESET_CATEGORIES.Prestasi[0]);
  const [formPoints, setFormPoints] = useState(5);
  const [formDesc, setFormDesc] = useState('');
  const [formDate, setFormDate] = useState(todayISO);

  const visibleRecords = useMemo(() => {
    return characterRecords.filter((rec) => {
      if (user.role === 'siswa' && rec.nisn !== user.nipOrNisn) return false;
      if (typeFilter !== 'ALL' && rec.type !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          rec.studentName.toLowerCase().includes(q) ||
          rec.category.toLowerCase().includes(q) ||
          rec.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [characterRecords, user, typeFilter, searchQuery]);

  const totals = useMemo(() => {
    const base =
      user.role === 'siswa'
        ? characterRecords.filter((r) => r.nisn === user.nipOrNisn)
        : characterRecords;
    const prestasiCount = base.filter((r) => r.type === 'Prestasi').length;
    const pelanggaranCount = base.filter((r) => r.type === 'Pelanggaran').length;
    const linkedAutoCount = base.filter((r) => Boolean(r.linkedAttendanceId)).length;
    const netPoints = base.reduce((sum, r) => sum + r.points, 0);
    return { prestasiCount, pelanggaranCount, linkedAutoCount, netPoints };
  }, [characterRecords, user]);

  const studentSummary = useMemo(() => {
    const targetStudents =
      user.role === 'siswa'
        ? students.filter((s) => s.nisn === user.nipOrNisn)
        : students.filter((s) => s.status === 'Aktif');

    return targetStudents
      .map((s) => {
        const recs = characterRecords.filter((r) => r.studentId === s.id);
        const prestasi = recs
          .filter((r) => r.type === 'Prestasi')
          .reduce((acc, r) => acc + r.points, 0);
        const pelanggaran = recs
          .filter((r) => r.type === 'Pelanggaran')
          .reduce((acc, r) => acc + r.points, 0);
        const total = prestasi + pelanggaran;
        return { student: s, count: recs.length, prestasi, pelanggaran, total };
      })
      .filter((row) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            row.student.name.toLowerCase().includes(q) ||
            row.student.nisn.includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.total - b.total);
  }, [students, characterRecords, user, searchQuery]);

  const handleOpenAdd = () => {
    setFormStudentId(students[0]?.id ?? '');
    setFormType('Prestasi');
    setFormCategory(PRESET_CATEGORIES.Prestasi[0]);
    setFormPoints(5);
    setFormDesc('');
    setFormDate(todayISO);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const student = students.find((s) => s.id === formStudentId);
    if (!student || !formDesc.trim()) return;

    const absPoints = Math.max(1, Math.abs(Number(formPoints) || 1));
    const signedPoints = formType === 'Prestasi' ? absPoints : -absPoints;

    onAddRecord({
      studentId: student.id,
      nisn: student.nisn,
      studentName: student.name,
      className: student.className,
      date: formDate,
      type: formType,
      category: formCategory,
      description: formDesc.trim(),
      points: signedPoints,
      recordedBy: user.name,
    });
    setShowModal(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Pembinaan Karakter &amp; Poin Siswa
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pencatatan prestasi dan pelanggaran yang terhubung otomatis dengan keterlambatan atau
            Alpha.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-school-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Riwayat Catatan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'summary'
                  ? 'bg-white text-school-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap per Siswa
            </button>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Poin Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Catatan Prestasi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {totals.prestasiCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Catatan Pelanggaran</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {totals.pelanggaranCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Terhubung dari Absensi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {totals.linkedAutoCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-600">Saldo Poin Bersih</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              totals.netPoints >= 0 ? 'text-school-900' : 'text-red-700'
            }`}
          >
            {totals.netPoints > 0 ? `+${totals.netPoints}` : totals.netPoints}
          </p>
        </div>
      </div>

      {/* Table Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari siswa, kategori, atau uraian..."
              className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded-lg text-xs outline-none focus:border-school-700"
            />
          </div>

          {activeTab === 'history' && (
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | CharacterType)}
              className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-700"
            >
              <option value="ALL">Semua Jenis</option>
              <option value="Prestasi">Prestasi (+)</option>
              <option value="Pelanggaran">Pelanggaran (-)</option>
            </select>
          )}
        </div>

        {activeTab === 'history' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-4">Jenis &amp; Kategori</th>
                  <th className="py-3 px-4">Uraian Catatan</th>
                  <th className="py-3 px-4 text-right">Poin</th>
                  {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canEdit ? 6 : 5}
                      className="py-10 px-4 text-center text-sm text-slate-500"
                    >
                      Belum ada catatan pembinaan karakter.
                    </td>
                  </tr>
                ) : (
                  visibleRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap font-mono tabular-nums">
                        {rec.date}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{rec.studentName}</p>
                        <p className="text-xs text-slate-500">Kelas {rec.className}</p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            rec.type === 'Prestasi' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {rec.type === 'Prestasi' ? (
                            <Award className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          <span>{rec.type}</span>
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {rec.category}
                          {rec.linkedAttendanceId ? ' · Otomatis' : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 max-w-sm">
                        <p>{rec.description}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Oleh: {rec.recordedBy}
                        </p>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          rec.points >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {rec.points > 0 ? `+${rec.points}` : rec.points}
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec)}
                            title="Hapus Catatan"
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">NISN</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4 text-right">Prestasi</th>
                  <th className="py-3 px-4 text-right">Pelanggaran</th>
                  <th className="py-3 px-4 text-right">Poin Bersih</th>
                  <th className="py-3 px-4">Status Pembinaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {studentSummary.map((row) => (
                  <tr key={row.student.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                      {row.student.nisn}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {row.student.name}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{row.student.className}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      +{row.prestasi}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700 font-medium">
                      {row.pelanggaran}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                        row.total >= 0 ? 'text-school-900' : 'text-red-700'
                      }`}
                    >
                      {row.total > 0 ? `+${row.total}` : row.total}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      {row.total <= -5 ? (
                        <span className="text-red-700">Perlu Pembinaan Wali Kelas</span>
                      ) : row.total < 0 ? (
                        <span className="text-amber-700">Perlu Pengingat</span>
                      ) : row.total >= 10 ? (
                        <span className="text-emerald-700">Siswa Teladan</span>
                      ) : (
                        <span className="text-slate-600">Baik</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add Character Record Modal */}
      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-xl"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Catat Poin Karakter Siswa</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Siswa
                </label>
                <select
                  value={formStudentId}
                  onChange={(e) => setFormStudentId(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {students
                    .filter((s) => s.status === 'Aktif')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.className} — {s.name} ({s.nisn})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis Catatan
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => {
                      const next = e.target.value as CharacterType;
                      setFormType(next);
                      setFormCategory(PRESET_CATEGORIES[next][0]);
                      setFormPoints(next === 'Prestasi' ? 5 : 2);
                    }}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Prestasi">Prestasi (+)</option>
                    <option value="Pelanggaran">Pelanggaran (-)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal ({formatIndonesianDate(formDate).split(',')[0]})
                  </label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {PRESET_CATEGORIES[formType].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Besar Poin
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formPoints}
                    onChange={(e) => setFormPoints(Number(e.target.value))}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Uraian Singkat *
                </label>
                <textarea
                  rows={3}
                  required
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Tuliskan keterangan prestasi atau kejadian yang perlu dibina..."
                  className="w-full p-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Simpan Catatan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
