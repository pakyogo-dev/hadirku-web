/**
 * Konfigurasi Firebase untuk HadirKu — UPT SPF SMPN 2 Percut Sei Tuan
 *
 * Aplikasi berjalan secara default menggunakan mode Offline-First (localStorage)
 * agar langsung dapat digunakan dan di-deploy ke Vercel tanpa error meskipun
 * environment variable Firebase belum diisi.
 *
 * CARA MENGHUBUNGKAN KE FIREBASE FIRESTORE:
 * 1. Install SDK Firebase:
 *      npm install firebase
 * 2. Salin variabel berikut ke file `.env.local` (atau Environment Variables di Vercel):
 *      VITE_FIREBASE_API_KEY=...
 *      VITE_FIREBASE_AUTH_DOMAIN=...
 *      VITE_FIREBASE_PROJECT_ID=...
 *      VITE_FIREBASE_STORAGE_BUCKET=...
 *      VITE_FIREBASE_MESSAGING_SENDER_ID=...
 *      VITE_FIREBASE_APP_ID=...
 * 3. Ubah ekspor `db` dan adapter penyimpanan di bawah menggunakan
 *    `initializeApp`, `getAuth`, dan `getFirestore` dari paket `firebase/*`.
 */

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
  apiKey: env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: env.VITE_FIREBASE_APP_ID ?? '',
};

/**
 * Bernilai `true` apabila seluruh kunci minimum Firebase telah diatur di environment.
 */
export const isFirebaseConfigured: boolean = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

/**
 * Nama koleksi standar Firestore apabila mode cloud diaktifkan.
 */
export const FIRESTORE_COLLECTIONS = {
  students: 'students',
  attendance: 'attendance_records',
  characterRecords: 'character_records',
  auditLogs: 'audit_logs',
  settings: 'school_settings',
} as const;

export const STORAGE_MODE: 'firestore' | 'localStorage' = isFirebaseConfigured
  ? 'firestore'
  : 'localStorage';

/**
 * Status ringkas koneksi database untuk ditampilkan di halaman Pengaturan.
 */
export function getDatabaseConnectionStatus() {
  return {
    mode: STORAGE_MODE,
    configured: isFirebaseConfigured,
    projectId: firebaseConfig.projectId || null,
    label: isFirebaseConfigured
      ? 'Siap terhubung ke Firebase Firestore'
      : 'Mode Lokal (localStorage Offline-First)',
    description: isFirebaseConfigured
      ? `Variabel proyek "${firebaseConfig.projectId}" terdeteksi. Aktifkan SDK Firebase di src/firebase.ts untuk sinkronisasi cloud.`
      : 'Data tersimpan aman di browser perangkat ini sehingga aplikasi langsung berfungsi penuh tanpa konfigurasi tambahan.',
  };
}
