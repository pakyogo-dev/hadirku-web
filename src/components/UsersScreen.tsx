import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  X,
} from 'lucide-react';
import { AuthUser, Student, UserAccount } from '../types';
import { CLASS_LIST, DEFAULT_STUDENT_PASSWORD } from '../data/seedData';

interface UsersScreenProps {
  currentUser: AuthUser;
  users: UserAccount[];
  students: Student[];
  studentPasswords: Record<string, string>;
  onSaveUser: (account: UserAccount, isNew: boolean) => void;
  onDeleteUser: (account: UserAccount) => void;
  onResetUserPassword: (account: UserAccount, newPassword: string) => void;
  onResetStudentPassword: (student: Student) => void;
}

const ROLE_LABELS: Record<UserAccount['role'], string> = {
  admin: 'Admin / Operator',
  kepsek: 'Kepala Sekolah',
  guru: 'Guru / Wali Kelas',
};

export const UsersScreen: React.FC<UsersScreenProps> = ({
  currentUser,
  users,
  students,
  studentPasswords,
  onSaveUser,
  onDeleteUser,
  onResetUserPassword,
  onResetStudentPassword,
}) => {
  const [tab, setTab] = useState<'staff' | 'siswa'>('staff');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserAccount['role']>('ALL');

  // Add/Edit Modal
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [formError, setFormError] = useState('');

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('guru123');

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);

  const filteredStaff = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.nip.toLowerCase().includes(q) ||
          (u.className ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, roleFilter, searchQuery]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (s.status !== 'Aktif') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.nisn.includes(q) ||
          s.className.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, searchQuery]);

  const openAdd = () => {
    setFormError('');
    setIsNew(true);
    setEditing({
      id: '',
      username: '',
      password: 'guru123',
      name: '',
      email: '',
      role: 'guru',
      nip: '',
      className: 'VII-B',
      active: true,
      createdAt: new Date().toISOString(),
    });
  };

  const openEdit = (acc: UserAccount) => {
    setFormError('');
    setIsNew(false);
    setEditing({ ...acc });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanUsername = editing.username.trim().toLowerCase().replace(/\s+/g, '');
    if (!cleanUsername) {
      setFormError('Username login wajib diisi.');
      return;
    }
    if (!editing.name.trim()) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }
    if (isNew && editing.password.trim().length < 4) {
      setFormError('Password awal minimal 4 karakter.');
      return;
    }
    if (
      users.some(
        (u) => u.username.toLowerCase() === cleanUsername && (isNew || u.id !== editing.id)
      )
    ) {
      setFormError(`Username "${cleanUsername}" sudah digunakan akun lain.`);
      return;
    }

    onSaveUser(
      {
        ...editing,
        id: isNew ? `usr-${editing.role}-${Date.now()}` : editing.id,
        username: cleanUsername,
        name: editing.name.trim(),
        email: editing.email.trim() || `${cleanUsername}@smpn2percut.sch.id`,
        className: editing.role === 'guru' ? editing.className || 'VII-A' : undefined,
      },
      isNew
    );
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Manajemen Pengguna
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Kelola akun Admin/Operator, Kepala Sekolah, Guru/Wali Kelas, serta reset password
            pengguna dan siswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('staff')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'staff'
                  ? 'bg-white text-school-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Akun Staf ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('siswa')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'siswa'
                  ? 'bg-white text-school-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Password Siswa ({students.filter((s) => s.status === 'Aktif').length})
            </button>
          </div>

          {tab === 'staff' && (
            <button
              type="button"
              onClick={openAdd}
              className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Akun</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table Card */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                tab === 'staff'
                  ? 'Cari nama, username, NIP, atau kelas...'
                  : 'Cari nama siswa, NISN, atau kelas...'
              }
              className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded-lg text-xs outline-none focus:border-school-700"
            />
          </div>

          {tab === 'staff' && (
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserAccount['role'])}
              className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-700"
            >
              <option value="ALL">Semua Peran</option>
              <option value="admin">Admin / Operator</option>
              <option value="kepsek">Kepala Sekolah</option>
              <option value="guru">Guru / Wali Kelas</option>
            </select>
          )}
        </div>

        {tab === 'staff' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">Username Login</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">NIP</th>
                  <th className="py-3 px-4">Wali Kelas</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStaff.map((acc) => {
                  const isSelf = acc.id === currentUser.id;
                  const RoleIcon =
                    acc.role === 'admin'
                      ? ShieldCheck
                      : acc.role === 'kepsek'
                      ? UserCog
                      : UserCheck;
                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          {acc.name}{' '}
                          {isSelf && (
                            <span className="text-[11px] font-medium text-school-800">(Anda)</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{acc.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono font-medium text-school-900 whitespace-nowrap">
                        {acc.username}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
                          <RoleIcon className="w-3.5 h-3.5 text-school-800 shrink-0" />
                          <span>{ROLE_LABELS[acc.role]}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {acc.nip || '-'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {acc.className || '-'}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span className={acc.active ? 'text-emerald-700' : 'text-red-700'}>
                          {acc.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(acc);
                              setNewPasswordInput(
                                acc.role === 'guru'
                                  ? 'guru123'
                                  : acc.role === 'kepsek'
                                  ? 'kepsek123'
                                  : 'admin123'
                              );
                            }}
                            title="Reset Password"
                            className="p-1.5 text-amber-700 hover:bg-amber-50 rounded-md cursor-pointer"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(acc)}
                            title="Edit Akun"
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(acc)}
                              title="Hapus Akun"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">NISN (Username)</th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Status Password</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((s) => {
                  const isCustom = Boolean(studentPasswords[s.nisn]);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs font-mono tabular-nums font-medium text-school-900">
                        {s.nisn}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{s.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{s.className}</td>
                      <td className="py-3 px-4 text-xs">
                        {isCustom ? (
                          <span className="text-school-800 font-medium">Sudah diganti siswa</span>
                        ) : (
                          <span className="text-slate-500">
                            Default (<span className="font-mono">{DEFAULT_STUDENT_PASSWORD}</span>)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onResetStudentPassword(s)}
                          className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Reset ke 123456</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Account Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-xl"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {isNew ? 'Tambah Akun Pengguna' : 'Edit Akun Pengguna'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="Contoh: Budi Santoso, S.Pd."
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-school-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username Login *
                </label>
                <input
                  type="text"
                  value={editing.username}
                  onChange={(e) => setEditing({ ...editing, username: e.target.value })}
                  placeholder="contoh: budi.santoso"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono outline-none focus:border-school-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
                <select
                  value={editing.role}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      role: e.target.value as UserAccount['role'],
                    })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="guru">Guru / Wali Kelas</option>
                  <option value="kepsek">Kepala Sekolah</option>
                  <option value="admin">Admin / Operator</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP</label>
                <input
                  type="text"
                  value={editing.nip}
                  onChange={(e) => setEditing({ ...editing, nip: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                />
              </div>

              {editing.role === 'guru' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Wali Kelas
                  </label>
                  <select
                    value={editing.className ?? 'VII-A'}
                    onChange={(e) => setEditing({ ...editing, className: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {CLASS_LIST.map((c) => (
                      <option key={c} value={c}>
                        Kelas {c}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status Akun
                  </label>
                  <select
                    value={editing.active ? 'active' : 'inactive'}
                    onChange={(e) =>
                      setEditing({ ...editing, active: e.target.value === 'active' })
                    }
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
              )}

              <div className={isNew ? 'sm:col-span-1' : 'sm:col-span-2'}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  placeholder="nama@smpn2percut.sch.id"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              {isNew && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password Awal *
                  </label>
                  <input
                    type="text"
                    value={editing.password}
                    onChange={(e) => setEditing({ ...editing, password: e.target.value })}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              )}

              {formError && (
                <p className="sm:col-span-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}
            </div>

            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Simpan Akun
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newPasswordInput.trim().length < 4) return;
              onResetUserPassword(resetTarget, newPasswordInput.trim());
              setResetTarget(null);
            }}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-6 shadow-xl space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Reset Password Akun</h3>
              <p className="text-xs text-slate-600 mt-1">
                Masukkan password baru untuk <strong>{resetTarget.name}</strong> (
                <span className="font-mono">{resetTarget.username}</span>).
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password Baru (minimal 4 karakter)
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono outline-none focus:border-school-700"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 px-4 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Simpan Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Hapus Akun Pengguna?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Yakin ingin menghapus akun <strong>{deleteTarget.name}</strong> (
              <span className="font-mono">{deleteTarget.username}</span>)?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-4 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteUser(deleteTarget);
                  setDeleteTarget(null);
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
