// IndexedDB schema v2 (ADR-10) on the SAME database v1 used (`trainloop-db`).
// Bumping the version to 2 adds the typed stores and leaves v1's `kv` store
// byte-for-byte untouched (ADR-11). Nothing here deletes anything.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { BodyweightLog, CardioLog, Meta, Program, Session, Settings, WeeklyCheckIn } from '@/domain/types';

export const DB_NAME = 'trainloop-db';
// v1 = 1 (kv), v2 = typed stores, v3 = + checkins, cardio (slice 6). Upgrades only ever ADD stores.
export const DB_VERSION = 3;
export const V1_KV_KEY = 'trainloop-data';

export interface LegacyRecord { key: string; data: unknown }

export interface TrainloopDB extends DBSchema {
  kv: { key: string; value: unknown };                     // v1 store, read-only for us
  programs: { key: string; value: Program };
  sessions: {
    key: string; value: Session;
    indexes: { 'by-date': string; 'by-exercise': string; 'by-program': string };
  };
  bodyweight: { key: string; value: BodyweightLog };
  checkins: { key: string; value: WeeklyCheckIn };
  cardio: { key: string; value: CardioLog };
  settings: { key: 'settings'; value: Settings };
  meta: { key: 'meta'; value: Meta };
  legacy: { key: string; value: LegacyRecord };
}

let dbPromise: Promise<IDBPDatabase<TrainloopDB>> | null = null;

export function openTrainloopDB(): Promise<IDBPDatabase<TrainloopDB>> {
  if (!dbPromise) {
    dbPromise = openDB<TrainloopDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // v1 created `kv` at version 1. A fresh v2 install creates it too so
        // the v1-detection path has a store to read (it will simply be empty).
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (oldVersion < 2) {
          if (!db.objectStoreNames.contains('programs')) db.createObjectStore('programs', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('sessions')) {
            const s = db.createObjectStore('sessions', { keyPath: 'id' });
            s.createIndex('by-date', 'date');
            s.createIndex('by-exercise', 'exerciseIds', { multiEntry: true });
            s.createIndex('by-program', 'programId');
          }
          if (!db.objectStoreNames.contains('bodyweight')) db.createObjectStore('bodyweight', { keyPath: 'date' });
          if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
          if (!db.objectStoreNames.contains('legacy')) db.createObjectStore('legacy', { keyPath: 'key' });
        }
        if (oldVersion < 3) {
          if (!db.objectStoreNames.contains('checkins')) db.createObjectStore('checkins', { keyPath: 'weekStart' });
          if (!db.objectStoreNames.contains('cardio')) db.createObjectStore('cardio', { keyPath: 'date' });
        }
      },
      blocked() { console.warn('[db] upgrade blocked by another open tab'); },
      blocking() { console.warn('[db] this tab is blocking a newer version'); },
    });
  }
  return dbPromise;
}

/** Test helper: close and forget the cached connection so deleteDB isn't blocked. */
export async function _resetDBForTests(): Promise<void> {
  const p = dbPromise;
  dbPromise = null;
  if (p) { try { (await p).close(); } catch { /* ignore */ } }
}
