import {
  AppDatabase,
  AttendanceRecord,
  AuditLogEntry,
  AuthUser,
  CharacterRecord,
  HolidayEntry,
  SchoolSettings,
  Student,
  UserAccount,
} from '../types';
import { DEFAULT_REGENCY_LOGO, DEFAULT_SCHOOL_LOGO } from '../components/BrandLogos';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getOffsetDateISO(daysAgo: number): string {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_WA_TEMPLATE =
  'Assalamu\'alaikum Wr. Wb.\nYth. Orang Tua/Wali dari *{nama}* (Kelas *{kelas}*).\n\nKami informasikan bahwa pada hari *{tanggal}*, status kehadiran ananda tercatat: *{status}* (pukul {jam} WIB).\n\nMohon konfirmasi atau perhatiannya demi kelancaran pembelajaran di UPT SPF SMPN 2 Percut Sei Tuan. Terima kasih.';

export const CLASS_LIST = ['VII-A', 'VII-B', 'VIII-A', 'VIII-B', 'IX-A', 'IX-B'];

export const DEFAULT_STUDENT_PASSWORD = '123456';

export const DEMO_USERS: Record<'admin' | 'kepsek' | 'guru' | 'siswa', AuthUser> = {
  admin: {
    id: 'usr-admin-1',
    username: 'admin',
    name: 'Hendra Wijaya, S.Kom.',
    email: 'operator@smpn2percut.sch.id',
    role: 'admin',
    nipOrNisn: '198604122011011004',
    avatarInitials: 'HW',
  },
  kepsek: {
    id: 'usr-kepsek-1',
    username: 'kepsek',
    name: 'Drs. H. Ahmad Nasution, M.Pd.',
    email: 'kepsek@smpn2percut.sch.id',
    role: 'kepsek',
    nipOrNisn: '196803151994031007',
    avatarInitials: 'AN',
  },
  guru: {
    id: 'usr-guru-1',
    username: 'guru',
    name: 'Siti Rahmah, S.Pd.',
    email: 'siti.rahmah@smpn2percut.sch.id',
    role: 'guru',
    nipOrNisn: '198907182014022003',
    className: 'VIII-A',
    avatarInitials: 'SR',
  },
  siswa: {
    id: 'usr-siswa-1',
    username: '0112345601',
    name: 'Muhammad Rizky Pratama',
    email: '0112345601@siswa.smpn2percut.sch.id',
    role: 'siswa',
    nipOrNisn: '0112345601',
    className: 'VIII-A',
    avatarInitials: 'MR',
  },
};

export function buildSeedUsers(): UserAccount[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'usr-admin-1',
      username: 'admin',
      password: 'admin123',
      name: 'Hendra Wijaya, S.Kom.',
      email: 'operator@smpn2percut.sch.id',
      role: 'admin',
      nip: '198604122011011004',
      active: true,
      createdAt: now,
    },
    {
      id: 'usr-kepsek-1',
      username: 'kepsek',
      password: 'kepsek123',
      name: 'Drs. H. Ahmad Nasution, M.Pd.',
      email: 'kepsek@smpn2percut.sch.id',
      role: 'kepsek',
      nip: '196803151994031007',
      active: true,
      createdAt: now,
    },
    {
      id: 'usr-guru-1',
      username: 'guru',
      password: 'guru123',
      name: 'Siti Rahmah, S.Pd.',
      email: 'siti.rahmah@smpn2percut.sch.id',
      role: 'guru',
      nip: '198907182014022003',
      className: 'VIII-A',
      active: true,
      createdAt: now,
    },
    {
      id: 'usr-guru-2',
      username: 'rudi.hartono',
      password: 'guru123',
      name: 'Rudi Hartono, S.Pd.',
      email: 'rudi.hartono@smpn2percut.sch.id',
      role: 'guru',
      nip: '198411022010011012',
      className: 'VII-A',
      active: true,
      createdAt: now,
    },
    {
      id: 'usr-guru-3',
      username: 'nuraini',
      password: 'guru123',
      name: 'Nuraini Lubis, S.Pd.',
      email: 'nuraini@smpn2percut.sch.id',
      role: 'guru',
      nip: '199103252019032008',
      className: 'IX-A',
      active: true,
      createdAt: now,
    },
  ];
}

