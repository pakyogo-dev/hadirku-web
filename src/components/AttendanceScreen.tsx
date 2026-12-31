import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CalendarOff,
  CheckCheck,
  Download,
  Keyboard,
  LogIn,
  LogOut,
  MessageCircle,
  Printer,
  QrCode,
  Search,
  X,
} from 'lucide-react';
import {
  AttendanceFilter,
  AttendanceMode,
  AttendanceRecord,
  AttendanceStatus,
  AuthUser,
  HolidayEntry,
  SchoolSettings,
  Student,
} from '../types';
import {
  exportAttendanceToExcel,
  formatIndonesianDate,
  getHolidayForDate,
  isTimeLate,
} from '../lib/storage';
import { getCurrentTimeHHMM } from '../data/seedData';
import { StatusLabel } from './StatusLabel';
import { LogoImage } from './BrandLogos';

interface AttendanceScreenProps {
  user: AuthUser;
  students: Student[];
  attendance: AttendanceRecord[];
  holidays: HolidayEntry[];
  settings: SchoolSettings;
  todayISO: string;
  initialStatusFilter?: AttendanceFilter;
  onRecordAttendance: (payload: {
    student: Student;
    date: string;
    time: string;
    status: AttendanceStatus;
    method: AttendanceRecord['method'];
    note?: string;
    mode?: AttendanceMode;
    jamDatang?: string;
    jamPulang?: string;
  }) => void;
  onBulkMarkPresent: (studentsToMark: Student[], date: string, time: string) => void;
  onOpenWhatsApp?: () => void;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

const STATUS_BUTTONS: Array<{
  value: AttendanceStatus;
  short: string;
  activeClass: string;
}> = [
  { value: 'Hadir', short: 'H', activeClass: 'bg-emerald-700 text-white border-emerald-700' },
  { value: 'Terlambat', short: 'T', activeClass: 'bg-amber-600 text-white border-amber-600' },
  { value: 'Izin', short: 'I', activeClass: 'bg-yellow-600 text-white border-yellow-600' },
  { value: 'Sakit', short: 'S', activeClass: 'bg-amber-500 text-white border-amber-500' },
  { value: 'Alpha', short: 'A', activeClass: 'bg-red-700 text-white border-red-700' },
];

export const AttendanceScreen: React.FC<AttendanceScreenProps> = ({
  user,
  students,
  attendance,
  holidays,
  settings,
  todayISO,
  initialStatusFilter = 'ALL',
  onRecordAttendance,
  onBulkMarkPresent,
  onOpenWhatsApp,
  onNotify,
}) => {
  const canEdit = user.role !== 'siswa';
  const [mode, setMode] = useState<'scan' | 'manual'>(canEdit ? 'scan' : 'manual');
  const [scanMode, setScanMode] = useState<AttendanceMode>('datang');
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<AttendanceFilter>(
    initialStatusFilter
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Scan / Quick Search state
  const [nisnInput, setNisnInput] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [pickedStudent, setPickedStudent] = useState<Student | null>(null);
  const [simTime, setSimTime] = useState(getCurrentTimeHHMM());
  const [useCustomTime, setUseCustomTime] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [lastScanned, setLastScanned] = useState<{
    student: Student;
    status: AttendanceStatus;
    time: string;
    scanMode: AttendanceMode;
    method: AttendanceRecord['method'];
  } | null>(null);
  const [editingNoteFor, setEditingNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanCodeRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  const activeStudents = useMemo(
    () =>
      students.filter((s) => {
        if (s.status !== 'Aktif') return false;
        if (user.role === 'siswa') {
          return s.nisn === user.nipOrNisn;
        }
        return true;
      }),
    [students, user]
  );

  const classes = useMemo(
    () => Array.from(new Set(students.filter((s) => s.status === 'Aktif').map((s) => s.className))).sort(),
    [students]
  );

  const dayRecords = useMemo(
    () => attendance.filter((a) => a.date === selectedDate),
    [attendance, selectedDate]
  );

  const recordMap = useMemo(
    () => new Map(dayRecords.map((r) => [r.studentId, r])),
    [dayRecords]
  );

  const filteredStudents = useMemo(() => {
    return activeStudents.filter((s) => {
      if (selectedClass !== 'ALL' && s.className !== selectedClass) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!s.name.toLowerCase().includes(q) && !s.nisn.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (statusFilter !== 'ALL') {
        const rec = recordMap.get(s.id);
        if (statusFilter === 'IZIN_SAKIT') {
          return rec?.status === 'Izin' || rec?.status === 'Sakit';
        }
        if (statusFilter === 'BELUM_ABSEN') {
          return !rec;
        }
        return rec?.status === statusFilter;
      }
      return true;
    });
  }, [activeStudents, selectedClass, searchQuery, statusFilter, recordMap]);

  const unrecordedStudents = useMemo(
    () => activeStudents.filter((s) => !recordMap.has(s.id)).slice(0, 6),
    [activeStudents, recordMap]
  );

  const quickSearchMatches = useMemo(() => {
    const q = nisnInput.replace(/^HADIRKU:/i, '').trim().toLowerCase();
    if (!q) return [];
    return activeStudents
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
      )
      .slice(0, 7);
  }, [nisnInput, activeStudents]);

  const activeHoliday = useMemo(
    () => getHolidayForDate(selectedDate, holidays),
    [selectedDate, holidays]
  );

  const recordQuickStatus = (student: Student, status: AttendanceStatus) => {
    const checkTime = useCustomTime ? simTime : getCurrentTimeHHMM();
    const method: AttendanceRecord['method'] =
      status === 'Izin' || status === 'Sakit' ? 'Manual' : 'NISN';

    onRecordAttendance({
      student,
      date: selectedDate,
      time: checkTime,
      status,
      method,
      mode: 'datang',
      jamDatang: status === 'Izin' || status === 'Sakit' || status === 'Alpha' ? undefined : checkTime,
      note:
        status === 'Terlambat'
          ? `Dicatat terlambat (batas ${settings.schoolStartTime} WIB)`
          : status === 'Izin' || status === 'Sakit'
          ? `Input cepat (${status})`
          : '',
    });

    setLastScanned({
      student,
      status,
      time: checkTime,
      scanMode: 'datang',
      method,
    });
    setPickedStudent(null);
    setNisnInput('');
    setDropdownOpen(false);
    onNotify(
      `${student.name} (${student.className}) tercatat Datang (${status}) pukul ${checkTime}.`,
      status === 'Hadir' ? 'success' : 'warning'
    );
  };

  const recordQuickPulang = (student: Student, method: AttendanceRecord['method'] = 'NISN') => {
    const checkOutTime = useCustomTime ? simTime : getCurrentTimeHHMM();
    const existing = recordMap.get(student.id);
    const preservedStatus: AttendanceStatus = existing?.status ?? 'Hadir';
    const preservedJamDatang =
      existing?.jamDatang ??
      (existing && !['Izin', 'Sakit', 'Alpha'].includes(existing.status)
        ? existing.time
        : undefined);

    onRecordAttendance({
      student,
      date: selectedDate,
      time: existing?.time ?? checkOutTime,
      status: preservedStatus,
      method,
      mode: 'pulang',
      jamDatang: preservedJamDatang,
      jamPulang: checkOutTime,
      note: existing?.note ?? '',
    });

    setLastScanned({
      student,
      status: preservedStatus,
      time: checkOutTime,
      scanMode: 'pulang',
      method,
    });
    setPickedStudent(null);
    setNisnInput('');
    setDropdownOpen(false);
    onNotify(
      `Absen Pulang ${student.name} (${student.className}) tercatat pukul ${checkOutTime} WIB.`,
      'success'
    );
  };

  const processScanValue = (rawCode: string, method: 'QR/Barcode' | 'NISN') => {
    const cleaned = rawCode.replace(/^HADIRKU:/i, '').trim();
    if (!cleaned) return;

    const student = students.find(
      (s) => s.nisn === cleaned || s.nipd === cleaned || s.id === cleaned
    );
    if (!student) {
      onNotify(`Data siswa dengan kode/NISN "${cleaned}" tidak ditemukan.`, 'error');
      return;
    }

    if (scanMode === 'pulang') {
      recordQuickPulang(student, method);
      return;
    }

    const checkInTime = useCustomTime ? simTime : getCurrentTimeHHMM();
    const late = isTimeLate(
      checkInTime,
      settings.schoolStartTime,
      settings.lateToleranceMinutes
    );
    const computedStatus: AttendanceStatus = late ? 'Terlambat' : 'Hadir';

    onRecordAttendance({
      student,
      date: selectedDate,
      time: checkInTime,
      status: computedStatus,
      method,
      mode: 'datang',
      jamDatang: checkInTime,
      note: late ? `Otomatis terlambat (batas ${settings.schoolStartTime} WIB)` : '',
    });

    setLastScanned({
      student,
      status: computedStatus,
      time: checkInTime,
      scanMode: 'datang',
      method,
    });
    setNisnInput('');
    onNotify(
      `${student.name} (${student.className}) tercatat Datang (${computedStatus}) pukul ${checkInTime}.`,
      late ? 'warning' : 'success'
    );
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const html5Qr = new Html5Qrcode('qr-reader-region');
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          const now = Date.now();
          if (
            decodedText === lastScanCodeRef.current.code &&
            now - lastScanCodeRef.current.at < 3000
          ) {
            return;
          }
          lastScanCodeRef.current = { code: decodedText, at: now };
          processScanValue(decodedText, 'QR/Barcode');
        },
        () => {
          // frame decode miss ignored
        }
      );
      setCameraActive(true);
    } catch {
      setCameraError(
        'Kamera tidak dapat diakses di perangkat atau browser ini. Silakan gunakan input NISN manual di sebelah kanan.'
      );
      setCameraActive(false);
      scannerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  useEffect(() => {
    if (mode !== 'scan' && cameraActive) {
      void stopCamera();
    }
  }, [mode, cameraActive]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = nisnInput.replace(/^HADIRKU:/i, '').trim().toLowerCase();
    if (!q) return;
    const exactNisn = activeStudents.find((s) => s.nisn === q || s.nipd === q);
    if (exactNisn) {
      processScanValue(exactNisn.nisn, 'NISN');
      setPickedStudent(null);
      setDropdownOpen(false);
      return;
    }
    if (quickSearchMatches.length === 1) {
      setPickedStudent(quickSearchMatches[0]);
      setNisnInput(quickSearchMatches[0].name);
      setDropdownOpen(false);
      return;
    }
    if (quickSearchMatches.length > 1) {
      setDropdownOpen(true);
      onNotify('Silakan pilih nama siswa dari daftar hasil pencarian di bawah.', 'warning');
      return;
    }
    processScanValue(nisnInput, 'NISN');
  };

  const handleExport = () => {
    exportAttendanceToExcel(dayRecords, filteredStudents, selectedDate, settings.schoolName);
    onNotify('Rekap absensi berhasil diunduh dalam format Excel (.xlsx).', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleBulkPresent = () => {
    const targetList = filteredStudents.filter((s) => !recordMap.has(s.id));
    if (targetList.length === 0) {
      onNotify('Semua siswa pada filter ini sudah tercatat kehadirannya.', 'warning');
      return;
    }
    const time = useCustomTime ? simTime : getCurrentTimeHHMM();
    onBulkMarkPresent(targetList, selectedDate, time);
    onNotify(`${targetList.length} siswa berhasil ditandai Hadir.`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Print-Only Official School Header */}
      <div className="print-only mb-6 border-b-2 border-slate-900 pb-4">
        <div className="flex items-center justify-between gap-4">
          <LogoImage
            src={settings.regencyLogoUrl}
            alt="Logo Deli Serdang"
            className="w-16 h-16"
            fallbackType="regency"
          />
          <div className="text-center flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide">
              Pemerintah Kabupaten Deli Serdang · Dinas Pendidikan
            </p>
            <h1 className="text-lg font-bold">{settings.schoolName}</h1>
            <p className="text-xs text-slate-600">
              {settings.address} · NPSN {settings.npsn}
            </p>
            <p className="text-xs font-semibold mt-1">
              Rekapitulasi Kehadiran Siswa — {formatIndonesianDate(selectedDate)}
            </p>
          </div>
          <LogoImage
            src={settings.schoolLogoUrl}
            alt="Logo SMPN 2 PST"
            className="w-16 h-16"
            fallbackType="school"
          />
        </div>
      </div>

      {/* Top Toolbar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {user.role === 'siswa' ? 'Riwayat Kehadiran Saya' : 'Absensi & Pemindai QR'}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {formatIndonesianDate(selectedDate)} · Jam masuk standar{' '}
            <span className="font-mono tabular-nums">{settings.schoolStartTime} WIB</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('scan')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'scan'
                    ? 'bg-white text-school-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Scan QR / NISN
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'manual'
                    ? 'bg-white text-school-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Absensi Manual
              </button>
            </div>
          )}

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Pilih tanggal absensi"
            className="h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 font-mono tabular-nums"
          />

          {canEdit && onOpenWhatsApp && (
            <button
              type="button"
              onClick={onOpenWhatsApp}
              className="h-9 px-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Kirim Info WA</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="h-9 px-3 bg-school-900 hover:bg-school-800 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Rekap</span>
          </button>
        </div>
      </div>

      {/* Holiday Info Banner if selected date is a holiday/Sunday */}
      {activeHoliday && (
        <div className="no-print bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-3">
          <CalendarOff className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-900">
            <p className="font-semibold">
              Tanggal ini berstatus {activeHoliday.type}: {activeHoliday.name}
            </p>
            <p className="text-xs text-amber-800/90 mt-0.5">
              Tidak ada perhitungan siswa Belum Absen maupun Alpha otomatis pada tanggal libur ini.
            </p>
          </div>
        </div>
      )}

      {/* Scanner Section */}
      {canEdit && mode === 'scan' && (
        <div className="no-print space-y-4">
          {/* Absen Datang / Absen Pulang Mode Switcher */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-700">Mode Pencatatan Saat Ini</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {scanMode === 'datang'
                  ? 'Scan QR atau input Nama/NISN akan menyimpan Jam Datang siswa.'
                  : 'Scan QR atau input Nama/NISN akan menyimpan Jam Pulang siswa tanpa mengubah status hadir.'}
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setScanMode('datang')}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  scanMode === 'datang'
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogIn className="w-4 h-4" />
                <span>Absen Datang</span>
              </button>
              <button
                type="button"
                onClick={() => setScanMode('pulang')}
                className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  scanMode === 'pulang'
                    ? 'bg-school-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogOut className="w-4 h-4" />
                <span>Absen Pulang</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Camera Box */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Pemindai Kamera QR / Barcode</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Arahkan kartu QR siswa ke kamera untuk pencatatan otomatis.
                </p>
              </div>
              {cameraActive ? (
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="h-9 px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Hentikan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="h-9 px-3 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Aktifkan Kamera</span>
                </button>
              )}
            </div>

            <div className="relative flex-1 min-h-[240px] bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center">
              <div id="qr-reader-region" className="w-full" />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-slate-300">
                  <QrCode className="w-12 h-12 mb-3 text-slate-400" />
                  <p className="text-sm font-medium text-white">Kamera belum diaktifkan</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs">
                    Tekan &ldquo;Aktifkan Kamera&rdquo; untuk memindai QR Code siswa, atau gunakan
                    kolom input NISN di sebelah kanan.
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {cameraError}
              </p>
            )}
          </section>

          {/* Name / NISN Autocomplete & Live Scan Feedback */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Keyboard className="w-4 h-4 text-school-800" />
                <h2 className="text-base font-bold text-slate-900">
                  Input Cepat Nama Siswa / NISN
                </h2>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Cari instan berdasarkan <strong>Nama Siswa</strong> jika lupa kartu QR, atau
                ketik/scan langsung NISN.
              </p>

              <div className="relative">
                <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={nisnInput}
                      onFocus={() => setDropdownOpen(true)}
                      onChange={(e) => {
                        setNisnInput(e.target.value);
                        setPickedStudent(null);
                        setDropdownOpen(true);
                      }}
                      placeholder="Ketik Nama Siswa atau NISN..."
                      className="w-full h-11 pl-10 pr-9 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-school-700 focus:ring-2 focus:ring-school-700/15 outline-none"
                    />
                    {nisnInput && (
                      <button
                        type="button"
                        aria-label="Hapus pencarian"
                        onClick={() => {
                          setNisnInput('');
                          setPickedStudent(null);
                          setDropdownOpen(false);
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-4 bg-school-900 hover:bg-school-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <span>Pilih / Scan</span>
                  </button>
                </form>

                {/* Instant Autocomplete Dropdown */}
                {dropdownOpen && nisnInput.trim().length > 0 && !pickedStudent && (
                  <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 bg-white border border-slate-200 rounded-xl shadow-lg max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {quickSearchMatches.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-500">
                        Siswa dengan kata kunci &ldquo;{nisnInput}&rdquo; tidak ditemukan.
                      </div>
                    ) : (
                      quickSearchMatches.map((s) => {
                        const existing = recordMap.get(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setPickedStudent(s);
                              setNisnInput(s.name);
                              setDropdownOpen(false);
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-school-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {s.name}
                              </p>
                              <p className="text-xs text-slate-500 font-mono tabular-nums">
                                NISN {s.nisn} · Kelas {s.className}
                              </p>
                            </div>
                            <StatusLabel status={existing?.status ?? 'Belum Absen'} compact />
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Quick Status Action Buttons for Selected Student */}
              {pickedStudent && (
                <div className="mt-3 p-3.5 bg-school-50 border border-school-900/15 rounded-xl space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-school-800">
                        {scanMode === 'pulang'
                          ? 'Mode Absen Pulang · konfirmasi kepulangan siswa:'
                          : 'Siswa dipilih · pilih status absensi cepat:'}
                      </p>
                      <p className="text-sm font-bold text-slate-900 truncate mt-0.5">
                        {pickedStudent.name}
                      </p>
                      <p className="text-xs text-slate-600 font-mono tabular-nums">
                        NISN {pickedStudent.nisn} · Kelas {pickedStudent.className}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPickedStudent(null)}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                  {scanMode === 'pulang' ? (
                    <button
                      type="button"
                      onClick={() => recordQuickPulang(pickedStudent, 'NISN')}
                      className="w-full h-10 bg-school-900 hover:bg-school-800 text-white text-xs sm:text-sm font-semibold rounded-lg cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Catat Jam Pulang Sekarang</span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => recordQuickStatus(pickedStudent, 'Hadir')}
                        className="h-9 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
                      >
                        Hadir
                      </button>
                      <button
                        type="button"
                        onClick={() => recordQuickStatus(pickedStudent, 'Terlambat')}
                        className="h-9 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
                      >
                        Terlambat
                      </button>
                      <button
                        type="button"
                        onClick={() => recordQuickStatus(pickedStudent, 'Izin')}
                        className="h-9 bg-yellow-600 hover:bg-yellow-700 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
                      >
                        Izin
                      </button>
                      <button
                        type="button"
                        onClick={() => recordQuickStatus(pickedStudent, 'Sakit')}
                        className="h-9 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg cursor-pointer transition-colors"
                      >
                        Sakit
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Optional simulated time control */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-lg">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCustomTime}
                    onChange={(e) => setUseCustomTime(e.target.checked)}
                    className="rounded border-slate-300 text-school-900"
                  />
                  <span>Gunakan jam simulasi (uji deteksi terlambat)</span>
                </label>
                {useCustomTime && (
                  <input
                    type="time"
                    value={simTime}
                    onChange={(e) => setSimTime(e.target.value)}
                    className="h-8 px-2 bg-white border border-slate-300 rounded-md text-xs font-mono tabular-nums"
                  />
                )}
              </div>

              {/* Quick Demo Student Buttons */}
              {unrecordedStudents.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium text-slate-600 mb-2">
                    Siswa belum absen hari ini (klik untuk pilih cepat):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {unrecordedStudents.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setPickedStudent(s);
                          setNisnInput(s.name);
                          setDropdownOpen(false);
                        }}
                        className="px-3 py-1.5 bg-school-50 hover:bg-school-100 border border-school-900/15 rounded-lg text-xs font-medium text-school-900 transition-colors cursor-pointer"
                      >
                        {s.name} ({s.className})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Last Scanned Result */}
            <div className="border-t border-slate-100 pt-4">
              {lastScanned ? (
                <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      Berhasil tercatat ({lastScanned.scanMode === 'pulang' ? 'Absen Pulang' : 'Absen Datang'})
                    </p>
                    <p className="text-sm font-bold text-slate-900 truncate mt-0.5">
                      {lastScanned.student.name}
                    </p>
                    <p className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                      NISN {lastScanned.student.nisn} · Kelas {lastScanned.student.className} ·{' '}
                      {lastScanned.time} WIB
                    </p>
                  </div>
                  <StatusLabel status={lastScanned.status} />
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Hasil pemindaian terakhir akan tampil di sini. Keterlambatan dideteksi otomatis
                  bila melewati pukul{' '}
                  <span className="font-mono tabular-nums">{settings.schoolStartTime} WIB</span>{' '}
                  (+{settings.lateToleranceMinutes} menit toleransi).
                </p>
              )}
            </div>
          </section>
          </div>
        </div>
      )}

      {/* Filter & Attendance Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="no-print p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama atau NISN..."
                className="w-full h-9 pl-9 pr-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 outline-none focus:border-school-700"
              />
            </div>

            {user.role !== 'siswa' && (
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                aria-label="Filter kelas"
                className="h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700"
              >
                <option value="ALL">Semua Kelas</option>
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    Kelas {cls}
                  </option>
                ))}
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AttendanceFilter)}
              aria-label="Filter status kehadiran"
              className="h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700"
            >
              <option value="ALL">Semua Status</option>
              <option value="BELUM_ABSEN">Belum Absen</option>
              <option value="Hadir">Hadir</option>
              <option value="Terlambat">Terlambat</option>
              <option value="IZIN_SAKIT">Izin / Sakit</option>
              <option value="Izin">Izin saja</option>
              <option value="Sakit">Sakit saja</option>
              <option value="Alpha">Alpha</option>
            </select>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={handleBulkPresent}
              className="h-9 px-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Tandai Belum Absen Hadir</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-10">No</th>
                <th className="py-3 px-4">NISN</th>
                <th className="py-3 px-4">Nama Siswa</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Jam Datang</th>
                <th className="py-3 px-4">Jam Pulang</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Keterangan</th>
                {canEdit && <th className="no-print py-3 px-4 text-right">Ubah Status</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 9 : 8}
                    className="py-10 px-4 text-center text-sm text-slate-500"
                  >
                    Tidak ada siswa yang sesuai dengan filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, idx) => {
                  const rec = recordMap.get(student.id);
                  const isEditingNote = editingNoteFor === student.id;
                  const displayDatang =
                    rec?.jamDatang ??
                    (rec && !['Izin', 'Sakit', 'Alpha'].includes(rec.status) ? rec.time : '-');
                  const displayPulang = rec?.jamPulang ?? '-';

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-xs text-slate-500 font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 font-mono tabular-nums whitespace-nowrap">
                        {student.nisn}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {student.name}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {student.className}
                      </td>
                      <td className="py-3 px-4 text-xs text-emerald-800 font-mono tabular-nums whitespace-nowrap">
                        {displayDatang}
                      </td>
                      <td className="py-3 px-4 text-xs text-school-900 font-mono tabular-nums whitespace-nowrap">
                        {displayPulang}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={rec?.status ?? 'Belum Absen'} compact />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px]">
                        {isEditingNote ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Catatan singkat..."
                              className="h-7 px-2 border border-slate-300 rounded text-xs w-36 outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onRecordAttendance({
                                  student,
                                  date: selectedDate,
                                  time: rec?.time ?? (useCustomTime ? simTime : getCurrentTimeHHMM()),
                                  status: rec?.status ?? 'Hadir',
                                  method: rec?.method ?? 'Manual',
                                  note: noteDraft.trim(),
                                });
                                setEditingNoteFor(null);
                                onNotify(`Catatan untuk ${student.name} disimpan.`, 'success');
                              }}
                              className="px-2 h-7 bg-school-900 text-white rounded text-[11px] font-semibold cursor-pointer"
                            >
                              Simpan
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate">{rec?.note || '-'}</span>
                            {canEdit && rec && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteFor(student.id);
                                  setNoteDraft(rec.note ?? '');
                                }}
                                className="no-print text-[11px] text-school-800 hover:underline shrink-0 cursor-pointer"
                              >
                                Edit
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      {canEdit && (
                        <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {STATUS_BUTTONS.map((btn) => {
                              const active = rec?.status === btn.value;
                              return (
                                <button
                                  key={btn.value}
                                  type="button"
                                  title={`Tandai ${btn.value}`}
                                  onClick={() => {
                                    onRecordAttendance({
                                      student,
                                      date: selectedDate,
                                      time:
                                        rec?.time && btn.value === 'Hadir'
                                          ? rec.time
                                          : useCustomTime
                                          ? simTime
                                          : getCurrentTimeHHMM(),
                                      status: btn.value,
                                      method: 'Manual',
                                      note: rec?.note ?? '',
                                    });
                                    onNotify(
                                      `Status ${student.name} diubah ke ${btn.value}.`,
                                      btn.value === 'Alpha' ? 'warning' : 'success'
                                    );
                                  }}
                                  className={`w-7 h-7 text-[11px] font-bold rounded border transition-colors cursor-pointer ${
                                    active
                                      ? btn.activeClass
                                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {btn.short}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Print-Only Signature Block */}
      <div className="print-only mt-10 flex justify-end text-xs">
        <div className="text-center w-64">
          <p>
            Percut Sei Tuan, {formatIndonesianDate(selectedDate).split(', ')[1] ?? selectedDate}
          </p>
          <p className="mt-1">Kepala {settings.schoolName},</p>
          <div className="h-16" />
          <p className="font-bold underline">{settings.principalName}</p>
          <p className="font-mono tabular-nums">NIP. {settings.principalNip}</p>
        </div>
      </div>
    </div>
  );
};
