import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';
import { Download, Printer, Search } from 'lucide-react';
import { AuthUser, SchoolSettings, Student } from '../types';
import { LogoImage } from './BrandLogos';

interface BarcodeGeneratorProps {
  user: AuthUser;
  students: Student[];
  settings: SchoolSettings;
  initialStudentId?: string | null;
  onNotify: (message: string, type?: 'success' | 'warning' | 'error') => void;
}

interface StudentIDCardProps {
  student: Student;
  settings: SchoolSettings;
  compact?: boolean;
}

const StudentIDCard: React.FC<StudentIDCardProps> = ({ student, settings, compact = false }) => {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const barcodeRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(`HADIRKU:${student.nisn}`, {
      width: compact ? 150 : 220,
      margin: 1,
      color: { dark: '#0f2a56', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [student.nisn, compact]);

  useEffect(() => {
    if (barcodeRef.current) {
      try {
        JsBarcode(barcodeRef.current, student.nisn, {
          format: 'CODE128',
          width: compact ? 1.4 : 1.7,
          height: compact ? 30 : 38,
          displayValue: true,
          fontSize: compact ? 10 : 12,
          margin: 2,
          lineColor: '#0f172a',
          background: '#ffffff',
          font: 'JetBrains Mono',
        });
      } catch {
        // ignore invalid barcode chars
      }
    }
  }, [student.nisn, compact]);

  return (
    <div
      className={`print-break-inside-avoid bg-white border border-slate-300 rounded-xl overflow-hidden flex flex-col justify-between ${
        compact ? 'w-full max-w-[340px]' : 'w-full max-w-[400px]'
      }`}
    >
      {/* Card Header */}
      <div className="bg-school-900 text-white px-4 py-3 flex items-center justify-between gap-2 border-b-[3px] border-gold-500">
        <LogoImage
          src={settings.regencyLogoUrl}
          alt="Logo Deli Serdang"
          className="w-9 h-9 bg-white/95 rounded-md p-0.5"
          fallbackType="regency"
        />
        <div className="text-center flex-1 min-w-0">
          <p className="text-[10px] tracking-wide text-slate-200 truncate">
            Kartu Pelajar Digital · HadirKu
          </p>
          <p className="text-xs font-bold leading-tight truncate">{settings.schoolName}</p>
        </div>
        <LogoImage
          src={settings.schoolLogoUrl}
          alt="Logo SMPN 2 Percut Sei Tuan"
          className="w-9 h-9 bg-white/95 rounded-md p-0.5"
          fallbackType="school"
        />
      </div>

      {/* Card Body */}
      <div className={`${compact ? 'p-3.5' : 'p-5'} flex items-center gap-4`}>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] text-slate-500">Nama Siswa</p>
          <p className={`${compact ? 'text-sm' : 'text-base'} font-bold text-slate-900 leading-snug`}>
            {student.name}
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-[10px] text-slate-500">NISN</p>
              <p className="font-mono tabular-nums font-semibold text-school-900">
                {student.nisn}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500">Kelas</p>
              <p className="font-semibold text-slate-800">{student.className}</p>
            </div>
          </div>
          <p className="mt-2 text-[10px] text-slate-500">
            Jenis Kelamin: {student.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · T.A.{' '}
            <span className="font-mono tabular-nums">{settings.academicYear}</span> · NPSN{' '}
            <span className="font-mono tabular-nums">{settings.npsn}</span>
          </p>
        </div>

        <div className="shrink-0 bg-white border border-slate-200 rounded-lg p-1.5">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code ${student.name}`}
              className={compact ? 'w-20 h-20' : 'w-24 h-24'}
            />
          ) : (
            <div className={`${compact ? 'w-20 h-20' : 'w-24 h-24'} bg-slate-100 rounded`} />
          )}
        </div>
      </div>

      {/* Barcode Footer */}
      <div className="bg-slate-50 border-t border-slate-200 px-3 py-2 flex flex-col items-center">
        <svg ref={barcodeRef} className="max-w-full" />
      </div>
    </div>
  );
};

export const BarcodeGenerator: React.FC<BarcodeGeneratorProps> = ({
  user,
  students,
  settings,
  initialStudentId,
  onNotify,
}) => {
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
    () => Array.from(new Set(activeStudents.map((s) => s.className))).sort(),
    [activeStudents]
  );

  const [viewMode, setViewMode] = useState<'single' | 'batch'>('single');
  const [selectedClass, setSelectedClass] = useState<string>(classes[0] ?? 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    initialStudentId || activeStudents[0]?.id || ''
  );

  useEffect(() => {
    if (initialStudentId && activeStudents.some((s) => s.id === initialStudentId)) {
      setSelectedStudentId(initialStudentId);
      setViewMode('single');
    }
  }, [initialStudentId, activeStudents]);

  const selectedStudent = useMemo(
    () => activeStudents.find((s) => s.id === selectedStudentId) ?? activeStudents[0] ?? null,
    [activeStudents, selectedStudentId]
  );

  const filteredList = useMemo(() => {
    return activeStudents.filter((s) => {
      if (selectedClass !== 'ALL' && s.className !== selectedClass) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return s.name.toLowerCase().includes(q) || s.nisn.includes(q);
      }
      return true;
    });
  }, [activeStudents, selectedClass, searchQuery]);

  const handleDownloadCardPNG = async (student: Student) => {
    try {
      const width = 820;
      const height = 500;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // White card background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // Border
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, width - 4, height - 4);

      // Navy Header
      ctx.fillStyle = '#0f2a56';
      ctx.fillRect(0, 0, width, 112);

      // Gold bar
      ctx.fillStyle = '#d4a027';
      ctx.fillRect(0, 112, width, 8);

      // Header text
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KARTU PELAJAR DIGITAL · HADIRKU', width / 2, 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(settings.schoolName.toUpperCase(), width / 2, 84);

      // Student Details
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Nama Lengkap Siswa', 48, 170);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(student.name.slice(0, 28), 48, 210);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('NISN', 48, 265);
      ctx.fillText('Kelas', 290, 265);

      ctx.fillStyle = '#0f2a56';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText(student.nisn, 48, 302);

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(student.className, 290, 302);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `Jenis Kelamin: ${student.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · T.A. ${settings.academicYear}`,
        48,
        345
      );

      // Generate QR code onto temp canvas
      const qrCanvas = document.createElement('canvas');
      await QRCode.toCanvas(qrCanvas, `HADIRKU:${student.nisn}`, {
        width: 210,
        margin: 1,
        color: { dark: '#0f2a56', light: '#ffffff' },
      });
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(560, 148, 212, 212);
      ctx.drawImage(qrCanvas, 561, 149, 210, 210);

      // Footer Barcode strip
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 386, width, 114);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 386);
      ctx.lineTo(width, 386);
      ctx.stroke();

      const barcodeCanvas = document.createElement('canvas');
      JsBarcode(barcodeCanvas, student.nisn, {
        format: 'CODE128',
        width: 2.5,
        height: 54,
        displayValue: true,
        fontSize: 18,
        margin: 4,
        lineColor: '#0f172a',
        background: '#f8fafc',
      });
      const bx = (width - barcodeCanvas.width) / 2;
      ctx.drawImage(barcodeCanvas, bx, 398);

      const link = document.createElement('a');
      const safeName = student.name.replace(/[^a-zA-Z0-9]+/g, '_');
      link.download = `Kartu_HadirKu_${student.nisn}_${safeName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      onNotify(`Kartu QR ${student.name} berhasil diunduh (PNG).`, 'success');
    } catch {
      onNotify('Gagal membuat file gambar kartu. Silakan gunakan tombol Cetak.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Generator Kartu QR &amp; Barcode Siswa
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Buat, unduh PNG, atau cetak kartu absensi resmi berdasarkan NISN siswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.role !== 'siswa' && (
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === 'single'
                    ? 'bg-white text-school-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pratinjau Satuan
              </button>
              <button
                type="button"
                onClick={() => setViewMode('batch')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  viewMode === 'batch'
                    ? 'bg-white text-school-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cetak Massal Kelas
              </button>
            </div>
          )}

          {viewMode === 'single' && selectedStudent && (
            <button
              type="button"
              onClick={() => void handleDownloadCardPNG(selectedStudent)}
              className="h-9 px-3.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh PNG</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{viewMode === 'batch' ? 'Cetak Semua Kartu' : 'Cetak Kartu'}</span>
          </button>
        </div>
      </div>

      {/* Single Mode */}
      {viewMode === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {user.role !== 'siswa' && (
            <section className="no-print lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Pilih Siswa</h2>
              <div className="flex flex-col sm:flex-row gap-2 mb-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama / NISN..."
                    className="w-full h-9 pl-9 pr-3 border border-slate-300 rounded-lg text-xs outline-none focus:border-school-700"
                  />
                </div>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 bg-white"
                >
                  <option value="ALL">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c} value={c}>
                      Kelas {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {filteredList.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">
                    Tidak ada siswa ditemukan.
                  </p>
                ) : (
                  filteredList.map((s) => {
                    const active = selectedStudent?.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedStudentId(s.id)}
                        className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active ? 'bg-school-50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              active ? 'text-school-900' : 'text-slate-900'
                            }`}
                          >
                            {s.name}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {s.nisn} · {s.className}
                          </p>
                        </div>
                        {active && (
                          <span className="text-[11px] font-semibold text-school-800 shrink-0">
                            Aktif
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </section>
          )}

          <section
            className={`${
              user.role !== 'siswa' ? 'lg:col-span-7' : 'lg:col-span-12'
            } bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col items-center justify-center`}
          >
            {selectedStudent ? (
              <>
                <StudentIDCard student={selectedStudent} settings={settings} />
                <p className="no-print text-xs text-slate-500 text-center mt-5 max-w-md">
                  Kode QR berisi teks <span className="font-mono">HADIRKU:{selectedStudent.nisn}</span>{' '}
                  dan Barcode menggunakan format Code128 NISN sehingga dapat dipindai oleh kamera
                  HP maupun alat barcode scanner USB.
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500">Pilih siswa untuk menampilkan kartu QR.</p>
            )}
          </section>
        </div>
      )}

      {/* Batch Mode */}
      {viewMode === 'batch' && user.role !== 'siswa' && (
        <div className="space-y-4">
          <div className="no-print flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Filter Kelas Cetak:</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="h-9 px-3 border border-slate-300 rounded-lg text-xs font-medium bg-white"
            >
              <option value="ALL">Semua Kelas ({activeStudents.length} siswa)</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  Kelas {c} ({activeStudents.filter((s) => s.className === c).length} siswa)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 print:grid-cols-2 print:gap-3">
            {filteredList.map((s) => (
              <StudentIDCard key={s.id} student={s} settings={settings} compact />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
