import { beforeEach, describe, expect, it } from 'vitest';
import { deleteDB, openDB } from 'idb';
import { _resetDBForTests, DB_NAME, openTrainloopDB } from './db';
import { loadSnapshot, replaceAllV2, parseBackup, makeBackup, bundleFromBackup } from './repo';
import { DEFAULT_SETTINGS } from '@/domain/types';

describe('db upgrades are additive', () => {
  beforeEach(async () => { await _resetDBForTests(); await deleteDB(DB_NAME); });

  it('v2 → v3 keeps every existing store and record and adds checkins/cardio', async () => {
    // Simulate a database created by the v2 code (version 2 without the slice-6 stores).
    const v2 = await openDB(DB_NAME, 2, { upgrade(db) {
      db.createObjectStore('kv'); db.createObjectStore('programs', { keyPath: 'id' });
      const s = db.createObjectStore('sessions', { keyPath: 'id' }); s.createIndex('by-date', 'date'); s.createIndex('by-exercise', 'exerciseIds', { multiEntry: true }); s.createIndex('by-program', 'programId');
      db.createObjectStore('bodyweight', { keyPath: 'date' }); db.createObjectStore('settings', { keyPath: 'id' });
      db.createObjectStore('meta', { keyPath: 'key' }); db.createObjectStore('legacy', { keyPath: 'key' });
    } });
    await v2.put('bodyweight', { date: '2026-10-01', schemaVersion: 2, weightKg: 80 });
    await v2.put('kv', { marker: 1 }, 'trainloop-data');
    v2.close();

    const db = await openTrainloopDB();
    expect(db.version).toBe(3);
    expect(db.objectStoreNames.contains('checkins')).toBe(true);
    expect(db.objectStoreNames.contains('cardio')).toBe(true);
    expect(await db.get('kv', 'trainloop-data')).toEqual({ marker: 1 });
    const snap = await loadSnapshot();
    expect(snap.bodyweight).toHaveLength(1);
    expect(snap.checkins).toEqual([]);
    expect(snap.cardio).toEqual([]);
  });

  it('backup round-trips check-ins and cardio, and tolerates their absence', async () => {
    await openTrainloopDB();
    const bundle = {
      programs: [], sessions: [], bodyweight: [], settings: DEFAULT_SETTINGS, legacy: {},
      checkins: [{ weekStart: '2026-10-05', schemaVersion: 2 as const, sleepAvgHours: 7, hrvStatus: 'balanced' as const, fatigue: 4, backPain: 1, adherencePct: 80, notes: 'ok', updatedAt: 1 }],
      cardio: [{ date: '2026-10-06', schemaVersion: 2 as const, type: 'walk' as const, minutes: 45 }],
      meta: { key: 'meta' as const, dataVersion: 2 as const, createdAt: 1, migratedFromV1At: null, lastBackupAt: null },
    };
    await replaceAllV2(bundle);
    const text = JSON.stringify(makeBackup(await loadSnapshot()));
    const parsed = parseBackup(text);
    expect(parsed.checkins).toHaveLength(1);
    expect(parsed.cardio?.[0]?.minutes).toBe(45);
    const old = JSON.parse(text) as Record<string, unknown>;
    delete old.checkins; delete old.cardio;
    const b = bundleFromBackup(parseBackup(JSON.stringify(old)));
    expect(b.checkins).toEqual([]);
    expect(b.cardio).toEqual([]);
  });
});
