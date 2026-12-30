export type UserRole = 'admin' | 'kepsek' | 'guru' | 'siswa';

export type AttendanceStatus = 'Hadir' | 'Terlambat' | 'Izin' | 'Sakit' | 'Alpha';

export type AttendanceMode = 'datang' | 'pulang';

export type HolidayType =
  | 'Hari Libur Nasional'
  | 'Libur Semester'
  | 'Kegiatan Sekolah/Non-KBM';

export interface HolidayEntry {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  type: HolidayType;
}

export type CharacterType = 'Prestasi' | 'Pelanggaran';

export type AuditCategory =
  | 'LOGIN'
  | 'ABSENSI'
  | 'SISWA'
  | 'IMPOR'
  | 'KARAKTER'
  | 'WHATSAPP'
  | 'PENGGUNA'
  | 'PENGATURAN';

export type AttendanceFilter = AttendanceStatus | 'ALL' | 'IZIN_SAKIT' | 'BELUM_ABSEN';

export type NavTab =
  | 'dashboard'
  | 'absensi'
  | 'kartu'
  | 'siswa'
  | 'karakter'
  | 'notifikasi-wa'
  | 'pengguna'
  | 'audit'
  | 'pengaturan';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
  nipOrNisn: string;
  className?: string; // Untuk Wali Kelas atau Siswa
  avatarInitials: string;
}

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  name: string;
  email: string;
  role: Exclude<UserRole, 'siswa'>;
  nip: string;
  className?: string;
  active: boolean;
  createdAt: string;
}

export interface Student {
  id: string;
  nisn: string;
  nipd?: string;
  name: string;
  className: string;
  gender: 'L' | 'P';
  parentName?: string;
  parentPhone?: string;
  address?: string;
  status: 'Aktif' | 'Pindah' | 'Lulus';
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  nisn: string;
  studentName: string;
  className: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm (jam datang utama / fallback kompatibilitas)
  jamDatang?: string; // HH:mm
  jamPulang?: string; // HH:mm
  status: AttendanceStatus;
  method: 'QR/Barcode' | 'NISN' | 'Manual';
  note?: string;
  recordedBy: string;
  updatedAt: string; // ISO timestamp
}

export interface CharacterRecord {
  id: string;
  studentId: string;
  nisn: string;
  studentName: string;
  className: string;
  date: string; // YYYY-MM-DD
  type: CharacterType;
  category: string;
  description: string;
  points: number; // positif untuk prestasi, negatif untuk pelanggaran
  linkedAttendanceId?: string;
  recordedBy: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO string
  category: AuditCategory;
  actorName: string;
  actorRole: UserRole;
  action: string;
  details: string;
}

export interface SchoolSettings {
  schoolName: string;
  npsn: string;
  subDistrict: string;
  regency: string;
  province: string;
  address: string;
  principalName: string;
  principalNip: string;
  operatorName: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  schoolStartTime: string; // HH:mm, e.g. "07:15"
  lateToleranceMinutes: number; // e.g. 0 or 5
  autoCharacterPointOnLate: boolean;
  latePenaltyPoints: number; // negatif, e.g. -2
  alphaPenaltyPoints: number; // negatif, e.g. -5
  schoolLogoUrl: string;
  regencyLogoUrl: string;
  waMessageTemplate?: string;
}

export interface AppDatabase {
  students: Student[];
  attendance: AttendanceRecord[];
  characterRecords: CharacterRecord[];
  auditLogs: AuditLogEntry[];
  settings: SchoolSettings;
  managedUsers: UserAccount[];
  studentPasswords: Record<string, string>; // key: NISN -> password (default "123456")
  holidays: HolidayEntry[];
}
