import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AuthUser, Student } from '../types';
import { CLASS_LIST } from '../data/seedData';
import { DapodikPreviewModal } from './DapodikPreviewModal';

interface StudentsScreenProps {
  user: AuthUser;
  students: Student[];
  onSaveStudent: (student: Student, isNew: boolean) => void;
  onDeleteStudent: (student: Student) => void;
  onImportStudents: (rows: Student[], fileName: string, updateDuplicates: boolean) => void;
  onOpenCard: (studentId: string) => void;
}

const EMPTY_FORM: Student = {
  id: '',
  nisn: '',
  nipd: '',
  name: '',
  className: 'VII-A',
  gender: 'L',
  parentName: '',
  parentPhone: '',
  address: 'Percut Sei Tuan, Deli Serdang',
  status: 'Aktif',
};

export const StudentsScreen: React.FC<StudentsScreenProps> = ({
  user,
  students,
  onSaveStudent,
  onDeleteStudent,
  onImportStudents,
  onOpenCard,
}) => {
  const canManage = user.role !== 'siswa';
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [showDapodik, setShowDapodik] = useState(false);

  // Add/Edit Modal
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isNewStudent, setIsNewStudent] = useState(false);
  const [formError, setFormError] = useState('');

  // Delete Confirmation Modal
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

  const classes = useMemo(() => {
    const all = new Set([...CLASS_LIST, ...students.map((s) => s.className)]);
    return Array.from(all).sort();
  }, [students]);

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (classFilter !== 'ALL' && s.className !== classFilter) return false;
        if (genderFilter !== 'ALL' && s.gender !== genderFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.nisn.toLowerCase().includes(q) ||
            (s.parentName ?? '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.className.localeCompare(b.className) || a.name.localeCompare(b.name));
  }, [students, classFilter, genderFilter, searchQuery]);

  const openAddModal = () => {
    setFormError('');
    setIsNewStudent(true);
    setEditingStudent({ ...EMPTY_FORM });
  };

  const openEditModal = (student: Student) => {
    setFormError('');
    setIsNewStudent(false);
    setEditingStudent({ ...student });
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    const cleanNisn = editingStudent.nisn.trim();
    const cleanName = editingStudent.name.trim();
    if (!cleanNisn || cleanNisn.length < 5) {
      setFormError('NISN wajib diisi minimal 5 digit.');
      return;
    }
    if (!cleanName) {
      setFormError('Nama lengkap siswa wajib diisi.');
      return;
    }
    if (
      isNewStudent &&
      students.some((s) => s.nisn.trim() === cleanNisn)
    ) {
      setFormError(`NISN "${cleanNisn}" sudah terdaftar.`);
      return;
    }

    onSaveStudent(
      {
        ...editingStudent,
        id: isNewStudent ? `std-${cleanNisn}-${Date.now()}` : editingStudent.id,
        nisn: cleanNisn,
        name: cleanName,
      },
      isNewStudent
    );
    setEditingStudent(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Manajemen Data Siswa
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Total <span className="font-mono tabular-nums font-semibold">{students.length}</span>{' '}
            siswa terdaftar dalam{' '}
            <span className="font-mono tabular-nums font-semibold">
              {new Set(students.map((s) => s.className)).size}
            </span>{' '}
            rombongan belajar.
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDapodik(true)}
              className="h-10 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs sm:text-sm font-semibold text-slate-800 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Impor &amp; Preview Dapodik</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="h-10 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Siswa</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters & Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa, NISN, atau nama wali..."
              className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded-lg text-xs text-slate-900 outline-none focus:border-school-700"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter kelas"
            className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-700"
          >
            <option value="ALL">Semua Kelas</option>
            {classes.map((cls) => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value as 'ALL' | 'L' | 'P')}
            aria-label="Filter jenis kelamin"
            className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-700"
          >
            <option value="ALL">Semua JK (L/P)</option>
            <option value="L">Laki-laki (L)</option>
            <option value="P">Perempuan (P)</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-10">No</th>
                <th className="py-3 px-4">NISN</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">L/P</th>
                <th className="py-3 px-4">Orang Tua / Wali</th>
                <th className="py-3 px-4">No. HP Wali</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-sm text-slate-500">
                    Tidak ada data siswa yang sesuai dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 text-xs text-slate-500 font-mono tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-school-900 font-medium whitespace-nowrap">
                      {s.nisn}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                      {s.name}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {s.className}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{s.gender}</td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {s.parentName || '-'}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {s.parentPhone || '-'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenCard(s.id)}
                          title="Buat Kartu QR"
                          className="p-1.5 text-school-800 hover:bg-school-50 rounded-md cursor-pointer"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              title="Edit Data"
                              className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setStudentToDelete(s)}
                              title="Hapus Data"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dapodik Import Modal */}
      {showDapodik && (
        <DapodikPreviewModal
          existingStudents={students}
          onClose={() => setShowDapodik(false)}
          onImport={(rows, fileName, updateDuplicates) => {
            onImportStudents(rows, fileName, updateDuplicates);
            setShowDapodik(false);
          }}
        />
      )}

      {/* Add / Edit Student Modal */}
      {editingStudent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveForm}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-xl"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {isNewStudent ? 'Tambah Data Siswa Baru' : 'Edit Data Siswa'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NISN *
                </label>
                <input
                  type="text"
                  value={editingStudent.nisn}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, nisn: e.target.value })
                  }
                  placeholder="Contoh: 0123456999"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums outline-none focus:border-school-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIPD / NIS (Opsional)
                </label>
                <input
                  type="text"
                  value={editingStudent.nipd ?? ''}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, nipd: e.target.value })
                  }
                  placeholder="Contoh: 24150"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums outline-none focus:border-school-700"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Siswa *
                </label>
                <input
                  type="text"
                  value={editingStudent.name}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, name: e.target.value })
                  }
                  placeholder="Sesuai akta / Dapodik"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rombel / Kelas
                </label>
                <select
                  value={editingStudent.className}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, className: e.target.value })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:border-school-700"
                >
                  {classes.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Kelamin
                </label>
                <select
                  value={editingStudent.gender}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      gender: e.target.value as 'L' | 'P',
                    })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:border-school-700"
                >
                  <option value="L">Laki-laki (L)</option>
                  <option value="P">Perempuan (P)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Orang Tua / Wali
                </label>
                <input
                  type="text"
                  value={editingStudent.parentName ?? ''}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parentName: e.target.value })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. HP Orang Tua
                </label>
                <input
                  type="text"
                  value={editingStudent.parentPhone ?? ''}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parentPhone: e.target.value })
                  }
                  placeholder="0812..."
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums outline-none focus:border-school-700"
                />
              </div>

              {formError && (
                <p className="sm:col-span-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}
            </div>

            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Simpan Data
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {studentToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Hapus Data Siswa?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Apakah Anda yakin ingin menghapus data{' '}
              <strong className="text-slate-900">{studentToDelete.name}</strong> (NISN{' '}
              <span className="font-mono">{studentToDelete.nisn}</span>)?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteStudent(studentToDelete);
                  setStudentToDelete(null);
                }}
                className="h-9 px-4 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
