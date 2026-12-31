import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  KeyRound,
  Mail,
  ShieldCheck,
  UserCheck,
  UserCog,
  Zap,
} from 'lucide-react';
import { AuthUser, SchoolSettings, Student, UserAccount, UserRole } from '../types';
import { DEFAULT_STUDENT_PASSWORD, DEMO_USERS } from '../data/seedData';
import { LogoImage } from './BrandLogos';
import { SyncState } from '../lib/firestoreSync';
import { SyncStatusBadge } from './SyncStatusBadge';

interface AuthScreenProps {
  settings: SchoolSettings;
  managedUsers: UserAccount[];
  students: Student[];
  studentPasswords: Record<string, string>;
  syncState?: SyncState;
  onLogin: (user: AuthUser) => void;
}

const ROLE_OPTIONS: Array<{
  role: UserRole;
  tabLabel: string;
  label: string;
  shortDesc: string;
  defaultUser: string;
  defaultPass: string;
  placeholder: string;
  fieldLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    role: 'admin',
    tabLabel: 'Admin',
    label: 'Admin / Operator',
    shortDesc: 'Akses penuh: data siswa, impor Dapodik, pengguna, pengaturan, dan audit log.',
    defaultUser: 'admin',
    defaultPass: 'admin123',
    placeholder: 'admin atau operator@smpn2percut.sch.id',
    fieldLabel: 'Username / Email Admin',
    icon: ShieldCheck,
  },
  {
    role: 'kepsek',
    tabLabel: 'Kepsek',
    label: 'Kepala Sekolah',
    shortDesc: 'Akses penuh setara Admin: pantau semua kelas, WA, pengguna, log, & pengaturan.',
    defaultUser: 'kepsek',
    defaultPass: 'kepsek123',
    placeholder: 'kepsek atau kepsek@smpn2percut.sch.id',
    fieldLabel: 'Username / Email Kepsek',
    icon: UserCog,
  },
  {
    role: 'guru',
    tabLabel: 'Guru',
    label: 'Guru / Wali Kelas',
    shortDesc: 'Input absensi harian, scan QR gerbang, notifikasi WA, dan pembinaan karakter.',
    defaultUser: 'guru',
    defaultPass: 'guru123',
    placeholder: 'guru atau siti.rahmah@smpn2percut.sch.id',
    fieldLabel: 'Username / Email Guru',
    icon: UserCheck,
  },
  {
    role: 'siswa',
    tabLabel: 'Siswa',
    label: 'Siswa',
    shortDesc: 'Pantau riwayat kehadiran, poin karakter, dan kartu QR pribadi.',
    defaultUser: '0112345601',
    defaultPass: DEFAULT_STUDENT_PASSWORD,
    placeholder: 'Contoh: 0112345601',
    fieldLabel: 'NISN Siswa',
    icon: GraduationCap,
  },
];

