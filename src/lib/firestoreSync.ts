/**
 * Layanan Sinkronisasi Real-Time Firebase Firestore untuk HadirKu
 * - Inisialisasi data awal (seeding) hanya jika Firestore benar-benar kosong
 * - Listener onSnapshot real-time lintas perangkat (laptop & HP)
 * - Operasi tulis atomik per dokumen & batch chunked untuk impor/restore/reset
 * - Fallback cache localStorage tetap terjaga agar responsif & aman saat offline
 */
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  FIRESTORE_COLLECTIONS,
  OperationType,
  firestore,
  handleFirestoreError,
  sanitizeForFirestore,
} from '../firebase';
import {
  AppDatabase,
  AttendanceRecord,
  AuditLogEntry,
  CharacterRecord,
  HolidayEntry,
  SchoolSettings,
  Student,
  UserAccount,
} from '../types';
import { DEFAULT_WA_TEMPLATE } from '../data/seedData';

export type SyncStatus = 'connecting' | 'online' | 'syncing' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  errorMessage: string | null;
  errorCode: string | null;
}

export interface DatabasePatch {
  students?: Student[];
  attendance?: AttendanceRecord[];
  characterRecords?: CharacterRecord[];
  auditLogs?: AuditLogEntry[];
  managedUsers?: UserAccount[];
  holidays?: HolidayEntry[];
  settings?: Partial<SchoolSettings>;
  studentPasswords?: Record<string, string>;
}

const META_DOC_ID = 'meta';
const MAIN_SETTINGS_DOC_ID = 'main';
const STUDENT_PASSWORDS_DOC_ID = 'student_passwords';
const MAX_BATCH_OPS = 400;

let seedAttemptPromise: Promise<boolean> | null = null;

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function getFriendlyErrorMessage(code?: string, raw?: string): string {
  if (code === 'permission-denied') {
    return 'Akses Firestore ditolak. Pastikan Security Rules di Firebase Console mengizinkan baca/tulis untuk aplikasi ini.';
  }
  if (code === 'unavailable' || code === 'failed-precondition') {
    return 'Tidak dapat menjangkau server Firestore. Menggunakan cache lokal sementara.';
  }
  if (code === 'resource-exhausted') {
    return 'Kuota harian Firestore tercapai. Data tetap tersimpan sementara di perangkat ini.';
  }
  return raw || 'Terjadi kendala koneksi ke Firebase Firestore.';
}

/**
 * Mengisi Firestore dengan data awal HANYA jika koleksi benar-benar kosong
 * (tidak memiliki dokumen meta, pengguna, maupun siswa).
 * Tidak pernah menimpa data yang sudah ada.
 */
