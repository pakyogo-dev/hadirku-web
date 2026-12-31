import * as XLSX from 'xlsx';
import { AppDatabase, AttendanceRecord, HolidayEntry, Student } from '../types';
import {
  buildHistoricalAttendance,
  createSeedDatabase,
  DEFAULT_WA_TEMPLATE,
  getTodayISO,
} from '../data/seedData';

const DB_KEY = 'hadirku_smpn2pst_db_v1';
const USER_KEY = 'hadirku_smpn2pst_user_v1';

export function loadDatabase(): AppDatabase {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      window.localStorage.setItem(DB_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    const seed = createSeedDatabase();
    const students = Array.isArray(parsed.students) ? parsed.students : seed.students;
    let attendance = Array.isArray(parsed.attendance) ? parsed.attendance : seed.attendance;

    // Backfill 6 prior days once for existing localStorage users so 7-day trend chart works immediately
    const today = getTodayISO();
    const hasPastDays = attendance.some((a) => a.date < today);
    if (!hasPastDays && students.length > 0) {
      attendance = [...attendance, ...buildHistoricalAttendance(students, 6)];
    }

    const mergedSettings = parsed.settings
      ? {
          ...seed.settings,
          ...parsed.settings,
          npsn:
            !parsed.settings.npsn || parsed.settings.npsn === '10214102'
              ? '10213898'
              : parsed.settings.npsn,
          waMessageTemplate: parsed.settings.waMessageTemplate || DEFAULT_WA_TEMPLATE,
        }
      : seed.settings;

    return {
      students,
      attendance,
      characterRecords: Array.isArray(parsed.characterRecords)
        ? parsed.characterRecords
        : seed.characterRecords,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : seed.auditLogs,
      settings: mergedSettings,
      managedUsers:
        Array.isArray(parsed.managedUsers) && parsed.managedUsers.length > 0
          ? parsed.managedUsers
          : seed.managedUsers,
      studentPasswords:
        parsed.studentPasswords && typeof parsed.studentPasswords === 'object'
          ? parsed.studentPasswords
          : {},
      holidays: Array.isArray(parsed.holidays) ? parsed.holidays : seed.holidays,
    };
  } catch {
    return createSeedDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // Abaikan jika penyimpanan browser penuh / mode privat terbatas
  }
}

export function resetDatabaseToDemo(): AppDatabase {
  const seed = createSeedDatabase();
  saveDatabase(seed);
  return seed;
}

export function loadStoredUser<T>(): T | null {
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveStoredUser<T>(user: T | null): void {
  try {
    if (!user) {
      window.localStorage.removeItem(USER_KEY);
    } else {
      window.localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  } catch {
    // noop
  }
}

export function isTimeLate(
  checkInHHMM: string,
  schoolStartHHMM: string,
  toleranceMinutes: number
): boolean {
  const [ch, cm] = checkInHHMM.split(':').map(Number);
  const [sh, sm] = schoolStartHHMM.split(':').map(Number);
  if ([ch, cm, sh, sm].some((n) => Number.isNaN(n))) return false;
  return ch * 60 + cm > sh * 60 + sm + toleranceMinutes;
}

export function formatIndonesianDate(isoDate: string): string {
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return isoDate;
  }
}

export function formatTimestampID(isoTimestamp: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoTimestamp));
  } catch {
    return isoTimestamp;
  }
}

