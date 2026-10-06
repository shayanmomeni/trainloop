// Repository: every read/write to IndexedDB goes through here.
import type { BackupFile, BodyweightLog, CardioLog, Meta, Program, Session, Settings, WeeklyCheckIn } from '@/domain/types';
import { DEFAULT_SETTINGS, SCHEMA_VERSION } from '@/domain/types';
import { openTrainloopDB, V1_KV_KEY } from './db';
import type { V1Data } from './migrations/v1-to-v2';

export interface Snapshot {
  programs: Program[];
  sessions: Session[];
  bodyweight: BodyweightLog[];
  checkins: WeeklyCheckIn[];
  cardio: CardioLog[];
  settings: Settings;
  meta: Meta | null;
  legacy: Record<string, unknown>;
}

const V2_STORES = ['programs', 'sessions', 'bodyweight', 'checkins', 'cardio', 'settings', 'meta', 'legacy'] as const;

export async function loadSnapshot(): Promise<Snapshot> {
  const db = await openTrainloopDB();
  const [programs, sessions, bodyweight, checkins, cardio, settings, meta, legacyRows] = await Promise.all([
    db.getAll('programs'), db.getAll('sessions'), db.getAll('bodyweight'), db.getAll('checkins'), db.getAll('cardio'),
    db.get('settings', 'settings'), db.get('meta', 'meta'), db.getAll('legacy'),
  ]);
  const legacy: Record<string, unknown> = {};
  for (const r of legacyRows) legacy[r.key] = r.data;
  return {
    programs, sessions,
    bodyweight: bodyweight.sort((a, b) => a.date.localeCompare(b.date)),
    checkins, cardio: cardio.sort((a, b) => a.date.localeCompare(b.date)),
    settings: settings ? { ...DEFAULT_SETTINGS, ...settings } : DEFAULT_SETTINGS,
    meta: meta ?? null,
    legacy,
  };
}

export async function putProgram(p: Program): Promise<void> { (await openTrainloopDB()).put('programs', p); }
export async function deleteProgram(id: string): Promise<void> { (await openTrainloopDB()).delete('programs', id); }
export async function putPrograms(ps: Program[]): Promise<void> {
  const db = await openTrainloopDB();
  const tx = db.transaction('programs', 'readwrite');
  await Promise.all([...ps.map(p => tx.store.put(p)), tx.done]);
}
export async function putSession(s: Session): Promise<void> { (await openTrainloopDB()).put('sessions', s); }
export async function deleteSession(id: string): Promise<void> { (await openTrainloopDB()).delete('sessions', id); }
export async function putBodyweight(b: BodyweightLog): Promise<void> { (await openTrainloopDB()).put('bodyweight', b); }
export async function deleteBodyweight(date: string): Promise<void> { (await openTrainloopDB()).delete('bodyweight', date); }
export async function putCheckIn(c: WeeklyCheckIn): Promise<void> { (await openTrainloopDB()).put('checkins', c); }
export async function putCardio(c: CardioLog): Promise<void> { (await openTrainloopDB()).put('cardio', c); }
export async function deleteCardio(date: string): Promise<void> { (await openTrainloopDB()).delete('cardio', date); }
export async function putSettings(s: Settings): Promise<void> { (await openTrainloopDB()).put('settings', s); }
export async function putMeta(m: Meta): Promise<void> { (await openTrainloopDB()).put('meta', m); }

export async function ensureMeta(): Promise<Meta> {
  const db = await openTrainloopDB();
  const existing = await db.get('meta', 'meta');
  if (existing) return existing;
  const m: Meta = { key: 'meta', dataVersion: 2, createdAt: Date.now(), migratedFromV1At: null, lastBackupAt: null };
  await db.put('meta', m);
  return m;
}

// --- v1 access (read-only) ---------------------------------------------------

/** The freshest v1 blob across IndexedDB and the two web-storage mirrors, or null. */
export async function readV1Blob(): Promise<{ data: V1Data; from: string; bytes: number } | null> {
  const candidates: { data: V1Data; from: string; bytes: number }[] = [];
  try {
    const db = await openTrainloopDB();
    const idb = await db.get('kv', V1_KV_KEY);
    if (idb && typeof idb === 'object') candidates.push({ data: idb as V1Data, from: 'IndexedDB', bytes: JSON.stringify(idb).length });
  } catch { /* no idb */ }
  for (const [name, store] of [['localStorage', globalThis.localStorage], ['sessionStorage', globalThis.sessionStorage]] as const) {
    try {
      const raw = store?.getItem(V1_KV_KEY);
      if (raw) candidates.push({ data: JSON.parse(raw) as V1Data, from: name, bytes: raw.length });
    } catch { /* ignore */ }
  }
  if (!candidates.length) return null;
  return candidates.reduce((a, b) => ((b.data.savedAt ?? 0) > (a.data.savedAt ?? 0) ? b : a));
}