export async function ensureInitialSeedIfEmpty(
  seedDb: AppDatabase
): Promise<{ seeded: boolean; error?: { code?: string; message: string } }> {
  if (seedAttemptPromise) {
    const seeded = await seedAttemptPromise;
    return { seeded };
  }

  seedAttemptPromise = (async () => {
    const metaRef = doc(firestore, FIRESTORE_COLLECTIONS.settings, META_DOC_ID);
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) {
      return false;
    }

    const [usersSnap, studentsSnap] = await Promise.all([
      getDocs(query(collection(firestore, FIRESTORE_COLLECTIONS.managedUsers), limit(1))),
      getDocs(query(collection(firestore, FIRESTORE_COLLECTIONS.students), limit(1))),
    ]);

    if (!usersSnap.empty || !studentsSnap.empty) {
      // Data sudah ada (mungkin dibuat manual/sebelumnya); tandai meta tanpa menimpa.
      await setDoc(metaRef, {
        initialized: true,
        initializedAt: new Date().toISOString(),
        version: '1.0',
      });
      return false;
    }

    // Firestore benar-benar kosong -> tulis semua data awal dengan batch chunked.
    const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

    ops.push({
      ref: doc(firestore, FIRESTORE_COLLECTIONS.settings, MAIN_SETTINGS_DOC_ID),
      data: sanitizeForFirestore(seedDb.settings) as unknown as Record<string, unknown>,
    });

    ops.push({
      ref: doc(firestore, FIRESTORE_COLLECTIONS.settings, STUDENT_PASSWORDS_DOC_ID),
      data: sanitizeForFirestore(seedDb.studentPasswords || {}),
    });

    for (const u of seedDb.managedUsers) {
      ops.push({
        ref: doc(firestore, FIRESTORE_COLLECTIONS.managedUsers, u.id),
        data: sanitizeForFirestore(u) as unknown as Record<string, unknown>,
      });
    }

    for (const s of seedDb.students) {
      ops.push({
        ref: doc(firestore, FIRESTORE_COLLECTIONS.students, s.id),
        data: sanitizeForFirestore(s) as unknown as Record<string, unknown>,
      });
    }

    for (const a of seedDb.attendance) {
      ops.push({
        ref: doc(firestore, FIRESTORE_COLLECTIONS.attendance, a.id),
        data: sanitizeForFirestore(a) as unknown as Record<string, unknown>,
      });
    }

    for (const c of seedDb.characterRecords) {
      ops.push({
        ref: doc(firestore, FIRESTORE_COLLECTIONS.characterRecords, c.id),
        data: sanitizeForFirestore(c) as unknown as Record<string, unknown>,
      });
    }

    for (const h of seedDb.holidays) {
      ops.push({
        ref: doc(firestore, FIRESTORE_COLLECTIONS.holidays, h.id),
        data: sanitizeForFirestore(h) as unknown as Record<string, unknown>,
      });
    }

    for (const l of seedDb.auditLogs.slice(0, 25)) {
      ops.push({
        ref: doc(firestore, FIRESTORE_COLLECTIONS.auditLogs, l.id),
        data: sanitizeForFirestore(l) as unknown as Record<string, unknown>,
      });
    }

    for (const chunk of chunkArray(ops, MAX_BATCH_OPS)) {
      const batch = writeBatch(firestore);
      for (const item of chunk) {
        batch.set(item.ref, item.data);
      }
      await batch.commit();
    }

    await setDoc(metaRef, {
      initialized: true,
      initializedAt: new Date().toISOString(),
      version: '1.0',
      seededBy: 'hadirku-web-app',
    });

    return true;
  })();

  try {
    const seeded = await seedAttemptPromise;
    return { seeded };
  } catch (err) {
    // Izinkan percobaan ulang bila sempat gagal sementara (mis. offline sesaat).
    seedAttemptPromise = null;
    const info = handleFirestoreError(err, OperationType.WRITE, 'initial_seed');
    return {
      seeded: false,
      error: {
        code: info.code,
        message: getFriendlyErrorMessage(info.code, info.error),
      },
    };
  }
}

/**
 * Mendaftarkan listener real-time (onSnapshot) untuk seluruh koleksi Firestore.
 * Mengembalikan fungsi unsubscribe untuk dibersihkan saat unmount.
 */
export function subscribeFirestoreDatabase(
  onPatch: (patch: DatabasePatch, fromCache: boolean) => void,
  onError: (info: { code?: string; message: string; isOffline: boolean }) => void
): () => void {
  const unsubscribers: Array<() => void> = [];

  const handleErr = (path: string) => (err: unknown) => {
    const info = handleFirestoreError(err, OperationType.LIST, path);
    const isOffline =
      info.code === 'unavailable' ||
      info.code === 'failed-precondition' ||
      !navigator.onLine;
    onError({
      code: info.code,
      message: getFriendlyErrorMessage(info.code, info.error),
      isOffline,
    });
  };

  unsubscribers.push(
    onSnapshot(
      collection(firestore, FIRESTORE_COLLECTIONS.students),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Student), id: d.id }));
        list.sort((a, b) => a.className.localeCompare(b.className) || a.name.localeCompare(b.name));
        onPatch({ students: list }, snap.metadata.fromCache);
      },
      handleErr(FIRESTORE_COLLECTIONS.students)
    )
  );

  unsubscribers.push(
    onSnapshot(
      collection(firestore, FIRESTORE_COLLECTIONS.attendance),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as AttendanceRecord), id: d.id }));
        list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        onPatch({ attendance: list }, snap.metadata.fromCache);
      },
      handleErr(FIRESTORE_COLLECTIONS.attendance)
    )
  );

  unsubscribers.push(
    onSnapshot(
      collection(firestore, FIRESTORE_COLLECTIONS.characterRecords),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as CharacterRecord), id: d.id }));
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        onPatch({ characterRecords: list }, snap.metadata.fromCache);
      },
      handleErr(FIRESTORE_COLLECTIONS.characterRecords)
    )
  );

  unsubscribers.push(
    onSnapshot(
      collection(firestore, FIRESTORE_COLLECTIONS.managedUsers),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as UserAccount), id: d.id }));
        onPatch({ managedUsers: list }, snap.metadata.fromCache);
      },
      handleErr(FIRESTORE_COLLECTIONS.managedUsers)
    )
  );

  unsubscribers.push(
    onSnapshot(
      collection(firestore, FIRESTORE_COLLECTIONS.holidays),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as HolidayEntry), id: d.id }));
        list.sort((a, b) => a.date.localeCompare(b.date));
        onPatch({ holidays: list }, snap.metadata.fromCache);
      },
      handleErr(FIRESTORE_COLLECTIONS.holidays)
    )
  );

  unsubscribers.push(
    onSnapshot(
      query(
        collection(firestore, FIRESTORE_COLLECTIONS.auditLogs),
        orderBy('timestamp', 'desc'),
        limit(200)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as AuditLogEntry), id: d.id }));
        onPatch({ auditLogs: list }, snap.metadata.fromCache);
      },
      handleErr(FIRESTORE_COLLECTIONS.auditLogs)
    )
  );

  unsubscribers.push(
    onSnapshot(
      collection(firestore, FIRESTORE_COLLECTIONS.settings),
      (snap) => {
        const patch: DatabasePatch = {};
        for (const d of snap.docs) {
          if (d.id === MAIN_SETTINGS_DOC_ID) {
            const raw = d.data() as Partial<SchoolSettings>;
            patch.settings = {
              ...raw,
              npsn: !raw.npsn || raw.npsn === '10214102' ? '10213898' : raw.npsn,
              waMessageTemplate: raw.waMessageTemplate || DEFAULT_WA_TEMPLATE,
            };
          } else if (d.id === STUDENT_PASSWORDS_DOC_ID) {
            patch.studentPasswords = d.data() as Record<string, string>;
          }
        }
        if (patch.settings || patch.studentPasswords) {
          onPatch(patch, snap.metadata.fromCache);
        }
      },
      handleErr(FIRESTORE_COLLECTIONS.settings)
    )
  );

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