export function exportAttendanceToExcel(
  records: AttendanceRecord[],
  students: Student[],
  date: string,
  schoolName: string
): void {
  const recordByStudent = new Map(records.map((r) => [r.studentId, r]));
  const rows = students.map((s, idx) => {
    const rec = recordByStudent.get(s.id);
    return {
      No: idx + 1,
      NISN: s.nisn,
      Nama: s.name,
      Kelas: s.className,
      'L/P': s.gender,
      Tanggal: date,
      'Jam Datang': rec?.jamDatang ?? (rec && !['Izin', 'Sakit', 'Alpha'].includes(rec.status) ? rec.time : '-'),
      'Jam Pulang': rec?.jamPulang ?? '-',
      Status: rec?.status ?? 'Belum Absen',
      Metode: rec?.method ?? '-',
      Keterangan: rec?.note ?? '',
      Dicatat_Oleh: rec?.recordedBy ?? '-',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Kehadiran');
  worksheet['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 28 },
    { wch: 8 },
    { wch: 5 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 13 },
    { wch: 12 },
    { wch: 26 },
    { wch: 22 },
  ];
  const safeName = schoolName.replace(/[^a-zA-Z0-9]+/g, '_');
  XLSX.writeFile(workbook, `Rekap_Absensi_${safeName}_${date}.xlsx`);
}

export function downloadDapodikTemplate(): void {
  const sampleRows = [
    {
      NISN: '0123456901',
      NIPD: '24101',
      'Nama Peserta Didik': 'Aulia Rahmadhani',
      'Rombel Saat Ini': 'VII-A',
      JK: 'P',
      'Nama Ayah/Wali': 'Supriadi',
      'HP Orang Tua': '081260099001',
      Alamat: 'Desa Bandar Khalipah, Percut Sei Tuan',
    },
    {
      NISN: '0123456902',
      NIPD: '24102',
      'Nama Peserta Didik': 'Bima Sakti Pradana',
      'Rombel Saat Ini': 'VIII-B',
      JK: 'L',
      'Nama Ayah/Wali': 'Hadi Pranoto',
      'HP Orang Tua': '081260099002',
      Alamat: 'Jl. Besar Tembung, Percut Sei Tuan',
    },
    {
      NISN: '0123456903',
      NIPD: '24103',
      'Nama Peserta Didik': 'Nadia Putri Siregar',
      'Rombel Saat Ini': 'IX-A',
      JK: 'P',
      'Nama Ayah/Wali': 'Irwan Siregar',
      'HP Orang Tua': '081260099003',
      Alamat: 'Desa Laut Dendang, Percut Sei Tuan',
    },
  ];
  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Dapodik');
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 10 },
    { wch: 28 },
    { wch: 16 },
    { wch: 6 },
    { wch: 22 },
    { wch: 16 },
    { wch: 36 },
  ];
  XLSX.writeFile(workbook, 'Template_Impor_Dapodik_SMPN2PST.xlsx');
}

/**
 * Mengubah nomor HP Indonesia (08..., +62..., 62...) menjadi format wa.me (62...).
 */
export function normalizeIndonesianPhone(rawPhone?: string): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits || digits.length < 9) return null;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function renderWhatsAppMessage(
  template: string,
  vars: {
    nama: string;
    kelas: string;
    status: string;
    jam: string;
    jamPulang?: string;
    tanggal: string;
  }
): string {
  return template
    .replaceAll('{nama}', vars.nama)
    .replaceAll('{kelas}', vars.kelas)
    .replaceAll('{status}', vars.status)
    .replaceAll('{jam}', vars.jam)
    .replaceAll('{jam_pulang}', vars.jamPulang || '-')
    .replaceAll('{tanggal}', vars.tanggal);
}

/**
 * Mengecek apakah suatu tanggal (YYYY-MM-DD) merupakan hari libur terdaftar atau hari Minggu.
 */
export function getHolidayForDate(
  isoDate: string,
  holidays: HolidayEntry[]
): { name: string; type: string; isSunday: boolean } | null {
  const explicit = holidays.find((h) => h.date === isoDate);
  if (explicit) {
    return { name: explicit.name, type: explicit.type, isSunday: false };
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d)) {
    const dt = new Date(y, m - 1, d);
    if (dt.getDay() === 0) {
      return {
        name: 'Hari Minggu (Libur Akhir Pekan)',
        type: 'Akhir Pekan',
        isSunday: true,
      };
    }
  }
  return null;
}

export function buildWhatsAppUrl(rawPhone: string | undefined, message: string): string | null {
  const normalized = normalizeIndonesianPhone(rawPhone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function downloadDatabaseBackup(db: AppDatabase): void {
  const payload = {
    app: 'HadirKu — UPT SPF SMPN 2 Percut Sei Tuan',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    data: db,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = getTodayISO();
  a.href = url;
  a.download = `Backup_HadirKu_SMPN2PST_${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseBackupFile(rawText: string): AppDatabase | null {
  try {
    const parsed = JSON.parse(rawText) as { data?: Partial<AppDatabase> } & Partial<AppDatabase>;
    const candidate = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (
      !Array.isArray(candidate.students) ||
      !Array.isArray(candidate.attendance) ||
      !Array.isArray(candidate.characterRecords) ||
      !Array.isArray(candidate.auditLogs) ||
      !candidate.settings ||
      typeof candidate.settings !== 'object'
    ) {
      return null;
    }
    const seed = createSeedDatabase();
    return {
      students: candidate.students as AppDatabase['students'],
      attendance: candidate.attendance as AppDatabase['attendance'],
      characterRecords: candidate.characterRecords as AppDatabase['characterRecords'],
      auditLogs: candidate.auditLogs as AppDatabase['auditLogs'],
      settings: {
        ...seed.settings,
        ...candidate.settings,
        npsn:
          !candidate.settings.npsn || candidate.settings.npsn === '10214102'
            ? '10213898'
            : candidate.settings.npsn,
        waMessageTemplate:
          candidate.settings.waMessageTemplate || DEFAULT_WA_TEMPLATE,
      },
      managedUsers:
        Array.isArray(candidate.managedUsers) && candidate.managedUsers.length > 0
          ? (candidate.managedUsers as AppDatabase['managedUsers'])
          : seed.managedUsers,
      studentPasswords:
        candidate.studentPasswords && typeof candidate.studentPasswords === 'object'
          ? (candidate.studentPasswords as Record<string, string>)
          : {},
      holidays: Array.isArray(candidate.holidays)
        ? (candidate.holidays as HolidayEntry[])
        : seed.holidays,
    };
  } catch {
    return null;
  }
}
