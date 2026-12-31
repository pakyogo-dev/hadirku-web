import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  QrCode,
  Settings,
  UserCog,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  AppDatabase,
  AttendanceFilter,
  AttendanceMode,
  AttendanceRecord,
  AttendanceStatus,
  AuditCategory,
  AuthUser,
  CharacterRecord,
  HolidayEntry,
  NavTab,
  SchoolSettings,
  Student,
  UserAccount,
} from './types';
import { DEFAULT_STUDENT_PASSWORD, getTodayISO } from './data/seedData';
import {
  loadDatabase,
  loadStoredUser,
  resetDatabaseToDemo,
  saveDatabase,
  saveStoredUser,
} from './lib/storage';
import { AuthScreen } from './components/AuthScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { AttendanceScreen } from './components/AttendanceScreen';
import { BarcodeGenerator } from './components/BarcodeGenerator';
import { StudentsScreen } from './components/StudentsScreen';
import { CharacterScreen } from './components/CharacterScreen';
import { AuditLogScreen } from './components/AuditLogScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { WhatsAppScreen } from './components/WhatsAppScreen';
import { UsersScreen } from './components/UsersScreen';
import { ProfilePasswordModal } from './components/ProfilePasswordModal';
import { LogoImage } from './components/BrandLogos';
import { SyncStatusBadge } from './components/SyncStatusBadge';
import { createSeedDatabase } from './data/seedData';
import {
  SyncState,
  ensureInitialSeedIfEmpty,
  fsAddAuditLog,
  fsBatchSaveAttendance,
  fsBatchSaveStudents,
  fsDeleteCharacter,
  fsDeleteHoliday,
  fsDeleteStudent,
  fsDeleteUser,
  fsReplaceEntireDatabase,
  fsSaveAttendance,
  fsSaveCharacter,
  fsSaveHoliday,
  fsSaveSettings,
  fsSaveStudent,
  fsSaveUser,
  fsUpdateStudentPassword,
  subscribeFirestoreDatabase,
} from './lib/firestoreSync';
import { OperationType, handleFirestoreError } from './firebase';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  roles: Array<AuthUser['role']>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'kepsek', 'guru', 'siswa'] },
  { id: 'absensi', label: 'Absensi & Scan', icon: ClipboardCheck, roles: ['admin', 'kepsek', 'guru', 'siswa'] },
  { id: 'kartu', label: 'Kartu QR Siswa', icon: QrCode, roles: ['admin', 'kepsek', 'guru', 'siswa'] },
  { id: 'siswa', label: 'Data Siswa', icon: Users, roles: ['admin', 'kepsek', 'guru'] },
  { id: 'notifikasi-wa', label: 'Notifikasi WA', icon: MessageCircle, roles: ['admin', 'kepsek', 'guru'] },
  { id: 'karakter', label: 'Pembinaan Karakter', icon: Award, roles: ['admin', 'kepsek', 'guru', 'siswa'] },
  { id: 'pengguna', label: 'Manajemen Pengguna', icon: UserCog, roles: ['admin', 'kepsek'] },
  { id: 'audit', label: 'Audit Log', icon: History, roles: ['admin', 'kepsek', 'guru'] },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings, roles: ['admin', 'kepsek'] },
];

interface ToastState {
  message: string;
  type: 'success' | 'warning' | 'error';
}

