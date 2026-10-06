import { beforeEach, describe, expect, it } from 'vitest';
import { deleteDB } from 'idb';
import { formatReport, planMigration, V3_PROGRAM_ID, V41_PROGRAM_ID } from './v1-to-v2';
import { makeV1Sample } from './fixtures/v1-sample';
import { _resetDBForTests, DB_NAME, openTrainloopDB, V1_KV_KEY } from '@/data/db';
import { loadSnapshot, readV1Blob, replaceAllV2, v1MigrationPending } from '@/data/repo';
import { historyFor } from '@/domain/history';
import { suggestNext } from '@/domain/progression';
import { DEFAULT_SETTINGS } from '@/domain/types';

const NOW = 1790000000000;

describe('planMigration (pure, dry run)', () => {
  const plan = planMigration(makeV1Sample(), { now: NOW, source: 'test', bytes: 1234 });
  const r = plan.report;

  it('recovers both built-in programs and links sessions by the 8 Jul cutover date', () => {
    expect(plan.programs.map(p => p.id)).toEqual([V3_PROGRAM_ID, V41_PROGRAM_ID]);
    const v3 = plan.programs[0]!;
    expect(v3.source).toBe('recovered-v1');
    expect(Object.keys(v3.days).sort()).toEqual(['monday', 'saturday', 'sunday', 'thursday', 'wednesday']); // Tue + Fri rest
    const byDate = Object.fromEntries(plan.sessions.map(s => [s.date, s.programId]));
    expect(byDate).toEqual({ '2026-05-16': V3_PROGRAM_ID, '2026-05-20': V3_PROGRAM_ID, '2026-07-11': V41_PROGRAM_ID });
    expect(r.v2.programs).toEqual([
      { id: V3_PROGRAM_ID, name: 'Beach Body Cut v3', sessions: 2 },
      { id: V41_PROGRAM_ID, name: 'WAR MODE v4.1', sessions: 1 },
    ]);
    expect(plan.programs.find(p => p.active)?.id).toBe(V41_PROGRAM_ID);
  });

  it('drops phantom sessions and keeps every logged set', () => {
    expect(r.v1.sessions).toBe(4);
    expect(r.v1.sessionsEmpty).toBe(1);
    expect(r.v2.sessions).toBe(3);
    expect(r.checks.setsMatch).toBe(true);
    expect(r.v2.workingSets).toBe(3 + 4 + 1 + 2 + 3 + 4 + 2);
    expect(r.v2.warmupSets).toBe(3 + 1);
  });

  it('snapshots the exercise definition from the right program (not positionally)', () => {
    const may16 = plan.sessions.find(s => s.date === '2026-05-16')!;
    const sat2 = may16.exercises.find(e => e.exerciseId === 'sat-2')!;
    expect(sat2.snapshot.name).toBe('Dual Chest Press');          // v3's sat-2, not WAR MODE's 2nd Saturday exercise
    expect(sat2.snapshot.loadType).toBe('stack');
    expect(may16.exercises.find(e => e.exerciseId === 'sat-1')!.snapshot.name).toBe('Dual Incline Chest Press');
    expect(sat2.snapshot.notes.length).toBeGreaterThan(0);        // coach note carried
    expect(sat2.status).toBe('done');
    const sat3 = may16.exercises.find(e => e.exerciseId === 'sat-3')!;
    expect(sat3.status).toBe('skipped');
    expect(sat3.sets).toEqual([]);
    const jul = plan.sessions.find(s => s.date === '2026-07-11')!;
    expect(jul.exercises.find(e => e.exerciseId === 'push-a-2')!.snapshot.name).toBe('Pure Kraft Incline Chest Press Dual');
  });

  it('maps effort labels to RIR and keeps the legacy label', () => {
    const may16 = plan.sessions.find(s => s.date === '2026-05-16')!;
    const sets = may16.exercises.find(e => e.exerciseId === 'sat-2')!.sets;
    expect(sets.filter(s => s.kind === 'warmup')).toHaveLength(3);
    const working = sets.filter(s => s.kind === 'working');
    expect(working.map(s => [s.rir, s.failed, s.legacyEffort])).toEqual([
      [2, false, 'good'], [2, false, 'good'], [0, false, 'limit'], [0, true, 'failed'],
    ]);
  });

  it('turns replacements into swapped custom exercises and extras into added ones', () => {
    const may20 = plan.sessions.find(s => s.date === '2026-05-20')!;
    const swap = may20.exercises.find(e => e.exerciseId === 'custom:cable-row-single')!;
    expect(swap.status).toBe('swapped');
    expect(swap.snapshot.name).toBe('Cable Row (single)');
    expect(swap.snapshot.muscles).toEqual(['back']);
    expect(swap.swappedFrom?.id).toBe('wed-2');
    const jul = plan.sessions.find(s => s.date === '2026-07-11')!;
    const add = jul.exercises.find(e => e.exerciseId === 'custom:hammer-curl')!;
    expect(add.addedInSession).toBe(true);
    expect(add.sets).toHaveLength(2);
    expect(jul.exerciseIds).toContain('custom:hammer-curl');
  });

  it('carries watch data, notes, bodyweight and legacy collections', () => {
    const may16 = plan.sessions.find(s => s.date === '2026-05-16')!;
    expect(may16.watch).toEqual({ durationMin: 62, avgHr: 128, maxHr: 161, calories: 410 });
    expect(may16.notes.text).toBe('felt strong');
    expect(may16.finishedAt).toBe(1778955000000);
    expect(plan.bodyweight.map(b => [b.date, b.weightKg, b.hasPhotos ?? false])).toEqual([['2026-05-16', 81.2, true], ['2026-05-23', 80.4, false]]);
    expect(r.v1.photos).toBe(1);
    expect(r.v2.legacyCollections).toEqual(['profile', 'restDays', 'dailyMetrics', 'homeRoutine', 'measurements', 'blocks', 'history', 'bannerState', 'v1Meta']);
    const blocks = plan.legacy.blocks as Record<string, { programId: string }>;
    expect(blocks.block_2026_05_16!.programId).toBe(V3_PROGRAM_ID);
    expect(blocks.block_2026_07_08!.programId).toBe(V41_PROGRAM_ID);
  });

  it('reports unmatched history buckets as warnings, not errors', () => {
    expect(r.checks.historyBucketsUnmatched).toEqual(['ghost-id']);
    expect(r.checks.historyBucketsMatched).toBe(7);
    expect(r.warnings.some(w => w.includes('ghost-id'))).toBe(true);
    expect(plan.settings.pin).toBeNull();
    expect(formatReport(r)).toContain('working sets v1 = v2: OK');
  });

  it('feeds the progression engine with the migrated sessions', () => {
    const hist = historyFor(plan.sessions, 'push-a-1');
    expect(hist).toHaveLength(1);
    const s = suggestNext(hist, hist[0]!.snapshot, DEFAULT_SETTINGS);
    expect(s.action).toBe('hold'); // 15,15,14 @ RIR 2,2,0 → one set short of the top
  });

  it('is deterministic', () => {
    const again = planMigration(makeV1Sample(), { now: NOW, source: 'test', bytes: 1234 });
    expect(again.sessions).toEqual(plan.sessions);
  });
});