function getInitials(name: string): string {
  const parts = name
    .replace(/,.*$/, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'HK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  settings,
  managedUsers,
  students,
  studentPasswords,
  syncState,
  onLogin,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('admin');
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [showDefaults, setShowDefaults] = useState(false);

  const currentRoleMeta = ROLE_OPTIONS.find((r) => r.role === selectedRole)!;

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
    const meta = ROLE_OPTIONS.find((r) => r.role === role)!;
    setIdentifier(meta.defaultUser);
    setPassword(meta.defaultPass);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanId) {
      setError('Mohon masukkan username, email, atau NISN terlebih dahulu.');
      return;
    }
    if (!cleanPass) {
      setError('Mohon masukkan kata sandi terlebih dahulu.');
      return;
    }

    if (selectedRole === 'siswa') {
      const student = students.find(
        (s) => s.status === 'Aktif' && s.nisn.trim() === cleanId
      );
      if (!student) {
        setError(`NISN "${identifier.trim()}" tidak ditemukan pada data siswa aktif.`);
        return;
      }
      const expectedPass = studentPasswords[student.nisn] ?? DEFAULT_STUDENT_PASSWORD;
      if (cleanPass !== expectedPass) {
        setError('Kata sandi siswa tidak sesuai. Password default siswa adalah 123456.');
        return;
      }
      onLogin({
        id: student.id,
        username: student.nisn,
        name: student.name,
        email: `${student.nisn}@siswa.smpn2percut.sch.id`,
        role: 'siswa',
        nipOrNisn: student.nisn,
        className: student.className,
        avatarInitials: getInitials(student.name),
      });
      return;
    }

    // Staff roles (admin / kepsek / guru)
    const found = managedUsers.find(
      (u) =>
        u.username.toLowerCase() === cleanId ||
        u.email.toLowerCase() === cleanId ||
        (u.nip && u.nip === cleanId)
    );

    if (!found) {
      setError(`Akun "${identifier.trim()}" tidak ditemukan. Cek daftar akun default di bawah.`);
      return;
    }
    if (!found.active) {
      setError('Akun ini sedang dinonaktifkan. Hubungi Admin/Operator sekolah.');
      return;
    }
    if (found.password !== cleanPass) {
      setError('Kata sandi tidak sesuai. Silakan periksa kembali.');
      return;
    }

    onLogin({
      id: found.id,
      username: found.username,
      name: found.name,
      email: found.email,
      role: found.role,
      nipOrNisn: found.nip || found.username,
      className: found.className,
      avatarInitials: getInitials(found.name),
    });
  };

  const handleDemoLogin = (role: UserRole) => {
    onLogin({ ...DEMO_USERS[role] });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Institutional Panel */}
      <aside className="lg:w-[46%] xl:w-[44%] bg-school-900 text-white px-6 py-8 sm:px-10 lg:px-14 lg:py-12 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-school-700/40 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -left-20 bottom-10 w-64 h-64 rounded-full bg-gold-500/10 pointer-events-none"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-8 lg:mb-12">
            <div className="flex items-center gap-3 bg-white/95 rounded-xl px-3.5 py-2.5 shadow-sm">
              <LogoImage
                src={settings.regencyLogoUrl}
                alt="Logo Kabupaten Deli Serdang"
                className="w-12 h-12 sm:w-14 sm:h-14"
                fallbackType="regency"
              />
              <div className="w-px h-10 bg-slate-200" />
              <LogoImage
                src={settings.schoolLogoUrl}
                alt="Logo UPT SPF SMPN 2 Percut Sei Tuan"
                className="w-12 h-12 sm:w-14 sm:h-14"
                fallbackType="school"
              />
            </div>
            <div className="text-xs leading-snug text-slate-200">
              <p className="font-semibold text-white">Pemerintah Kab. Deli Serdang</p>
              <p className="text-slate-300">Dinas Pendidikan</p>
            </div>
          </div>

          <div className="mb-4 max-w-lg">
            <h1 className="text-4xl sm:text-5xl font-bold leading-tight tracking-tight text-white">
              HadirKu
            </h1>
            <p className="text-lg sm:text-xl font-semibold text-gold-100 mt-1.5 tracking-tight">
              {settings.schoolName}
            </p>
          </div>
          <p className="text-sm sm:text-base font-medium text-white/95 mb-2">
            Sistem Absensi &amp; Pembinaan Karakter Siswa
          </p>
          <p className="text-sm sm:text-base text-slate-200/85 leading-relaxed max-w-md">
            Pencatatan kehadiran harian berbasis Kartu QR dan NISN, integrasi berkas Dapodik,
            notifikasi WhatsApp orang tua, serta pemantauan kedisiplinan siswa secara tertib.
          </p>
        </div>

        <div className="relative z-10 hidden lg:block pt-10 mt-10 border-t border-white/15">
          <div className="grid grid-cols-3 gap-6 text-sm">
            <div>
              <p className="font-semibold text-white mb-1">QR &amp; Barcode</p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Pindai cepat di gerbang atau cari nama siswa.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white mb-1">Notifikasi WA</p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Kirim info berurutan langsung ke wali murid.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white mb-1">Karakter Siswa</p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Poin prestasi &amp; keterlambatan terhubung otomatis.
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-300/80 mt-8">
            Beriman · Berilmu · Berprestasi · Berkarakter — NPSN{' '}
            <span className="font-mono tabular-nums">{settings.npsn}</span>
          </p>
        </div>
      </aside>

      {/* Right Login Form Panel */}
      <main className="flex-1 flex items-center justify-center px-5 py-8 sm:px-8 lg:px-14">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Masuk ke HadirKu</h2>
              <p className="text-sm text-slate-600 mt-1">
                Pilih peran pengguna untuk melanjutkan ke ruang kerja sekolah.
              </p>
            </div>
            {syncState && <SyncStatusBadge syncState={syncState} compact={false} />}
          </div>

          {/* 4-Role Selector Tabs */}
          <div
            role="tablist"
            aria-label="Pilih peran masuk"
            className="grid grid-cols-4 gap-1 p-1 bg-slate-200/70 rounded-xl mb-4"
          >
            {ROLE_OPTIONS.map((item) => {
              const isActive = selectedRole === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleRoleChange(item.role)}
                  className={`py-2 px-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap truncate cursor-pointer ${
                    isActive
                      ? 'bg-white text-school-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.tabLabel}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-600 mb-4 leading-relaxed">
            {currentRoleMeta.label}: {currentRoleMeta.shortDesc}
          </p>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                {currentRoleMeta.fieldLabel}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-identifier"
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setError('');
                  }}
                  placeholder={currentRoleMeta.placeholder}
                  className="w-full h-11 pl-10 pr-4 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-school-700 focus:ring-2 focus:ring-school-700/15 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Masukkan kata sandi"
                  className="w-full h-11 pl-10 pr-4 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-school-700 focus:ring-2 focus:ring-school-700/15 outline-none transition"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 bg-school-900 hover:bg-school-800 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Masuk sebagai {currentRoleMeta.label}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Collapsible Default Accounts Reference */}
          <div className="mt-4 border border-slate-200 rounded-xl bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setShowDefaults((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <span>Daftar Akun Default (Uji Coba)</span>
              {showDefaults ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {showDefaults && (
              <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 space-y-1.5 text-xs">
                {ROLE_OPTIONS.map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    onClick={() => handleRoleChange(r.role)}
                    className="w-full flex items-center justify-between gap-2 py-1 px-1.5 rounded hover:bg-slate-50 text-left cursor-pointer"
                  >
                    <span className="text-slate-700 font-medium">{r.label}</span>
                    <span className="font-mono text-slate-600">
                      {r.role === 'siswa' ? 'NISN' : r.defaultUser} / {r.defaultPass}
                    </span>
                  </button>
                ))}
                <p className="text-[11px] text-slate-500 pt-1">
                  Contoh NISN siswa: <span className="font-mono">0112345601</span> (Muhammad Rizky
                  Pratama).
                </p>
              </div>
            )}
          </div>

          {/* Demo Fast Access */}
          <div className="mt-5 pt-5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => handleDemoLogin(selectedRole)}
              className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>Masuk Demo (Cepat)</span>
            </button>

            <div className="grid grid-cols-4 gap-2 mt-3">
              {ROLE_OPTIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => handleDemoLogin(item.role)}
                    className="py-2 px-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-700 flex flex-col items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Icon className="w-4 h-4 text-school-800" />
                    <span className="truncate max-w-full">{item.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <footer className="mt-8 pt-4 border-t border-slate-200/80 text-center">
            <p className="text-xs font-medium text-slate-400 tracking-wide">
              &copy; pakyogo-dev 2026
            </p>
          </footer>
        </div>
      </main>
    </div>
  );
};