export const DEFAULT_SETTINGS: SchoolSettings = {
  schoolName: 'UPT SPF SMPN 2 Percut Sei Tuan',
  npsn: '10214102',
  subDistrict: 'Kec. Percut Sei Tuan',
  regency: 'Kab. Deli Serdang',
  province: 'Sumatera Utara',
  address: 'Jl. Besar Tembung No. 2, Percut Sei Tuan, Deli Serdang',
  principalName: 'Drs. H. Ahmad Nasution, M.Pd.',
  principalNip: '196803151994031007',
  operatorName: 'Hendra Wijaya, S.Kom.',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  schoolStartTime: '07:15',
  lateToleranceMinutes: 0,
  autoCharacterPointOnLate: true,
  latePenaltyPoints: -2,
  alphaPenaltyPoints: -5,
  schoolLogoUrl: DEFAULT_SCHOOL_LOGO,
  regencyLogoUrl: DEFAULT_REGENCY_LOGO,
  waMessageTemplate: DEFAULT_WA_TEMPLATE,
};

export function buildSeedStudents(): Student[] {
  const rows: Array<[string, string, string, 'L' | 'P', string, string]> = [
    // VII-A
    ['0123456101', 'Alya Putri Maharani', 'VII-A', 'P', 'Budi Santoso', '081260011001'],
    ['0123456102', 'Dimas Aditya Putra', 'VII-A', 'L', 'Sugeng Riyadi', '081260011002'],
    ['0123456103', 'Fathiya Azzahra', 'VII-A', 'P', 'H. Ridwan Lubis', '081260011003'],
    ['0123456104', 'Gabriel Hutagalung', 'VII-A', 'L', 'Maruli Hutagalung', '081260011004'],
    ['0123456105', 'Naila Salsabila Siregar', 'VII-A', 'P', 'Irwan Siregar', '081260011005'],
    ['0123456106', 'Rafi Maulana Hasibuan', 'VII-A', 'L', 'Zulham Hasibuan', '081260011006'],
    // VII-B
    ['0123456201', 'Aura Cantika Dewi', 'VII-B', 'P', 'Agus Salim', '081260012001'],
    ['0123456202', 'Christian Simanjuntak', 'VII-B', 'L', 'Togar Simanjuntak', '081260012002'],
    ['0123456203', 'Daffa Alfarezi', 'VII-B', 'L', 'Dedi Kurniawan', '081260012003'],
    ['0123456204', 'Intan Permata Sari', 'VII-B', 'P', 'Suryadi', '081260012004'],
    ['0123456205', 'Muhammad Farhan', 'VII-B', 'L', 'Syamsul Bahri', '081260012005'],
    ['0123456206', 'Salwa Khairunnisa', 'VII-B', 'P', 'M. Yusuf', '081260012006'],
    // VIII-A
    ['0112345601', 'Muhammad Rizky Pratama', 'VIII-A', 'L', 'H. Ismail Pratama', '081260013001'],
    ['0112345602', 'Aisyah Nur Ramadhani', 'VIII-A', 'P', 'Fauzi Rahman', '081260013002'],
    ['0112345603', 'Kevin Pratama Ginting', 'VIII-A', 'L', 'Darwin Ginting', '081260013003'],
    ['0112345604', 'Meisya Putri Harahap', 'VIII-A', 'P', 'Arman Harahap', '081260013004'],
    ['0112345605', 'Reza Pahlevi Tanjung', 'VIII-A', 'L', 'Anwar Tanjung', '081260013005'],
    ['0112345606', 'Zaskia Amanda Putri', 'VIII-A', 'P', 'Herianto', '081260013006'],
    // VIII-B
    ['0112345701', 'Aldi Firmansyah', 'VIII-B', 'L', 'Suyono', '081260014001'],
    ['0112345702', 'Bunga Citra Lestari', 'VIII-B', 'P', 'Taufik Hidayat', '081260014002'],
    ['0112345703', 'Daniel Manurung', 'VIII-B', 'L', 'Poltak Manurung', '081260014003'],
    ['0112345704', 'Keisha Aurelia Nasution', 'VIII-B', 'P', 'Rahmat Nasution', '081260014004'],
    ['0112345705', 'Naufal Hakim', 'VIII-B', 'L', 'Rusdi Hakim', '081260014005'],
    ['0112345706', 'Putri Sakinah', 'VIII-B', 'P', 'Herman', '081260014006'],
    // IX-A
    ['0102345801', 'Bagas Dwi Saputra', 'IX-A', 'L', 'Slamet Riyanto', '081260015001'],
    ['0102345802', 'Citra Kirana Sembiring', 'IX-A', 'P', 'Surya Sembiring', '081260015002'],
    ['0102345803', 'Farel Prayoga Dalimunthe', 'IX-A', 'L', 'Hasan Dalimunthe', '081260015003'],
    ['0102345804', 'Hannah Grace Nainggolan', 'IX-A', 'P', 'Eben Nainggolan', '081260015004'],
    ['0102345805', 'Ilham Kurniawan', 'IX-A', 'L', 'Bambang Supriyadi', '081260015005'],
    ['0102345806', 'Syahira Wulandari', 'IX-A', 'P', 'Kamaruddin', '081260015006'],
    // IX-B
    ['0102345901', 'Arif Rahman Hakim', 'IX-B', 'L', 'M. Nasir', '081260016001'],
    ['0102345902', 'Dina Mariana Batubara', 'IX-B', 'P', 'Hamzah Batubara', '081260016002'],
    ['0102345903', 'Eko Prasetyo', 'IX-B', 'L', 'Joko Widodo', '081260016003'],
    ['0102345904', 'Nadia Safira', 'IX-B', 'P', 'Zainal Abidin', '081260016004'],
    ['0102345905', 'Rendi Gunawan', 'IX-B', 'L', 'Rizal Gunawan', '081260016005'],
    ['0102345906', 'Tiara Andini Pasaribu', 'IX-B', 'P', 'Mahmud Pasaribu', '081260016006'],
  ];

  return rows.map(([nisn, name, className, gender, parentName, parentPhone], idx) => ({
    id: `std-${nisn}`,
    nisn,
    nipd: String(24001 + idx),
    name,
    className,
    gender,
    parentName,
    parentPhone,
    address: 'Percut Sei Tuan, Deli Serdang',
    status: 'Aktif',
  }));
}