describe('migration against IndexedDB (fake)', () => {
  beforeEach(async () => {
    await _resetDBForTests();
    await deleteDB(DB_NAME);
    // Simulate a v1 database: version 1, single `kv` store with the blob.
    const { openDB } = await import('idb');
    const v1db = await openDB(DB_NAME, 1, { upgrade(db) { db.createObjectStore('kv'); } });
    await v1db.put('kv', makeV1Sample(), V1_KV_KEY);
    v1db.close();
  });

  it('upgrades to v2 without touching the v1 blob, detects pending migration, applies, and leaves kv intact', async () => {
    const db = await openTrainloopDB();
    expect(db.version).toBe(3);
    expect(Array.from(db.objectStoreNames).sort()).toEqual(['bodyweight', 'cardio', 'checkins', 'kv', 'legacy', 'meta', 'programs', 'sessions', 'settings']);

    const v1 = await readV1Blob();
    expect(v1?.from).toBe('IndexedDB');
    expect(await v1MigrationPending()).toBe(true);

    const plan = planMigration(v1!.data, { now: NOW, source: v1!.from, bytes: v1!.bytes });
    await replaceAllV2({ programs: plan.programs, sessions: plan.sessions, bodyweight: plan.bodyweight, settings: plan.settings, legacy: plan.legacy, meta: plan.meta });

    expect(await v1MigrationPending()).toBe(false);
    const snap = await loadSnapshot();
    expect(snap.sessions).toHaveLength(3);
    expect(snap.programs).toHaveLength(2);
    expect(snap.meta?.migratedFromV1At).toBe(NOW);
    // v1 blob is byte-for-byte still there.
    expect(await db.get('kv', V1_KV_KEY)).toEqual(makeV1Sample());
    // The multiEntry index answers "sessions for exercise X".
    const forSat2 = await db.getAllFromIndex('sessions', 'by-exercise', 'sat-2');
    expect(forSat2.map(s => s.date)).toEqual(['2026-05-16']);
  });
});
