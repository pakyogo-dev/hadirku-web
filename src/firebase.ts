/**
 * Konfigurasi & Inisialisasi Firebase Firestore untuk HadirKu
 * UPT SPF SMPN 2 Percut Sei Tuan
 */
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const env = import.meta.env;

export const firebaseConfig: FirebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyD43Pm46BVl28R-BOT7fgJBq_qKEahmyEQ',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'hadirku-smpn2pst.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'hadirku-smpn2pst',
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET || 'hadirku-smpn2pst.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '999070381663',
  appId: env.VITE_FIREBASE_APP_ID || '1:999070381663:web:84ac40de8daa3dca990dea',
};

export const isFirebaseConfigured: boolean = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

/**
 * Inisialisasi app Firebase (aman terhadap HMR / re-evaluasi modul).
 */
export const firebaseApp: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/**
 * Instance Firestore real-time untuk seluruh data sekolah.
 */
export const firestore: Firestore = getFirestore(firebaseApp);

/**
 * Nama koleksi standar Firestore yang digunakan aplikasi HadirKu.
 */
export const FIRESTORE_COLLECTIONS = {
  students: 'students',
  attendance: 'attendance_records',
  characterRecords: 'character_records',
  auditLogs: 'audit_logs',
  managedUsers: 'managed_users',
  holidays: 'holidays',
  settings: 'school_settings',
} as const;

export const STORAGE_MODE: 'firestore' | 'localStorage' = isFirebaseConfigured
  ? 'firestore'
  : 'localStorage';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  code?: string;
  operationType: OperationType;
  path: string | null;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errObj = error as { message?: string; code?: string } | null;
  const info: FirestoreErrorInfo = {
    error: errObj?.message || String(error),
    code: errObj?.code,
    operationType,
    path,
  };
  console.error('[Firestore]', info.operationType, info.path ?? '-', info.code ?? '', info.error);
  return info;
}

/**
 * Menghapus nilai `undefined` secara rekursif agar tidak ditolak Firestore
 * ("Unsupported field value: undefined").
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = sanitizeForFirestore(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

/**
 * Status ringkas koneksi database untuk ditampilkan di halaman Pengaturan.
 */
export function getDatabaseConnectionStatus() {
  return {
    mode: STORAGE_MODE,
    configured: isFirebaseConfigured,
    projectId: firebaseConfig.projectId || null,
    label: isFirebaseConfigured
      ? `Terhubung ke Firebase Firestore (${firebaseConfig.projectId})`
      : 'Mode Lokal (localStorage Offline-First)',
    description: isFirebaseConfigured
      ? 'Seluruh data siswa, absensi datang/pulang, poin karakter, akun pengguna, pengaturan, dan kalender libur tersinkronisasi real-time antar perangkat dengan cache lokal sebagai cadangan.'
      : 'Data tersimpan aman di browser perangkat ini sehingga aplikasi langsung berfungsi penuh tanpa konfigurasi tambahan.',
  };
}