export default function App() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [user, setUser] = useState<AuthUser | null>(() => loadStoredUser<AuthUser>());
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [attendanceFilter, setAttendanceFilter] = useState<AttendanceFilter>('ALL');
  const [cardStudentId, setCardStudentId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [syncState, setSyncState] = useState<SyncState>({
    status: 'connecting',
    lastSyncedAt: null,
    errorMessage: null,
    errorCode: null,
  });

  const todayISO = getTodayISO();

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  useEffect(() => {
    saveStoredUser(user);
  }, [user]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((message: string, type: ToastState['type'] = 'success') => {
    setToast({ message, type });
  }, []);

  const runCloudWrite = useCallback(
    (label: string, fn: () => Promise<void>) => {
      setSyncState((prev) => ({
        ...prev,
        status: prev.status === 'error' ? 'error' : 'syncing',
      }));
      void fn()
        .then(() => {
          setSyncState({
            status: 'online',
            lastSyncedAt: new Date().toISOString(),
            errorMessage: null,
            errorCode: null,
          });
        })
        .catch((err) => {
          const info = handleFirestoreError(err, OperationType.WRITE, label);
          const isOffline =
            info.code === 'unavailable' ||
            info.code === 'failed-precondition' ||
            !navigator.onLine;
          setSyncState({
            status: isOffline ? 'offline' : 'error',
            lastSyncedAt: null,
            errorMessage:
              info.code === 'permission-denied'
                ? 'Akses tulis Firestore ditolak. Periksa Firestore Security Rules.'
                : info.error,
            errorCode: info.code ?? null,
          });
          notify(
            isOffline
              ? 'Sedang offline: perubahan disimpan sementara di perangkat ini.'
              : 'Gagal menyinkronkan perubahan ke Firestore.',
            'warning'
          );
        });
    },
    [notify]
  );

  // Koneksi Real-Time Firebase Firestore & Seeding Awal Sekali Jalan
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    const seed = createSeedDatabase();

    const startSync = async () => {
      setSyncState((prev) => ({ ...prev, status: 'connecting' }));
      const seedRes = await ensureInitialSeedIfEmpty(seed);
      if (!active) return;

      if (seedRes.error) {
        const isOffline =
          seedRes.error.code === 'unavailable' ||
          seedRes.error.code === 'failed-precondition' ||
          !navigator.onLine;
        setSyncState({
          status: isOffline ? 'offline' : 'error',
          lastSyncedAt: null,
          errorMessage: seedRes.error.message,
          errorCode: seedRes.error.code ?? null,
        });
      }

      unsubscribe = subscribeFirestoreDatabase(
        (patch, fromCache) => {
          if (!active) return;
          setDb((prev) => ({
            ...prev,
            students: patch.students ?? prev.students,
            attendance: patch.attendance ?? prev.attendance,
            characterRecords: patch.characterRecords ?? prev.characterRecords,
            auditLogs: patch.auditLogs ?? prev.auditLogs,
            managedUsers:
              patch.managedUsers && patch.managedUsers.length > 0
                ? patch.managedUsers
                : prev.managedUsers,
            holidays: patch.holidays ?? prev.holidays,
            studentPasswords: patch.studentPasswords ?? prev.studentPasswords,
            settings: patch.settings
              ? { ...prev.settings, ...patch.settings }
              : prev.settings,
          }));
          setSyncState({
            status: fromCache && !navigator.onLine ? 'offline' : 'online',
            lastSyncedAt: new Date().toISOString(),
            errorMessage: null,
            errorCode: null,
          });
        },
        (err) => {
          if (!active) return;
          setSyncState({
            status: err.isOffline ? 'offline' : 'error',
            lastSyncedAt: null,
            errorMessage: err.message,
            errorCode: err.code ?? null,
          });
        }
      );
    };

    void startSync();

    const handleOnline = () => {
      setSyncState((prev) =>
        prev.status === 'offline' ? { ...prev, status: 'connecting' } : prev
      );
    };
    const handleOffline = () => {
      setSyncState((prev) => ({
        ...prev,
        status: 'offline',
        errorMessage: 'Koneksi internet terputus — memakai cache lokal sementara.',
      }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const makeAuditEntry = useCallback(
    (
      actor: AuthUser,
      category: AuditCategory,
      action: string,
      details: string
    ) => ({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      category,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      details,
    }),
    []
  );

  const appendAudit = useCallback(
    (
      prev: AppDatabase,
      actor: AuthUser,
      category: AuditCategory,
      action: string,
      details: string
    ) => {
      return [makeAuditEntry(actor, category, action, details), ...prev.auditLogs].slice(0, 200);
    },
    [makeAuditEntry]
  );

  const handleLogin = (loggedUser: AuthUser) => {
    setUser(loggedUser);
    setActiveTab('dashboard');
    const logEntry = makeAuditEntry(
      loggedUser,
      'LOGIN',
      'Masuk ke Aplikasi',
      `${loggedUser.name} masuk sebagai ${
        loggedUser.role === 'admin'
          ? 'Admin / Operator'
          : loggedUser.role === 'kepsek'
          ? 'Kepala Sekolah'
          : loggedUser.role === 'guru'
          ? 'Guru / Wali Kelas'
          : 'Siswa'
      }.`
    );
    setDb((prev) => ({
      ...prev,
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite('audit_logs/login', () => fsAddAuditLog(logEntry));
    notify(`Selamat datang, ${loggedUser.name}.`, 'success');
  };

  const handleLogout = () => {
    setUser(null);
    setMobileMenuOpen(false);
    setActiveTab('dashboard');
  };

  const handleNavigate = (tab: NavTab, statusFilter?: AttendanceFilter) => {
    if (tab === 'absensi') {
      setAttendanceFilter(statusFilter ?? 'ALL');
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleRecordAttendance = (payload: {
    student: Student;
    date: string;
    time: string;
    status: AttendanceStatus;
    method: AttendanceRecord['method'];
    mode?: AttendanceMode;
    jamDatang?: string;
    jamPulang?: string;
    note?: string;
  }) => {
    if (!user) return;
    const recId = `att-${payload.date}-${payload.student.nisn}`;
    const existing = db.attendance.find((a) => a.id === recId);

    if (payload.mode === 'pulang') {
      const nextStatus: AttendanceStatus = existing?.status ?? payload.status ?? 'Hadir';
      const nextJamPulang = payload.jamPulang ?? payload.time;
      const newRecord: AttendanceRecord = {
        id: recId,
        studentId: payload.student.id,
        nisn: payload.student.nisn,
        studentName: payload.student.name,
        className: payload.student.className,
        date: payload.date,
        time: existing?.time ?? payload.time,
        jamDatang:
          existing?.jamDatang ??
          (existing && !['Izin', 'Sakit', 'Alpha'].includes(existing.status)
            ? existing.time
            : undefined),
        jamPulang: nextJamPulang,
        status: nextStatus,
        method: existing?.method ?? payload.method,
        note: payload.note ?? existing?.note ?? '',
        recordedBy: user.name,
        updatedAt: new Date().toISOString(),
      };
      const logEntry = makeAuditEntry(
        user,
        'ABSENSI',
        'Pencatatan Absen Pulang',
        `${payload.student.name} (${payload.student.className}) — Absen Pulang pukul ${nextJamPulang} WIB via ${payload.method}.`
      );
      setDb((prev) => ({
        ...prev,
        attendance: prev.attendance.some((a) => a.id === recId)
          ? prev.attendance.map((a) => (a.id === recId ? newRecord : a))
          : [newRecord, ...prev.attendance],
        auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
      }));
      runCloudWrite(`attendance_records/${recId}`, async () => {
        await fsSaveAttendance(newRecord);
        await fsAddAuditLog(logEntry);
      });
      return;
    }

    const isAbsentStatus =
      payload.status === 'Izin' ||
      payload.status === 'Sakit' ||
      payload.status === 'Alpha';
    const nextJamDatang =
      payload.jamDatang !== undefined
        ? payload.jamDatang
        : isAbsentStatus
        ? undefined
        : existing?.jamDatang ?? payload.time;

    const newRecord: AttendanceRecord = {
      id: recId,
      studentId: payload.student.id,
      nisn: payload.student.nisn,
      studentName: payload.student.name,
      className: payload.student.className,
      date: payload.date,
      time: payload.time,
      jamDatang: nextJamDatang,
      jamPulang: payload.jamPulang ?? existing?.jamPulang,
      status: payload.status,
      method: payload.method,
      note: payload.note ?? existing?.note ?? '',
      recordedBy: user.name,
      updatedAt: new Date().toISOString(),
    };

    const autoId = `chr-auto-${recId}`;
    let autoEntry: CharacterRecord | undefined;
    if (
      db.settings.autoCharacterPointOnLate &&
      (payload.status === 'Terlambat' || payload.status === 'Alpha')
    ) {
      const isLate = payload.status === 'Terlambat';
      autoEntry = {
        id: autoId,
        studentId: payload.student.id,
        nisn: payload.student.nisn,
        studentName: payload.student.name,
        className: payload.student.className,
        date: payload.date,
        type: 'Pelanggaran',
        category: isLate ? 'Keterlambatan' : 'Ketidakhadiran Tanpa Keterangan',
        description: isLate
          ? `Terlambat hadir pukul ${payload.time}${newRecord.note ? ` (${newRecord.note})` : ''}`
          : `Tidak hadir tanpa keterangan (Alpha)${newRecord.note ? ` — ${newRecord.note}` : ''}`,
        points: isLate ? db.settings.latePenaltyPoints : db.settings.alphaPenaltyPoints,
        linkedAttendanceId: recId,
        recordedBy: 'Sistem HadirKu',
        createdAt: new Date().toISOString(),
      };
    }

    const actionLabel = existing ? 'Perubahan Status Absensi' : 'Pencatatan Absensi Baru';
    const detailText = `${payload.student.name} (${payload.student.className}) — ${payload.status} pukul ${payload.time} WIB via ${payload.method}${
      existing && existing.status !== payload.status
        ? ` (sebelumnya ${existing.status})`
        : ''
    }.`;
    const logEntry = makeAuditEntry(user, 'ABSENSI', actionLabel, detailText);

    setDb((prev) => {
      const nextAttendance = prev.attendance.some((a) => a.id === recId)
        ? prev.attendance.map((a) => (a.id === recId ? newRecord : a))
        : [newRecord, ...prev.attendance];
      let nextCharacter = prev.characterRecords.filter((c) => c.linkedAttendanceId !== recId);
      if (autoEntry) {
        nextCharacter = [autoEntry, ...nextCharacter];
      }
      return {
        ...prev,
        attendance: nextAttendance,
        characterRecords: nextCharacter,
        auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
      };
    });

    runCloudWrite(`attendance_records/${recId}`, async () => {
      await fsSaveAttendance(newRecord, { removeId: autoId, entry: autoEntry });
      await fsAddAuditLog(logEntry);
    });
  };

  const handleBulkMarkPresent = (studentsToMark: Student[], date: string, time: string) => {
    if (!user) return;
    const additions: AttendanceRecord[] = studentsToMark.map((s) => {
      const recId = `att-${date}-${s.nisn}`;
      const existing = db.attendance.find((a) => a.id === recId);
      return {
        id: recId,
        studentId: s.id,
        nisn: s.nisn,
        studentName: s.name,
        className: s.className,
        date,
        time,
        jamDatang: time,
        jamPulang: existing?.jamPulang,
        status: 'Hadir',
        method: 'Manual',
        note: 'Absensi massal kelas',
        recordedBy: user.name,
        updatedAt: new Date().toISOString(),
      };
    });
    const additionIds = new Set(additions.map((a) => a.id));
    const logEntry = makeAuditEntry(
      user,
      'ABSENSI',
      'Absensi Massal Hadir',
      `Menandai ${additions.length} siswa berstatus Hadir untuk tanggal ${date}.`
    );

    setDb((prev) => ({
      ...prev,
      attendance: [
        ...additions,
        ...prev.attendance.filter((a) => !additionIds.has(a.id)),
      ],
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));

    runCloudWrite('attendance_records/bulk', async () => {
      await fsBatchSaveAttendance(additions);
      await fsAddAuditLog(logEntry);
    });
  };

  const handleSaveStudent = (student: Student, isNew: boolean) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'SISWA',
      isNew ? 'Tambah Siswa Baru' : 'Perbarui Data Siswa',
      `${student.name} (NISN ${student.nisn}, Kelas ${student.className}).`
    );
    setDb((prev) => ({
      ...prev,
      students: isNew
        ? [...prev.students, student]
        : prev.students.map((s) => (s.id === student.id ? student : s)),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`students/${student.id}`, async () => {
      await fsSaveStudent(student);
      await fsAddAuditLog(logEntry);
    });
    notify(
      isNew
        ? `Siswa ${student.name} berhasil ditambahkan.`
        : `Data ${student.name} berhasil diperbarui.`,
      'success'
    );
  };

  const handleDeleteStudent = (student: Student) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'SISWA',
      'Hapus Data Siswa',
      `Menghapus ${student.name} (NISN ${student.nisn}, Kelas ${student.className}).`
    );
    setDb((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== student.id),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`students/${student.id}`, async () => {
      await fsDeleteStudent(student.id);
      await fsAddAuditLog(logEntry);
    });
    notify(`Data ${student.name} telah dihapus.`, 'warning');
  };

  const handleImportStudents = (
    rows: Student[],
    fileName: string,
    updateDuplicates: boolean
  ) => {
    if (!user) return;
    const byNisn = new Map(db.students.map((s) => [s.nisn, s]));
    const changed: Student[] = [];
    let addedCount = 0;
    let updatedCount = 0;

    rows.forEach((row) => {
      const existing = byNisn.get(row.nisn);
      if (existing) {
        if (updateDuplicates) {
          const merged = { ...existing, ...row, id: existing.id };
          byNisn.set(row.nisn, merged);
          changed.push(merged);
          updatedCount += 1;
        }
      } else {
        byNisn.set(row.nisn, row);
        changed.push(row);
        addedCount += 1;
      }
    });

    const logEntry = makeAuditEntry(
      user,
      'IMPOR',
      'Impor Data Dapodik',
      `Berkas "${fileName}": ${addedCount} siswa baru ditambahkan, ${updatedCount} data diperbarui.`
    );

    setDb((prev) => ({
      ...prev,
      students: Array.from(byNisn.values()),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite('students/import', async () => {
      if (changed.length > 0) {
        await fsBatchSaveStudents(changed);
      }
      await fsAddAuditLog(logEntry);
    });
    notify(`Impor Dapodik selesai (${rows.length} baris diproses).`, 'success');
  };

  const handleAddCharacter = (payload: Omit<CharacterRecord, 'id' | 'createdAt'>) => {
    if (!user) return;
    const entry: CharacterRecord = {
      ...payload,
      id: `chr-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const logEntry = makeAuditEntry(
      user,
      'KARAKTER',
      `Catatan ${entry.type}`,
      `${entry.studentName} (${entry.className}): ${entry.points > 0 ? '+' : ''}${entry.points} poin — ${entry.category}.`
    );
    setDb((prev) => ({
      ...prev,
      characterRecords: [entry, ...prev.characterRecords],
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`character_records/${entry.id}`, async () => {
      await fsSaveCharacter(entry);
      await fsAddAuditLog(logEntry);
    });
    notify(`Catatan ${entry.type} untuk ${entry.studentName} berhasil disimpan.`, 'success');
  };

  const handleDeleteCharacter = (record: CharacterRecord) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'KARAKTER',
      'Hapus Catatan Karakter',
      `Menghapus catatan ${record.type} (${record.points} poin) milik ${record.studentName}.`
    );
    setDb((prev) => ({
      ...prev,
      characterRecords: prev.characterRecords.filter((c) => c.id !== record.id),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`character_records/${record.id}`, async () => {
      await fsDeleteCharacter(record.id);
      await fsAddAuditLog(logEntry);
    });
    notify('Catatan karakter dihapus.', 'warning');
  };

  const handleSaveSettings = (next: SchoolSettings) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'PENGATURAN',
      'Perbarui Pengaturan Sekolah',
      `Jam masuk: ${next.schoolStartTime} WIB (toleransi ${next.lateToleranceMinutes} menit), Kepala Sekolah: ${next.principalName}.`
    );
    setDb((prev) => ({
      ...prev,
      settings: next,
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite('school_settings/main', async () => {
      await fsSaveSettings(next);
      await fsAddAuditLog(logEntry);
    });
    notify('Pengaturan sekolah berhasil disimpan.', 'success');
  };

  const handleSaveWaTemplate = (template: string) => {
    if (!user) return;
    const nextSettings: SchoolSettings = {
      ...db.settings,
      waMessageTemplate: template,
    };
    const logEntry = makeAuditEntry(
      user,
      'WHATSAPP',
      'Perbarui Template WA',
      'Template pesan otomatis notifikasi orang tua diperbarui.'
    );
    setDb((prev) => ({
      ...prev,
      settings: nextSettings,
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite('school_settings/main', async () => {
      await fsSaveSettings(nextSettings);
      await fsAddAuditLog(logEntry);
    });
  };

  const handleLogWhatsAppSend = (
    studentName: string,
    className: string,
    status: string,
    phone: string
  ) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'WHATSAPP',
      'Kirim Notifikasi WA',
      `Membuka WhatsApp untuk wali ${studentName} (${className}, status: ${status}) ke +${phone}.`
    );
    setDb((prev) => ({
      ...prev,
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite('audit_logs/wa', () => fsAddAuditLog(logEntry));
  };

  const handleRestoreDatabase = (restored: AppDatabase, fileName: string) => {
    if (!user) return;
    const nextDb: AppDatabase = {
      ...restored,
      auditLogs: appendAudit(
        restored,
        user,
        'PENGATURAN',
        'Restore Database Backup',
        `Memulihkan ${restored.students.length} data siswa & ${restored.attendance.length} catatan absensi dari "${fileName}".`
      ),
    };
    setDb(nextDb);
    runCloudWrite('firestore/restore', () => fsReplaceEntireDatabase(nextDb));
    notify(`Database berhasil dipulihkan dari "${fileName}".`, 'success');
  };

  const handleSaveUserAccount = (account: UserAccount, isNew: boolean) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'PENGGUNA',
      isNew ? 'Tambah Akun Pengguna' : 'Perbarui Akun Pengguna',
      `${account.name} (username: ${account.username}, peran: ${account.role}).`
    );
    setDb((prev) => ({
      ...prev,
      managedUsers: isNew
        ? [...prev.managedUsers, account]
        : prev.managedUsers.map((u) => (u.id === account.id ? account : u)),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`managed_users/${account.id}`, async () => {
      await fsSaveUser(account);
      await fsAddAuditLog(logEntry);
    });
    notify(
      isNew
        ? `Akun ${account.username} berhasil ditambahkan.`
        : `Akun ${account.username} berhasil diperbarui.`,
      'success'
    );
  };

  const handleDeleteUserAccount = (account: UserAccount) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'PENGGUNA',
      'Hapus Akun Pengguna',
      `Menghapus akun ${account.name} (username: ${account.username}).`
    );
    setDb((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.filter((u) => u.id !== account.id),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`managed_users/${account.id}`, async () => {
      await fsDeleteUser(account.id);
      await fsAddAuditLog(logEntry);
    });
    notify(`Akun ${account.username} telah dihapus.`, 'warning');
  };

  const handleResetUserPassword = (account: UserAccount, newPassword: string) => {
    if (!user) return;
    const updated: UserAccount = { ...account, password: newPassword };
    const logEntry = makeAuditEntry(
      user,
      'PENGGUNA',
      'Reset Password Staf',
      `Mereset password akun ${account.name} (${account.username}).`
    );
    setDb((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.map((u) => (u.id === account.id ? updated : u)),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`managed_users/${account.id}`, async () => {
      await fsSaveUser(updated);
      await fsAddAuditLog(logEntry);
    });
    notify(`Password untuk ${account.name} berhasil direset.`, 'success');
  };

  const handleResetStudentPassword = (student: Student) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'PENGGUNA',
      'Reset Password Siswa',
      `Mereset password ${student.name} (NISN ${student.nisn}) ke default 123456.`
    );
    setDb((prev) => {
      const nextMap = { ...prev.studentPasswords };
      delete nextMap[student.nisn];
      return {
        ...prev,
        studentPasswords: nextMap,
        auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
      };
    });
    runCloudWrite(`student_passwords/${student.nisn}`, async () => {
      await fsUpdateStudentPassword(student.nisn, null);
      await fsAddAuditLog(logEntry);
    });
    notify(`Password ${student.name} direset ke 123456.`, 'success');
  };

  const handleChangeOwnPassword = (newPassword: string) => {
    if (!user) return;
    if (user.role === 'siswa') {
      const logEntry = makeAuditEntry(
        user,
        'PENGGUNA',
        'Ganti Password Pribadi',
        `Siswa ${user.name} (NISN ${user.nipOrNisn}) memperbarui password.`
      );
      setDb((prev) => ({
        ...prev,
        studentPasswords: {
          ...prev.studentPasswords,
          [user.nipOrNisn]: newPassword,
        },
        auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
      }));
      runCloudWrite(`student_passwords/${user.nipOrNisn}`, async () => {
        await fsUpdateStudentPassword(user.nipOrNisn, newPassword);
        await fsAddAuditLog(logEntry);
      });
    } else {
      const targetUser = db.managedUsers.find(
        (u) => u.id === user.id || u.username === user.username
      );
      const updatedUser = targetUser ? { ...targetUser, password: newPassword } : null;
      const logEntry = makeAuditEntry(
        user,
        'PENGGUNA',
        'Ganti Password Pribadi',
        `${user.name} (${user.username}) memperbarui password.`
      );
      setDb((prev) => ({
        ...prev,
        managedUsers: prev.managedUsers.map((u) =>
          u.id === user.id || u.username === user.username
            ? { ...u, password: newPassword }
            : u
        ),
        auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
      }));
      runCloudWrite(`managed_users/${user.id}`, async () => {
        if (updatedUser) {
          await fsSaveUser(updatedUser);
        }
        await fsAddAuditLog(logEntry);
      });
    }
    notify('Password Anda berhasil diperbarui.', 'success');
  };

  const handleAddHoliday = (entry: Omit<HolidayEntry, 'id'>) => {
    if (!user) return;
    const existing = (db.holidays || []).find((h) => h.date === entry.date);
    const isUpdate = Boolean(existing);
    const nextHoliday: HolidayEntry = {
      id: existing ? existing.id : `hol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
    };
    const logEntry = makeAuditEntry(
      user,
      'PENGATURAN',
      isUpdate ? 'Perbarui Hari Libur' : 'Tambah Hari Libur',
      `${entry.date} — ${entry.name} (${entry.type}).`
    );

    setDb((prev) => {
      const nextHolidays = (prev.holidays || []).some((h) => h.date === entry.date)
        ? prev.holidays.map((h) => (h.date === entry.date ? nextHoliday : h))
        : [...(prev.holidays || []), nextHoliday];
      nextHolidays.sort((a, b) => a.date.localeCompare(b.date));
      return {
        ...prev,
        holidays: nextHolidays,
        auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
      };
    });
    runCloudWrite(`holidays/${nextHoliday.id}`, async () => {
      await fsSaveHoliday(nextHoliday);
      await fsAddAuditLog(logEntry);
    });
    notify(
      isUpdate
        ? `Hari libur tanggal ${entry.date} berhasil diperbarui.`
        : `Hari libur "${entry.name}" ditambahkan ke kalender.`,
      'success'
    );
  };

  const handleDeleteHoliday = (entry: HolidayEntry) => {
    if (!user) return;
    const logEntry = makeAuditEntry(
      user,
      'PENGATURAN',
      'Hapus Hari Libur',
      `Menghapus ${entry.date} — ${entry.name} (${entry.type}).`
    );
    setDb((prev) => ({
      ...prev,
      holidays: (prev.holidays || []).filter((h) => h.id !== entry.id),
      auditLogs: [logEntry, ...prev.auditLogs].slice(0, 200),
    }));
    runCloudWrite(`holidays/${entry.id}`, async () => {
      await fsDeleteHoliday(entry.id);
      await fsAddAuditLog(logEntry);
    });
    notify(`Tanggal libur "${entry.name}" dihapus dari kalender.`, 'success');
  };

  const handleResetDemoData = () => {
    const fresh = resetDatabaseToDemo();
    setDb(fresh);
    runCloudWrite('firestore/reset-demo', () => fsReplaceEntireDatabase(fresh));
    notify('Data demo berhasil dikembalikan ke kondisi awal.', 'success');
  };

  if (!user) {
    return (
      <AuthScreen
        settings={db.settings}
        managedUsers={db.managedUsers}
        students={db.students}
        studentPasswords={db.studentPasswords}
        syncState={syncState}
        onLogin={handleLogin}
      />
    );
  }

  const isPrivilegedAdmin = user.role === 'admin' || user.role === 'kepsek';
  const currentStoredPassword =
    user.role === 'siswa'
      ? db.studentPasswords[user.nipOrNisn] ?? DEFAULT_STUDENT_PASSWORD
      : db.managedUsers.find((u) => u.id === user.id || u.username === user.username)?.password ??
        '';

  const allowedNavItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentNavMeta = allowedNavItems.find((i) => i.id === activeTab) ?? allowedNavItems[0];

  const roleLabel =
    user.role === 'admin'
      ? 'Admin / Operator'
      : user.role === 'kepsek'
      ? 'Kepala Sekolah'
      : user.role === 'guru'
      ? `Guru / Wali ${user.className ?? ''}`.trim()
      : `Siswa · ${user.className ?? ''}`.trim();

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-4 border-b border-slate-200 flex items-center gap-3 shrink-0">
          <LogoImage
            src={db.settings.schoolLogoUrl}
            alt="Logo UPT SPF SMPN 2 Percut Sei Tuan"
            className="w-9 h-9"
            fallbackType="school"
          />
          <div className="min-w-0">
            <p className="text-base font-bold text-school-900 leading-tight">HadirKu</p>
            <p className="text-[10px] font-medium text-slate-500 leading-tight mt-0.5 truncate">
              {db.settings.schoolName}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu utama">
          {allowedNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-school-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-full bg-school-100 text-school-900 font-bold text-xs flex items-center justify-center shrink-0">
              {user.avatarInitials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
              <p className="text-[11px] text-slate-500 truncate">{roleLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-9 px-3 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col shadow-xl z-10">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <LogoImage
                  src={db.settings.schoolLogoUrl}
                  alt="Logo UPT SPF SMPN 2 Percut Sei Tuan"
                  className="w-8 h-8"
                  fallbackType="school"
                />
                <div className="min-w-0">
                  <p className="font-bold text-school-900 text-sm leading-tight">HadirKu</p>
                  <p className="text-[10px] font-medium text-slate-500 leading-tight truncate">
                    {db.settings.schoolName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {allowedNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-lg text-sm font-medium ${
                      active ? 'bg-school-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-200">
              <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
              <p className="text-[11px] text-slate-500 mb-3">{roleLabel}</p>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full h-10 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">HadirKu</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {currentNavMeta?.label ?? 'Dashboard'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <SyncStatusBadge syncState={syncState} compact />
            <span className="hidden xl:inline text-xs text-slate-500 whitespace-nowrap">
              {user.name} · {roleLabel}
            </span>
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="h-8 px-2.5 sm:px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-school-800" />
              <span className="hidden sm:inline">Profil &amp; Ganti Password</span>
              <span className="sm:hidden">Password</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden h-8 px-2.5 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* Active Screen Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardScreen
              user={user}
              students={db.students}
              attendance={db.attendance}
              characterRecords={db.characterRecords}
              settings={db.settings}
              holidays={db.holidays || []}
              todayISO={todayISO}
              onNavigate={handleNavigate}
            />
          )}

          {activeTab === 'absensi' && (
            <AttendanceScreen
              user={user}
              students={db.students}
              attendance={db.attendance}
              settings={db.settings}
              holidays={db.holidays || []}
              todayISO={todayISO}
              initialStatusFilter={attendanceFilter}
              onRecordAttendance={handleRecordAttendance}
              onBulkMarkPresent={handleBulkMarkPresent}
              onOpenWhatsApp={() => handleNavigate('notifikasi-wa')}
              onNotify={notify}
            />
          )}

          {activeTab === 'kartu' && (
            <BarcodeGenerator
              user={user}
              students={db.students}
              settings={db.settings}
              initialStudentId={cardStudentId}
              onNotify={notify}
            />
          )}

          {activeTab === 'siswa' && user.role !== 'siswa' && (
            <StudentsScreen
              user={user}
              students={db.students}
              onSaveStudent={handleSaveStudent}
              onDeleteStudent={handleDeleteStudent}
              onImportStudents={handleImportStudents}
              onOpenCard={(studentId) => {
                setCardStudentId(studentId);
                setActiveTab('kartu');
              }}
            />
          )}

          {activeTab === 'notifikasi-wa' && user.role !== 'siswa' && (
            <WhatsAppScreen
              user={user}
              students={db.students}
              attendance={db.attendance}
              settings={db.settings}
              todayISO={todayISO}
              onSaveTemplate={handleSaveWaTemplate}
              onLogSend={handleLogWhatsAppSend}
              onNotify={notify}
            />
          )}

          {activeTab === 'karakter' && (
            <CharacterScreen
              user={user}
              students={db.students}
              characterRecords={db.characterRecords}
              todayISO={todayISO}
              onAddRecord={handleAddCharacter}
              onDeleteRecord={handleDeleteCharacter}
            />
          )}

          {activeTab === 'pengguna' && isPrivilegedAdmin && (
            <UsersScreen
              currentUser={user}
              users={db.managedUsers}
              students={db.students}
              studentPasswords={db.studentPasswords}
              onSaveUser={handleSaveUserAccount}
              onDeleteUser={handleDeleteUserAccount}
              onResetUserPassword={handleResetUserPassword}
              onResetStudentPassword={handleResetStudentPassword}
            />
          )}

          {activeTab === 'audit' && user.role !== 'siswa' && (
            <AuditLogScreen logs={db.auditLogs} onNotify={notify} />
          )}

          {activeTab === 'pengaturan' && isPrivilegedAdmin && (
            <SettingsScreen
              database={db}
              settings={db.settings}
              syncState={syncState}
              onSaveSettings={handleSaveSettings}
              onAddHoliday={handleAddHoliday}
              onDeleteHoliday={handleDeleteHoliday}
              onRestoreDatabase={handleRestoreDatabase}
              onResetDemoData={handleResetDemoData}
              onNotify={notify}
            />
          )}
        </main>

        <footer className="no-print border-t border-slate-200/80 bg-white/60 px-4 sm:px-6 lg:px-8 py-4 mt-auto">
          <p className="text-center text-xs font-medium text-slate-400 tracking-wide">
            &copy; pakyogo-dev 2026
          </p>
        </footer>
      </div>

      {/* Profile & Change Password Modal */}
      {showProfileModal && (
        <ProfilePasswordModal
          user={user}
          roleLabel={roleLabel}
          currentStoredPassword={currentStoredPassword}
          onClose={() => setShowProfileModal(false)}
          onChangePassword={handleChangeOwnPassword}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-lg flex items-center gap-2.5 text-sm font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-800'
              : toast.type === 'warning'
              ? 'bg-amber-800 text-white border-amber-700'
              : 'bg-red-800 text-white border-red-700'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-200" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