export function buildSeedAttendance(students: Student[]): AttendanceRecord[] {
  const today = getTodayISO();
  const statusMap: Record<
    string,
    { status: AttendanceRecord['status']; time: string; method: AttendanceRecord['method']; note?: string }
  > = {
    '0123456104': { status: 'Terlambat', time: '07:24', method: 'QR/Barcode', note: 'Ban sepeda bocor di perjalanan' },
    '0123456203': { status: 'Sakit', time: '07:05', method: 'Manual', note: 'Surat izin orang tua (demam)' },
    '0123456206': { status: 'Izin', time: '07:08', method: 'Manual', note: 'Acara keluarga di Lubuk Pakam' },
    '0112345603': { status: 'Terlambat', time: '07:21', method: 'QR/Barcode', note: 'Macet di simpang Tembung' },
    '0112345605': { status: 'Alpha', time: '08:00', method: 'Manual', note: 'Belum ada keterangan' },
    '0112345702': { status: 'Sakit', time: '07:10', method: 'Manual', note: 'Flu dan istirahat di rumah' },
    '0112345705': { status: 'Terlambat', time: '07:32', method: 'NISN', note: 'Kesiangan bangun pagi' },
    '0102345805': { status: 'Izin', time: '07:12', method: 'Manual', note: 'Mengikuti seleksi lomba kecamatan' },
    '0102345903': { status: 'Alpha', time: '08:00', method: 'Manual', note: 'Perlu konfirmasi wali murid' },
    '0102345905': { status: 'Terlambat', time: '07:19', method: 'QR/Barcode', note: 'Terlambat naik angkutan umum' },
  };

  // Leave 2 students unrecorded today so teachers can test live check-in immediately
  const unrecorded = new Set(['0123456106', '0112345706']);

  const todayRows: AttendanceRecord[] = students
    .filter((s) => !unrecorded.has(s.nisn))
    .map((s, idx) => {
      const override = statusMap[s.nisn];
      const baseMinute = 42 + (idx % 28);
      const defaultTime =
        baseMinute < 60
          ? `06:${String(baseMinute).padStart(2, '0')}`
          : `07:${String(baseMinute - 60).padStart(2, '0')}`;

      return {
        id: `att-${today}-${s.nisn}`,
        studentId: s.id,
        nisn: s.nisn,
        studentName: s.name,
        className: s.className,
        date: today,
        time: override?.time ?? defaultTime,
        jamDatang:
          override?.status === 'Izin' ||
          override?.status === 'Sakit' ||
          override?.status === 'Alpha'
            ? undefined
            : override?.time ?? defaultTime,
        status: override?.status ?? 'Hadir',
        method: override?.method ?? (idx % 3 === 0 ? 'NISN' : 'QR/Barcode'),
        note: override?.note ?? '',
        recordedBy: override?.method === 'Manual' ? 'Siti Rahmah, S.Pd.' : 'Gerbang Utama (Piket)',
        updatedAt: new Date(Date.now() - (students.length - idx) * 90000).toISOString(),
      };
    });

  // Seed 6 prior days of attendance so the 7-day trend chart displays realistic history immediately
  const historyRows = buildHistoricalAttendance(students, 6);
  return [...todayRows, ...historyRows];
}