// ============================================================================
// Targeted Write Helpers (Atomic per document / chunked batch)
// ============================================================================

export async function fsSaveStudent(student: Student): Promise<void> {
  const path = `${FIRESTORE_COLLECTIONS.students}/${student.id}`;
  await setDoc(doc(firestore, path), sanitizeForFirestore(student));
}

export async function fsDeleteStudent(studentId: string): Promise<void> {
  const path = `${FIRESTORE_COLLECTIONS.students}/${studentId}`;
  await deleteDoc(doc(firestore, path));
}

export async function fsBatchSaveStudents(students: Student[]): Promise<void> {
  for (const chunk of chunkArray(students, MAX_BATCH_OPS)) {
    const batch = writeBatch(firestore);
    for (const s of chunk) {
      batch.set(
        doc(firestore, FIRESTORE_COLLECTIONS.students, s.id),
        sanitizeForFirestore(s)
      );
    }
    await batch.commit();
  }
}

export async function fsSaveAttendance(
  record: AttendanceRecord,
  autoCharacter?: { removeId?: string; entry?: CharacterRecord }
): Promise<void> {
  const batch = writeBatch(firestore);
  batch.set(
    doc(firestore, FIRESTORE_COLLECTIONS.attendance, record.id),
    sanitizeForFirestore(record)
  );
  if (autoCharacter?.removeId && !autoCharacter.entry) {
    batch.delete(doc(firestore, FIRESTORE_COLLECTIONS.characterRecords, autoCharacter.removeId));
  }
  if (autoCharacter?.entry) {
    batch.set(
      doc(firestore, FIRESTORE_COLLECTIONS.characterRecords, autoCharacter.entry.id),
      sanitizeForFirestore(autoCharacter.entry)
    );
  }
  await batch.commit();
}

export async function fsBatchSaveAttendance(records: AttendanceRecord[]): Promise<void> {
  for (const chunk of chunkArray(records, MAX_BATCH_OPS)) {
    const batch = writeBatch(firestore);
    for (const r of chunk) {
      batch.set(
        doc(firestore, FIRESTORE_COLLECTIONS.attendance, r.id),
        sanitizeForFirestore(r)
      );
    }
    await batch.commit();
  }
}

export async function fsSaveCharacter(record: CharacterRecord): Promise<void> {
  await setDoc(
    doc(firestore, FIRESTORE_COLLECTIONS.characterRecords, record.id),
    sanitizeForFirestore(record)
  );
}

export async function fsDeleteCharacter(recordId: string): Promise<void> {
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.characterRecords, recordId));
}

export async function fsSaveUser(account: UserAccount): Promise<void> {
  await setDoc(
    doc(firestore, FIRESTORE_COLLECTIONS.managedUsers, account.id),
    sanitizeForFirestore(account)
  );
}

export async function fsDeleteUser(accountId: string): Promise<void> {
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.managedUsers, accountId));
}

