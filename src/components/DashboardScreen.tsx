import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  ArrowUpRight,
  CalendarOff,
  CheckCircle2,
  Clock,
  FileText,
  QrCode,
  UserMinus,
  Users,
  XCircle,
  Award,
  AlertTriangle,
} from 'lucide-react';
import {
  AttendanceFilter,
  AttendanceRecord,
  AuthUser,
  CharacterRecord,
  HolidayEntry,
  NavTab,
  SchoolSettings,
  Student,
} from '../types';
import { getOffsetDateISO } from '../data/seedData';
import { formatIndonesianDate, formatTimestampID, getHolidayForDate } from '../lib/storage';
import { LogoImage } from './BrandLogos';
import { StatusLabel } from './StatusLabel';

interface DashboardScreenProps {
  user: AuthUser;
  students: Student[];
  attendance: AttendanceRecord[];
  characterRecords: CharacterRecord[];
  settings: SchoolSettings;
  holidays: HolidayEntry[];
  todayISO: string;
  onNavigate: (tab: NavTab, statusFilter?: AttendanceFilter) => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  user,
  students,
  attendance,
  characterRecords,
  settings,
  holidays,
  todayISO,
  onNavigate,
}) => {
  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const todayHoliday = useMemo(
    () => getHolidayForDate(todayISO, holidays),
    [todayISO, holidays]
  );

  const todayRecords = useMemo(
    () => attendance.filter((a) => a.date === todayISO),
    [attendance, todayISO]
  );

  const stats = useMemo(() => {
    const total = activeStudents.length;
    const hadir = todayRecords.filter((r) => r.status === 'Hadir').length;
    const terlambat = todayRecords.filter((r) => r.status === 'Terlambat').length;
    const izinSakit = todayRecords.filter(
      (r) => r.status === 'Izin' || r.status === 'Sakit'
    ).length;
    const rawAlpha = todayRecords.filter((r) => r.status === 'Alpha').length;
    const alpha = todayHoliday ? 0 : rawAlpha;
    const belumAbsen = todayHoliday
      ? 0
      : Math.max(0, total - (hadir + terlambat + izinSakit + rawAlpha));
    const hadirPct = total > 0 ? Math.round(((hadir + terlambat) / total) * 100) : 0;

    return { total, hadir, terlambat, izinSakit, alpha, belumAbsen, hadirPct };
  }, [activeStudents, todayRecords, todayHoliday]);

  const classChartData = useMemo(() => {
    const classes = Array.from(new Set(activeStudents.map((s) => s.className))).sort();
    return classes.map((cls) => {
      const totalInClass = activeStudents.filter((s) => s.className === cls).length;
      const recs = todayRecords.filter((r) => r.className === cls);
      const presentCount = recs.filter(
        (r) => r.status === 'Hadir' || r.status === 'Terlambat'
      ).length;
      const pct = totalInClass > 0 ? Math.round((presentCount / totalInClass) * 100) : 0;
      return {
        kelas: cls,
        persen: pct,
        hadir: presentCount,
        total: totalInClass,
      };
    });
  }, [activeStudents, todayRecords]);

  const trendChartData = useMemo(() => {
    const days: Array<{
      tanggal: string;
      label: string;
      persen: number;
      hadir: number;
      terlambat: number;
      alpha: number;
      total: number;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const iso = getOffsetDateISO(i);
      const recs = attendance.filter((a) => a.date === iso);
      const total = activeStudents.length;
      const hadir = recs.filter((r) => r.status === 'Hadir').length;
      const terlambat = recs.filter((r) => r.status === 'Terlambat').length;
      const alpha = recs.filter((r) => r.status === 'Alpha').length;
      const pct = total > 0 ? Math.round(((hadir + terlambat) / total) * 100) : 0;

      const [y, m, d] = iso.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      const label =
        i === 0
          ? 'Hari ini'
          : new Intl.DateTimeFormat('id-ID', {
              weekday: 'short',
              day: 'numeric',
            }).format(dateObj);

      days.push({
        tanggal: iso,
        label,
        persen: pct,
        hadir,
        terlambat,
        alpha,
        total,
      });
    }
    return days;
  }, [attendance, activeStudents]);

  const recentActivities = useMemo(() => {
    return [...todayRecords]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 7);
  }, [todayRecords]);

  // Personal view data for Siswa role
  const personalStudent = useMemo(() => {
    if (user.role !== 'siswa') return null;
    return activeStudents.find((s) => s.nisn === user.nipOrNisn) ?? activeStudents[0] ?? null;
  }, [user, activeStudents]);

  const personalToday = useMemo(() => {
    if (!personalStudent) return null;
    return todayRecords.find((r) => r.studentId === personalStudent.id) ?? null;
  }, [personalStudent, todayRecords]);

  const personalPoints = useMemo(() => {
    if (!personalStudent) return { prestasi: 0, pelanggaran: 0, net: 0 };
    const list = characterRecords.filter((c) => c.studentId === personalStudent.id);
    const prestasi = list
      .filter((c) => c.type === 'Prestasi')
      .reduce((acc, c) => acc + c.points, 0);
    const pelanggaran = list
      .filter((c) => c.type === 'Pelanggaran')
      .reduce((acc, c) => acc + c.points, 0);
    return { prestasi, pelanggaran, net: prestasi + pelanggaran };
  }, [personalStudent, characterRecords]);

  const statCards: Array<{
    title: string;
    value: number;
    subtitle: string;
    icon: React.FC<{ className?: string }>;
    accentText: string;
    iconBg: string;
    targetStatus: AttendanceFilter;
  }> = [
    {
      title: 'Total Siswa Aktif',
      value: stats.total,
      subtitle: `${todayRecords.length} sudah tercatat`,
      icon: Users,
      accentText: 'text-school-900',
      iconBg: 'bg-school-100 text-school-900',
      targetStatus: 'ALL',
    },
    {
      title: 'Hadir Tepat Waktu',
      value: stats.hadir,
      subtitle: `${stats.hadirPct}% tingkat kehadiran`,
      icon: CheckCircle2,
      accentText: 'text-emerald-700',
      iconBg: 'bg-emerald-50 text-emerald-700',
      targetStatus: 'Hadir',
    },
    {
      title: 'Terlambat',
      value: stats.terlambat,
      subtitle: `Batas masuk ${settings.schoolStartTime} WIB`,
      icon: Clock,
      accentText: 'text-amber-700',
      iconBg: 'bg-amber-50 text-amber-700',
      targetStatus: 'Terlambat',
    },
    {
      title: 'Izin / Sakit',
      value: stats.izinSakit,
      subtitle: 'Dengan keterangan',
      icon: FileText,
      accentText: 'text-yellow-700',
      iconBg: 'bg-yellow-50 text-yellow-700',
      targetStatus: 'IZIN_SAKIT',
    },
    {
      title: 'Alpha',
      value: stats.alpha,
      subtitle: todayHoliday ? 'Tidak dihitung saat libur' : 'Tanpa keterangan',
      icon: XCircle,
      accentText: 'text-red-700',
      iconBg: 'bg-red-50 text-red-700',
      targetStatus: 'Alpha',
    },
    {
      title: 'Belum Absen',
      value: stats.belumAbsen,
      subtitle: todayHoliday ? 'Hari libur / Non-KBM' : 'Klik untuk lihat daftar',
      icon: UserMinus,
      accentText: 'text-slate-700',
      iconBg: 'bg-slate-100 text-slate-700',
      targetStatus: 'BELUM_ABSEN',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Institutional Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <LogoImage
              src={settings.regencyLogoUrl}
              alt="Logo Kabupaten Deli Serdang"
              className="w-11 h-11 sm:w-12 sm:h-12"
              fallbackType="regency"
            />
            <div className="w-px h-9 bg-slate-200" />
            <LogoImage
              src={settings.schoolLogoUrl}
              alt="Logo UPT SPF SMPN 2 Percut Sei Tuan"
              className="w-11 h-11 sm:w-12 sm:h-12"
              fallbackType="school"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight tracking-tight">
              HadirKu
            </h1>
            <p className="text-sm sm:text-base font-semibold text-school-900 leading-snug">
              {settings.schoolName}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {formatIndonesianDate(todayISO)} · Tahun Ajaran{' '}
              <span className="font-mono tabular-nums">{settings.academicYear}</span> · NPSN{' '}
              <span className="font-mono tabular-nums">{settings.npsn}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {user.role !== 'siswa' ? (
            <button
              type="button"
              onClick={() => onNavigate('absensi')}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 bg-school-900 hover:bg-school-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Mulai Scan Absensi</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('kartu')}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 bg-school-900 hover:bg-school-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Lihat Kartu QR Saya</span>
            </button>
          )}
        </div>
      </section>

      {/* Holiday Info Banner */}
      {todayHoliday && (
        <section
          role="status"
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0 self-start sm:self-center">
            <CalendarOff className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-amber-950">
              Hari Ini {todayHoliday.type}: {todayHoliday.name}
            </p>
            <p className="text-xs text-amber-900/80 mt-0.5 leading-relaxed">
              Berdasarkan kalender pendidikan ({formatIndonesianDate(todayISO)}), tidak ada
              kewajiban absensi reguler. Siswa otomatis tidak dimasukkan ke hitungan{' '}
              <strong>Belum Absen</strong> maupun <strong>Alpha</strong>.
            </p>
          </div>
        </section>
      )}

      {/* Personal Student Summary Card (when role === siswa) */}
      {user.role === 'siswa' && personalStudent && (
        <section className="bg-school-900 text-white rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
          <div>
            <p className="text-xs text-slate-300 mb-1">Profil Siswa</p>
            <h2 className="text-lg font-bold">{personalStudent.name}</h2>
            <p className="text-xs text-slate-300 mt-1 font-mono tabular-nums">
              NISN {personalStudent.nisn} · Kelas {personalStudent.className}
            </p>
          </div>
          <div className="border-t md:border-t-0 md:border-l border-white/15 pt-4 md:pt-0 md:pl-5">
            <p className="text-xs text-slate-300 mb-1">Status Kehadiran Hari Ini</p>
            <p className="text-lg font-bold">
              {personalToday
                ? personalToday.status
                : todayHoliday
                ? 'Hari Libur'
                : 'Belum Tercatat'}
            </p>
            <p className="text-xs text-slate-300 mt-1">
              {personalToday
                ? `Datang ${personalToday.jamDatang ?? personalToday.time} WIB${
                    personalToday.jamPulang ? ` · Pulang ${personalToday.jamPulang} WIB` : ''
                  } via ${personalToday.method}`
                : todayHoliday
                ? todayHoliday.name
                : 'Silakan lakukan scan kartu QR di gerbang sekolah.'}
            </p>
          </div>
          <div className="border-t md:border-t-0 md:border-l border-white/15 pt-4 md:pt-0 md:pl-5">
            <p className="text-xs text-slate-300 mb-1">Akumulasi Poin Karakter</p>
            <p className="text-lg font-bold font-mono tabular-nums">
              {personalPoints.net > 0 ? `+${personalPoints.net}` : personalPoints.net} Poin
            </p>
            <p className="text-xs text-slate-300 mt-1 flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-emerald-300" />+{personalPoints.prestasi}
              </span>
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                {personalPoints.pelanggaran}
              </span>
            </p>
          </div>
        </section>
      )}

      {/* Interactive KPI Stat Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              onClick={() => onNavigate('absensi', card.targetStatus)}
              className="group text-left bg-white border border-slate-200 hover:border-school-700/40 rounded-xl p-4 sm:p-5 transition-colors cursor-pointer flex flex-col justify-between min-h-[124px]"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">
                  {card.title}
                </p>
                <span className={`p-2 rounded-lg shrink-0 ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-3">
                <p
                  className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${card.accentText}`}
                >
                  {card.value}
                </p>
                <div className="flex items-center justify-between gap-1 mt-1">
                  <p className="text-xs text-slate-500 truncate">{card.subtitle}</p>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-school-800 shrink-0 transition-colors" />
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Two Charts Side by Side */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Class Attendance Percentage Chart */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Persentase Kehadiran per Kelas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menghitung siswa berstatus Hadir &amp; Terlambat hari ini.
              </p>
            </div>
            <p className="text-sm font-semibold text-school-900 font-mono tabular-nums whitespace-nowrap">
              Rata-rata: {stats.hadirPct}%
            </p>
          </div>

          <div className="h-64 w-full min-w-0">
            {classChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                Belum ada data kelas yang tersedia.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={256} minWidth={0}>
                <BarChart
                  data={classChartData}
                  margin={{ top: 10, right: 8, left: -18, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="kelas"
                    tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748b', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof classChartData)[number];
                      return (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm text-xs">
                          <p className="font-semibold text-slate-900">Kelas {d.kelas}</p>
                          <p className="text-slate-600 mt-0.5 font-mono tabular-nums">
                            {d.hadir} / {d.total} siswa hadir ({d.persen}%)
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="persen" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {classChartData.map((entry) => (
                      <Cell
                        key={entry.kelas}
                        fill={
                          entry.persen >= 90
                            ? '#15803d'
                            : entry.persen >= 75
                            ? '#1e4b91'
                            : '#d97706'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-700 inline-block" />
              Sangat Baik (≥ 90%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-school-700 inline-block" />
              Baik (75%–89%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-600 inline-block" />
              Perlu Perhatian (&lt; 75%)
            </span>
          </div>
        </section>

        {/* 7-Day Attendance Trend Bar Chart (Native CSS/SVG for 100% Reliable Rendering) */}
        <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Tren Kehadiran (7 Hari Terakhir)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Jumlah siswa Hadir (H), Terlambat (T), dan Alpha (A) harian.
              </p>
            </div>
            <p className="text-sm font-semibold text-emerald-700 font-mono tabular-nums whitespace-nowrap">
              Hari ini: {stats.hadirPct}%
            </p>
          </div>

          <div className="h-64 w-full flex flex-col justify-between pt-2">
            {/* Horizontal grid lines + bars */}
            <div className="relative flex-1 flex items-end justify-between gap-2 sm:gap-3 px-1 pb-2 border-b border-slate-200">
              {/* Background guide lines */}
              <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-2">
                {[100, 75, 50, 25, 0].map((tick) => (
                  <div key={tick} className="w-full border-t border-dashed border-slate-200/80 first:border-slate-200 last:border-transparent" />
                ))}
              </div>

              {trendChartData.map((d) => {
                const isToday = d.tanggal === todayISO;
                const presentPct = d.total > 0 ? Math.round((d.hadir / d.total) * 100) : 0;
                const latePct = d.total > 0 ? Math.round((d.terlambat / d.total) * 100) : 0;
                const alphaPct = d.total > 0 ? Math.round((d.alpha / d.total) * 100) : 0;
                const totalHeightPct = Math.max(8, Math.min(100, d.persen));

                return (
                  <div
                    key={d.tanggal}
                    className="relative z-10 flex-1 h-full flex flex-col items-center justify-end group"
                    title={`${d.label} (${d.tanggal}) — Hadir: ${d.hadir}, Terlambat: ${d.terlambat}, Alpha: ${d.alpha}`}
                  >
                    {/* Hover Tooltip */}
                    <div className="hidden group-hover:flex flex-col items-start absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full bg-slate-900 text-white rounded-lg px-2.5 py-1.5 text-[11px] whitespace-nowrap shadow-md z-20 pointer-events-none">
                      <span className="font-semibold">{d.label} ({d.persen}%)</span>
                      <span className="font-mono tabular-nums text-emerald-300">Hadir: {d.hadir}</span>
                      <span className="font-mono tabular-nums text-amber-300">Terlambat: {d.terlambat}</span>
                      <span className="font-mono tabular-nums text-red-300">Alpha: {d.alpha}</span>
                    </div>

                    <span
                      className={`text-[11px] font-bold font-mono tabular-nums mb-1 ${
                        isToday ? 'text-school-900' : 'text-slate-600'
                      }`}
                    >
                      {d.persen}%
                    </span>

                    {/* Stacked Bar */}
                    <div
                      className={`w-full max-w-[44px] rounded-t-md overflow-hidden flex flex-col-reverse border transition-transform duration-150 group-hover:-translate-y-0.5 ${
                        isToday ? 'border-school-900' : 'border-transparent'
                      }`}
                      style={{ height: `${totalHeightPct}%` }}
                    >
                      {presentPct > 0 && (
                        <div
                          className="w-full bg-emerald-600"
                          style={{ height: `${(presentPct / Math.max(1, presentPct + latePct + alphaPct)) * 100}%` }}
                        />
                      )}
                      {latePct > 0 && (
                        <div
                          className="w-full bg-amber-500"
                          style={{ height: `${(latePct / Math.max(1, presentPct + latePct + alphaPct)) * 100}%` }}
                        />
                      )}
                      {alphaPct > 0 && (
                        <div
                          className="w-full bg-red-600"
                          style={{ height: `${(alphaPct / Math.max(1, presentPct + latePct + alphaPct)) * 100}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Day Labels + Compact H / T / A Counts */}
            <div className="grid grid-cols-7 gap-1 pt-2 text-center">
              {trendChartData.map((d) => {
                const isToday = d.tanggal === todayISO;
                return (
                  <div key={d.tanggal} className="min-w-0">
                    <p
                      className={`text-[11px] truncate ${
                        isToday ? 'font-bold text-school-900' : 'font-medium text-slate-700'
                      }`}
                    >
                      {d.label}
                    </p>
                    <p className="text-[10px] font-mono tabular-nums text-slate-500 mt-0.5">
                      {d.hadir}/{d.terlambat}/{d.alpha}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                Hadir (H)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
                Terlambat (T)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                Alpha (A)
              </span>
            </div>
            <span className="text-[11px] text-slate-500 font-mono">Format: H/T/A</span>
          </div>
        </section>
      </div>

      {/* Recent Attendance Activity */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Aktivitas Absensi Terbaru</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pembaruan pencatatan siswa hari ini.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('absensi')}
            className="text-xs font-semibold text-school-800 hover:text-school-900 whitespace-nowrap cursor-pointer"
          >
            Lihat semua
          </button>
        </div>

        {recentActivities.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-8">
            <p className="text-sm text-slate-600 font-medium">
              Belum ada catatan absensi hari ini.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Mulai pindai kartu QR siswa atau input absensi manual.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 divide-y md:divide-y-0 divide-slate-100">
            {recentActivities.map((rec) => (
              <div
                key={rec.id}
                className="py-3 border-b border-slate-100 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {rec.studentName}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    Kelas {rec.className} · {rec.method} ·{' '}
                    <span className="font-mono tabular-nums">{rec.time}</span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <StatusLabel status={rec.status} compact />
                  <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                    {formatTimestampID(rec.updatedAt).split(' ').slice(-1)[0]}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