export function buildHistoricalAttendance(
  students: Student[],
  daysBack: number
): AttendanceRecord[] {
  const rows: AttendanceRecord[] = [];
  for (let d = 1; d <= daysBack; d++) {
    const isoDate = getOffsetDateISO(d);
    const seedFactor = d * 7;
    students.forEach((s, idx) => {
      const score = (idx * 13 + seedFactor) % 36;
      let status: AttendanceRecord['status'] = 'Hadir';
      let time = `06:${String(45 + (idx % 14)).padStart(2, '0')}`;
      if (score === 0 || (d % 2 === 0 && score === 1)) {
        status = 'Alpha';
        time = '08:00';
      } else if (score === 2 || score === 3) {
        status = 'Sakit';
        time = '07:05';
      } else if (score === 4) {
        status = 'Izin';
        time = '07:08';
      } else if (score >= 5 && score <= 7 + (d % 2)) {
        status = 'Terlambat';
        time = `07:${String(17 + (score % 15)).padStart(2, '0')}`;
      }

      rows.push({
        id: `att-${isoDate}-${s.nisn}`,
        studentId: s.id,
        nisn: s.nisn,
        studentName: s.name,
        className: s.className,
        date: isoDate,
        time,
        jamDatang:
          status === 'Izin' || status === 'Sakit' || status === 'Alpha' ? undefined : time,
        jamPulang:
          status === 'Izin' || status === 'Sakit' || status === 'Alpha'
            ? undefined
            : `13:${String(15 + (idx % 12)).padStart(2, '0')}`,
        status,
        method: status === 'Izin' || status === 'Sakit' || status === 'Alpha' ? 'Manual' : 'QR/Barcode',
        note: '',
        recordedBy: status === 'Hadir' || status === 'Terlambat' ? 'Gerbang Utama (Piket)' : 'Siti Rahmah, S.Pd.',
        updatedAt: new Date(Date.now() - d * 86400000 + idx * 60000).toISOString(),
      });
    });
  }
  return rows;
}