/** True when any v1 data exists and no v2 migration has been recorded. */
export async function v1MigrationPending(): Promise<boolean> {
  const meta = await (await openTrainloopDB()).get('meta', 'meta');
  if (meta?.migratedFromV1At) return false;
  const v1 = await readV1Blob();
  return !!v1 && Object.keys(v1.data.sessions ?? {}).length + Object.keys(v1.data.history ?? {}).length > 0;
}

// --- bulk writes -------------------------------------------------------------

export interface Bundle {
  programs: Program[];
  sessions: Session[];
  bodyweight: BodyweightLog[];
  checkins?: WeeklyCheckIn[];
  cardio?: CardioLog[];
  settings: Settings;
  legacy: Record<string, unknown>;
  meta: Meta;
}

/** Replace all v2 stores with the bundle in one transaction. Never touches `kv`. */
export async function replaceAllV2(bundle: Bundle): Promise<void> {
  const db = await openTrainloopDB();
  const tx = db.transaction([...V2_STORES], 'readwrite');
  await Promise.all(V2_STORES.filter(s => s !== 'meta').map(s => tx.objectStore(s).clear()));
  await Promise.all([
    ...bundle.programs.map(p => tx.objectStore('programs').put(p)),
    ...bundle.sessions.map(s => tx.objectStore('sessions').put(s)),
    ...bundle.bodyweight.map(b => tx.objectStore('bodyweight').put(b)),
    ...(bundle.checkins ?? []).map(c => tx.objectStore('checkins').put(c)),
    ...(bundle.cardio ?? []).map(c => tx.objectStore('cardio').put(c)),
    tx.objectStore('settings').put(bundle.settings),
    tx.objectStore('meta').put(bundle.meta),
    ...Object.entries(bundle.legacy).map(([key, data]) => tx.objectStore('legacy').put({ key, data })),
    tx.done,
  ]);
}

export async function clearAllV2(): Promise<void> {
  const db = await openTrainloopDB();
  const tx = db.transaction([...V2_STORES], 'readwrite');
  await Promise.all([...V2_STORES.map(s => tx.objectStore(s).clear()), tx.done]);
}

/** Explicit, separate action (Settings → Danger zone). Removes v1 bytes only. */
export async function deleteV1Data(): Promise<void> {
  const db = await openTrainloopDB();
  await db.delete('kv', V1_KV_KEY);
  try { localStorage.removeItem(V1_KV_KEY); localStorage.removeItem('trainloop-auth'); } catch { /* ignore */ }
  try { sessionStorage.removeItem(V1_KV_KEY); } catch { /* ignore */ }
}

// --- backup file -------------------------------------------------------------

export function makeBackup(snap: Snapshot): BackupFile {
  return {
    formatVersion: 2, app: 'trainloop', exportedAt: new Date().toISOString(),
    programs: snap.programs, sessions: snap.sessions, bodyweight: snap.bodyweight,
    checkins: snap.checkins, cardio: snap.cardio,
    settings: snap.settings, legacy: snap.legacy,
  };
}

export function parseBackup(text: string): BackupFile {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch (e) { throw new Error(`Not valid JSON: ${(e as Error).message}`); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Backup must be a JSON object');
  const b = parsed as Partial<BackupFile> & { sessions?: unknown; version?: unknown };
  if (b.formatVersion !== 2) {
    if (b.version === 1 || b.version === 2 || (b.sessions && !Array.isArray(b.sessions))) {
      throw new Error('This looks like a v1 export. Use the migration screen to import v1 data, not Restore.');
    }
    throw new Error(`Unknown backup formatVersion ${String(b.formatVersion)} (expected 2)`);
  }
  if (b.app !== 'trainloop') throw new Error('Not a Trainloop backup');
  for (const k of ['programs', 'sessions', 'bodyweight'] as const) {
    if (!Array.isArray(b[k])) throw new Error(`Backup is missing "${k}"`);
  }
  for (const k of ['checkins', 'cardio'] as const) {
    if (b[k] !== undefined && !Array.isArray(b[k])) throw new Error(`Backup "${k}" must be an array`);
  }
  if (!b.settings || typeof b.settings !== 'object') throw new Error('Backup is missing "settings"');
  for (const s of b.sessions as Session[]) {
    if (s.schemaVersion !== SCHEMA_VERSION || typeof s.id !== 'string' || !Array.isArray(s.exercises)) {
      throw new Error(`Session ${String((s as { id?: unknown }).id)} is malformed`);
    }
  }
  return b as BackupFile;
}

export function bundleFromBackup(b: BackupFile, now = Date.now()): Bundle {
  return {
    programs: b.programs, sessions: b.sessions, bodyweight: b.bodyweight,
    checkins: b.checkins ?? [], cardio: b.cardio ?? [],
    settings: { ...DEFAULT_SETTINGS, ...b.settings },
    legacy: b.legacy ?? {},
    meta: { key: 'meta', dataVersion: 2, createdAt: now, migratedFromV1At: now, lastBackupAt: null },
  };
}
