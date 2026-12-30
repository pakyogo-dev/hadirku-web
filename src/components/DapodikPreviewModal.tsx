import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { Student } from '../types';
import { downloadDapodikTemplate } from '../lib/storage';

interface DapodikPreviewModalProps {
  existingStudents: Student[];
  onClose: () => void;
  onImport: (rows: Student[], fileName: string, updateDuplicates: boolean) => void;
}

interface ParsedRow {
  rowNum: number;
  nisn: string;
  nipd: string;
  name: string;
  className: string;
  gender: 'L' | 'P';
  parentName: string;
  parentPhone: string;
  address: string;
  issue: 'valid' | 'duplicate' | 'invalid';
  issueText: string;
}

function normalizeHeader(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function getValueByAliases(obj: Record<string, unknown>, aliases: string[]): string {
  const entries = Object.entries(obj);
  for (const alias of aliases) {
    const found = entries.find(([k]) => normalizeHeader(k).includes(alias));
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return '';
}

const SAMPLE_DAPODIK_ROWS: Array<Record<string, string>> = [
  {
    NISN: '0123456911',
    NIPD: '24111',
    'Nama Peserta Didik': 'Luthfi Ramadhan Lubis',
    'Rombel Saat Ini': 'VII-A',
    JK: 'L',
    'Nama Ayah/Wali': 'Hasanuddin Lubis',
    'HP Orang Tua': '081360011221',
    Alamat: 'Bandar Setia, Percut Sei Tuan',
  },
  {
    NISN: '0123456912',
    NIPD: '24112',
    'Nama Peserta Didik': 'Shifa Nur Azzahra',
    'Rombel Saat Ini': 'VII-B',
    JK: 'P',
    'Nama Ayah/Wali': 'M. Ridho',
    'HP Orang Tua': '081360011222',
    Alamat: 'Sampali, Percut Sei Tuan',
  },
  {
    NISN: '0112345601',
    NIPD: '24013',
    'Nama Peserta Didik': 'Muhammad Rizky Pratama',
    'Rombel Saat Ini': 'VIII-A',
    JK: 'L',
    'Nama Ayah/Wali': 'H. Ismail Pratama',
    'HP Orang Tua': '081260013001',
    Alamat: 'Jl. Besar Tembung, Percut Sei Tuan',
  },
  {
    NISN: '0123456914',
    NIPD: '24114',
    'Nama Peserta Didik': 'Yohana Kristina Sinaga',
    'Rombel Saat Ini': 'IX-B',
    JK: 'P',
    'Nama Ayah/Wali': 'B. Sinaga',
    'HP Orang Tua': '081360011224',
    Alamat: 'Sei Rotan, Percut Sei Tuan',
  },
];

export const DapodikPreviewModal: React.FC<DapodikPreviewModalProps> = ({
  existingStudents,
  onClose,
  onImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [updateDuplicates, setUpdateDuplicates] = useState(true);
  const [parseError, setParseError] = useState('');

  const existingNisnSet = useMemo(
    () => new Set(existingStudents.map((s) => s.nisn.trim())),
    [existingStudents]
  );

  const mapRawObjects = (rawObjects: Array<Record<string, unknown>>, sourceName: string) => {
    const seen = new Set<string>();
    const mapped: ParsedRow[] = rawObjects.map((row, idx) => {
      const nisn = getValueByAliases(row, ['nisn']).replace(/\s+/g, '');
      const nipd = getValueByAliases(row, ['nipd', 'nis']);
      const name = getValueByAliases(row, ['nama peserta didik', 'nama lengkap', 'nama siswa', 'nama']);
      const className = (getValueByAliases(row, ['rombel saat ini', 'rombel', 'kelas']) || 'VII-A').toUpperCase();
      const rawGender = getValueByAliases(row, ['jk', 'jenis kelamin', 'kelamin']).toUpperCase();
      const gender: 'L' | 'P' = rawGender.startsWith('P') || rawGender === 'W' ? 'P' : 'L';
      const parentName = getValueByAliases(row, ['nama ayah', 'nama wali', 'orang tua', 'wali']);
      const parentPhone = getValueByAliases(row, ['hp orang tua', 'no hp', 'telepon', 'whatsapp']);
      const address = getValueByAliases(row, ['alamat', 'desa', 'domisili']);

      let issue: ParsedRow['issue'] = 'valid';
      let issueText = 'Siap diimpor';

      if (!nisn || !name) {
        issue = 'invalid';
        issueText = !nisn ? 'NISN kosong' : 'Nama kosong';
      } else if (existingNisnSet.has(nisn) || seen.has(nisn)) {
        issue = 'duplicate';
        issueText = 'NISN sudah ada';
      }
      if (nisn) seen.add(nisn);

      return {
        rowNum: idx + 1,
        nisn,
        nipd,
        name,
        className,
        gender,
        parentName,
        parentPhone,
        address,
        issue,
        issueText,
      };
    });

    setParsedRows(mapped);
    setFileName(sourceName);
    setParseError('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result;
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) {
          setParseError('File tidak memiliki sheet data yang valid.');
          return;
        }
        const sheet = workbook.Sheets[firstSheet];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: '',
        });
        if (json.length === 0) {
          setParseError('Sheet pertama kosong. Pastikan baris header berada di baris 1.');
          return;
        }
        mapRawObjects(json, file.name);
      } catch {
        setParseError(
          'Gagal membaca berkas. Pastikan format file adalah Excel (.xlsx/.xls) atau CSV (.csv).'
        );
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const summary = useMemo(() => {
    const valid = parsedRows.filter((r) => r.issue === 'valid').length;
    const duplicate = parsedRows.filter((r) => r.issue === 'duplicate').length;
    const invalid = parsedRows.filter((r) => r.issue === 'invalid').length;
    const toProcess = updateDuplicates ? valid + duplicate : valid;
    return { valid, duplicate, invalid, toProcess };
  }, [parsedRows, updateDuplicates]);

  const handleConfirmImport = () => {
    const importable = parsedRows
      .filter((r) => r.issue === 'valid' || (updateDuplicates && r.issue === 'duplicate'))
      .map<Student>((r) => ({
        id: `std-${r.nisn}`,
        nisn: r.nisn,
        nipd: r.nipd || undefined,
        name: r.name,
        className: r.className,
        gender: r.gender,
        parentName: r.parentName || undefined,
        parentPhone: r.parentPhone || undefined,
        address: r.address || 'Percut Sei Tuan, Deli Serdang',
        status: 'Aktif',
      }));

    if (importable.length === 0) return;
    onImport(importable, fileName || 'Data_Dapodik', updateDuplicates);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Impor dan Preview Data Dapodik"
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-5"
    >
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-school-100 text-school-900 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Impor &amp; Preview Data Dapodik
              </h2>
              <p className="text-xs text-slate-500">
                Unggah file Excel (.xlsx/.xls) atau CSV (.csv) lalu periksa tabel pratinjau sebelum
                disimpan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* Upload Zone */}
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 bg-slate-50/70 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {fileName ? `Berkas dipilih: ${fileName}` : 'Pilih berkas export Dapodik'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Kolom otomatis dikenali: NISN, Nama Peserta Didik, Rombel Saat Ini/Kelas, JK,
                NIPD, Nama Wali, HP Orang Tua.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => downloadDapodikTemplate()}
                className="h-9 px-3 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template</span>
              </button>
              <button
                type="button"
                onClick={() => mapRawObjects(SAMPLE_DAPODIK_ROWS, 'Contoh_Export_Dapodik.xlsx')}
                className="h-9 px-3 bg-school-50 hover:bg-school-100 border border-school-900/20 rounded-lg text-xs font-semibold text-school-900 cursor-pointer"
              >
                Coba Data Contoh
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3.5 bg-school-900 hover:bg-school-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih File</span>
              </button>
            </div>
          </div>

          {parseError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
                  <span>
                    Total baris: <strong className="font-mono tabular-nums">{parsedRows.length}</strong>
                  </span>
                  <span className="text-emerald-700">
                    Baru: <strong className="font-mono tabular-nums">{summary.valid}</strong>
                  </span>
                  <span className="text-amber-700">
                    Duplikat NISN:{' '}
                    <strong className="font-mono tabular-nums">{summary.duplicate}</strong>
                  </span>
                  <span className="text-red-700">
                    Tidak valid:{' '}
                    <strong className="font-mono tabular-nums">{summary.invalid}</strong>
                  </span>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateDuplicates}
                    onChange={(e) => setUpdateDuplicates(e.target.checked)}
                    className="rounded border-slate-300 text-school-900"
                  />
                  <span>Perbarui data siswa jika NISN sudah terdaftar</span>
                </label>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-[300px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                    <tr className="text-slate-600 font-semibold">
                      <th className="py-2.5 px-3 w-10">#</th>
                      <th className="py-2.5 px-3">NISN</th>
                      <th className="py-2.5 px-3">Nama Peserta Didik</th>
                      <th className="py-2.5 px-3">Kelas</th>
                      <th className="py-2.5 px-3">JK</th>
                      <th className="py-2.5 px-3">Wali Murid</th>
                      <th className="py-2.5 px-3">Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.map((row) => (
                      <tr key={row.rowNum} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400">
                          {row.rowNum}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {row.nisn || '-'}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          {row.name || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                          {row.className}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{row.gender}</td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {row.parentName || '-'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {row.issue === 'valid' && (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {row.issueText}
                            </span>
                          )}
                          {row.issue === 'duplicate' && (
                            <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                              <AlertCircle className="w-3.5 h-3.5" />
                              {row.issueText}
                            </span>
                          )}
                          {row.issue === 'invalid' && (
                            <span className="inline-flex items-center gap-1 font-medium text-red-700">
                              <AlertCircle className="w-3.5 h-3.5" />
                              {row.issueText}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-sm font-semibold text-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={summary.toProcess === 0}
            onClick={handleConfirmImport}
            className="h-10 px-5 bg-school-900 hover:bg-school-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold cursor-pointer transition-colors"
          >
            Impor {summary.toProcess > 0 ? `${summary.toProcess} Data Siswa` : 'Data'}
          </button>
        </div>
      </div>
    </div>
  );
};