export function buildSeedCharacterRecords(
  students: Student[],
  attendance: AttendanceRecord[]
): CharacterRecord[] {
  const today = getTodayISO();
  const find = (nisn: string) => students.find((s) => s.nisn === nisn);

  const initial: CharacterRecord[] = [];
  const s1 = find('0112345601');
  if (s1) {
    initial.push({
      id: 'chr-1',
      studentId: s1.id,
      nisn: s1.nisn,
      studentName: s1.name,
      className: s1.className,
      date: today,
      type: 'Prestasi',
      category: 'Akademik & Olimpiade',
      description: 'Juara 1 Lomba Cerdas Cermat Tingkat Kecamatan Percut Sei Tuan',
      points: 15,
      recordedBy: 'Siti Rahmah, S.Pd.',
      createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    });
  }

  const s2 = find('0123456101');
  if (s2) {
    initial.push({
      id: 'chr-2',
      studentId: s2.id,
      nisn: s2.nisn,
      studentName: s2.name,
      className: s2.className,
      date: today,
      type: 'Prestasi',
      category: 'Kedisiplinan & Keteladanan',
      description: 'Membantu piket perpustakaan dan menjaga kebersihan koridor kelas',
      points: 5,
      recordedBy: 'Hendra Wijaya, S.Kom.',
      createdAt: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
    });
  }

  const s3 = find('0102345802');
  if (s3) {
    initial.push({
      id: 'chr-3',
      studentId: s3.id,
      nisn: s3.nisn,
      studentName: s3.name,
      className: s3.className,
      date: today,
      type: 'Prestasi',
      category: 'Organisasi & Kepemimpinan',
      description: 'Petugas upacara bendera dengan performa sangat baik',
      points: 10,
      recordedBy: 'Siti Rahmah, S.Pd.',
      createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    });
  }

  // Link today's late/alpha records automatically
  attendance.forEach((a) => {
    if (a.status === 'Terlambat') {
      initial.push({
        id: `chr-auto-${a.id}`,
        studentId: a.studentId,
        nisn: a.nisn,
        studentName: a.studentName,
        className: a.className,
        date: a.date,
        type: 'Pelanggaran',
        category: 'Keterlambatan',
        description: `Terlambat hadir pukul ${a.time}${a.note ? ` (${a.note})` : ''}`,
        points: -2,
        linkedAttendanceId: a.id,
        recordedBy: 'Sistem HadirKu',
        createdAt: a.updatedAt,
      });
    } else if (a.status === 'Alpha') {
      initial.push({
        id: `chr-auto-${a.id}`,
        studentId: a.studentId,
        nisn: a.nisn,
        studentName: a.studentName,
        className: a.className,
        date: a.date,
        type: 'Pelanggaran',
        category: 'Ketidakhadiran Tanpa Keterangan',
        description: `Tidak hadir tanpa keterangan (Alpha)${a.note ? ` — ${a.note}` : ''}`,
        points: -5,
        linkedAttendanceId: a.id,
        recordedBy: 'Sistem HadirKu',
        createdAt: a.updatedAt,
      });
    }
  });

  return initial.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function buildSeedAuditLogs(): AuditLogEntry[] {
  const now = Date.now();
  return [
    {
      id: 'log-1',
      timestamp: new Date(now - 1000 * 60 * 8).toISOString(),
      category: 'ABSENSI',
      actorName: 'Hendra Wijaya, S.Kom.',
      actorRole: 'admin',
      action: 'Pembaruan Status Absensi',
      details: 'Mengubah status Rendi Gunawan (IX-B) menjadi Terlambat pukul 07:19.',
    },
    {
      id: 'log-2',
      timestamp: new Date(now - 1000 * 60 * 35).toISOString(),
      category: 'ABSENSI',
      actorName: 'Siti Rahmah, S.Pd.',
      actorRole: 'guru',
      action: 'Input Absensi Manual',
      details: 'Mencatat status Izin untuk Salwa Khairunnisa (VII-B) — acara keluarga.',
    },
    {
      id: 'log-3',
      timestamp: new Date(now - 1000 * 60 * 95).toISOString(),
      category: 'KARAKTER',
      actorName: 'Siti Rahmah, S.Pd.',
      actorRole: 'guru',
      action: 'Catatan Prestasi Siswa',
      details: 'Menambahkan +15 poin untuk Muhammad Rizky Pratama (VIII-A) — Juara 1 Cerdas Cermat.',
    },
    {
      id: 'log-4',
      timestamp: new Date(now - 1000 * 60 * 160).toISOString(),
      category: 'IMPOR',
      actorName: 'Hendra Wijaya, S.Kom.',
      actorRole: 'admin',
      action: 'Sinkronisasi Data Dapodik',
      details: 'Berhasil mengimpor 36 data siswa aktif ke 6 rombongan belajar (VII-A s.d. IX-B).',
    },
    {
      id: 'log-5',
      timestamp: new Date(now - 1000 * 60 * 210).toISOString(),
      category: 'PENGATURAN',
      actorName: 'Hendra Wijaya, S.Kom.',
      actorRole: 'admin',
      action: 'Konfigurasi Jam Masuk',
      details: 'Menetapkan jam masuk sekolah 07:15 WIB dengan batas toleransi 0 menit.',
    },
  ];
}

export function buildSeedHolidays(): HolidayEntry[] {
  const year = new Date().getFullYear();
  return [
    {
      id: 'hol-1',
      date: `${year + 1}-01-01`,
      name: 'Tahun Baru Masehi',
      type: 'Hari Libur Nasional',
    },
    {
      id: 'hol-2',
      date: `${year}-12-31`,
      name: 'Libur Semester Ganjil & Persiapan Tahun Baru',
      type: 'Libur Semester',
    },
    {
      id: 'hol-3',
      date: `${year}-12-25`,
      name: 'Hari Raya Natal',
      type: 'Hari Libur Nasional',
    },
    {
      id: 'hol-4',
      date: `${year + 1}-01-02`,
      name: 'Rapat Dewan Guru & Penyusunan Perangkat Ajar (Non-KBM)',
      type: 'Kegiatan Sekolah/Non-KBM',
    },
  ];
}

export function createSeedDatabase(): AppDatabase {
  const students = buildSeedStudents();
  const attendance = buildSeedAttendance(students);
  const characterRecords = buildSeedCharacterRecords(students, attendance);
  const auditLogs = buildSeedAuditLogs();
  const managedUsers = buildSeedUsers();
  const holidays = buildSeedHolidays();

  return {
    students,
    attendance,
    characterRecords,
    auditLogs,
    settings: { ...DEFAULT_SETTINGS },
    managedUsers,
    studentPasswords: {},
    holidays,
  };
}