export async function fsSaveSettings(settings: SchoolSettings): Promise<void> {
  await setDoc(
    doc(firestore, FIRESTORE_COLLECTIONS.settings, MAIN_SETTINGS_DOC_ID),
    sanitizeForFirestore(settings)
  );
}

export async function fsUpdateStudentPassword(
  nisn: string,
  newPassword: string | null
): Promise<void> {
  const ref = doc(firestore, FIRESTORE_COLLECTIONS.settings, STUDENT_PASSWORDS_DOC_ID);
  if (newPassword === null) {
    await setDoc(ref, { [nisn]: deleteField() }, { merge: true });
  } else {
    await setDoc(ref, { [nisn]: newPassword }, { merge: true });
  }
}

export async function fsSaveHoliday(holiday: HolidayEntry): Promise<void> {
  await setDoc(
    doc(firestore, FIRESTORE_COLLECTIONS.holidays, holiday.id),
    sanitizeForFirestore(holiday)
  );
}

export async function fsDeleteHoliday(holidayId: string): Promise<void> {
  await deleteDoc(doc(firestore, FIRESTORE_COLLECTIONS.holidays, holidayId));
}

export async function fsAddAuditLog(entry: AuditLogEntry): Promise<void> {
  await setDoc(
    doc(firestore, FIRESTORE_COLLECTIONS.auditLogs, entry.id),
    sanitizeForFirestore(entry)
  );
}

/**
 * Mengganti seluruh isi koleksi Firestore saat Admin melakukan
 * Restore Backup (.json) atau Reset Data Demo.
 */
export async function fsReplaceEntireDatabase(target: AppDatabase): Promise<void> {
  const colEntries: Array<{ col: string; items: Array<{ id: string } & Record<string, unknown>> }> = [
    { col: FIRESTORE_COLLECTIONS.students, items: target.students as unknown as Array<{ id: string } & Record<string, unknown>> },
    { col: FIRESTORE_COLLECTIONS.attendance, items: target.attendance as unknown as Array<{ id: string } & Record<string, unknown>> },
    { col: FIRESTORE_COLLECTIONS.characterRecords, items: target.characterRecords as unknown as Array<{ id: string } & Record<string, unknown>> },
    { col: FIRESTORE_COLLECTIONS.managedUsers, items: target.managedUsers as unknown as Array<{ id: string } & Record<string, unknown>> },
    { col: FIRESTORE_COLLECTIONS.holidays, items: target.holidays as unknown as Array<{ id: string } & Record<string, unknown>> },
    { col: FIRESTORE_COLLECTIONS.auditLogs, items: target.auditLogs.slice(0, 150) as unknown as Array<{ id: string } & Record<string, unknown>> },
  ];

  // Hapus dokumen lama yang sudah tidak ada di dataset baru, lalu tulis ulang semua.
  const allOps: Array<
    | { type: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
    | { type: 'delete'; ref: ReturnType<typeof doc> }
  > = [];

  for (const { col, items } of colEntries) {
    const keepIds = new Set(items.map((item) => item.id));
    const existingSnap = await getDocs(collection(firestore, col));
    for (const d of existingSnap.docs) {
      if (!keepIds.has(d.id)) {
        allOps.push({ type: 'delete', ref: doc(firestore, col, d.id) });
      }
    }
    for (const item of items) {
      allOps.push({
        type: 'set',
        ref: doc(firestore, col, item.id),
        data: sanitizeForFirestore(item),
      });
    }
  }

  allOps.push({
    type: 'set',
    ref: doc(firestore, FIRESTORE_COLLECTIONS.settings, MAIN_SETTINGS_DOC_ID),
    data: sanitizeForFirestore(target.settings) as unknown as Record<string, unknown>,
  });
  allOps.push({
    type: 'set',
    ref: doc(firestore, FIRESTORE_COLLECTIONS.settings, STUDENT_PASSWORDS_DOC_ID),
    data: sanitizeForFirestore(target.studentPasswords || {}),
  });
  allOps.push({
    type: 'set',
    ref: doc(firestore, FIRESTORE_COLLECTIONS.settings, META_DOC_ID),
    data: {
      initialized: true,
      updatedAt: new Date().toISOString(),
      version: '1.0',
    },
  });

  for (const chunk of chunkArray(allOps, MAX_BATCH_OPS)) {
    const batch = writeBatch(firestore);
    for (const op of chunk) {
      if (op.type === 'delete') {
        batch.delete(op.ref);
      } else {
        batch.set(op.ref, op.data);
      }
    }
    await batch.commit();
  }
}
