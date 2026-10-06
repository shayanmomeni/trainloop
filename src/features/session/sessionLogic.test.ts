import { describe, expect, it } from 'vitest';
import { parseProgramJSON } from '@/data/import/programImport';
import { DEFAULT_SETTINGS, type SetLog, type Settings } from '@/domain/types';
import {
  createSession, isDone, nextIncompleteId, progress, summarize, withAdded, withFinished, withRemoved, withRest,
  withSetLogged, withSetRemoved, withSetUpdated, withSkipped, withSwap, withSwapUndone,
} from './sessionLogic';

const program = parseProgramJSON({
  name: 'T', days: { monday: { code: 'd1', label: 'MON', title: 'Push', exercises: [
    { id: 'a', name: 'Press', sets: 3, repsMin: 6, repsMax: 10, rest: '2min', loadType: 'plate', warmup: true, notes: 'not below flat' },
    { id: 'b', name: 'SS-A Raise', sets: 2, repsMin: 12, repsMax: 15, rest: '0s', loadType: 'dumbbell' },
    { id: 'c', name: 'SS-B Pull', sets: 2, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack' },
  ] } },
}, { id: 'p', now: 1 }).program;

const w = (load: number, reps: number, rir: number, failed = false): SetLog => ({ kind: 'working', load, reps, rir, failed, loggedAt: 1 });
const NOW = 1_800_000_000_000;

describe('createSession', () => {
  it('snapshots every exercise with notes and superset info, planned status, no sets', () => {
    const s = createSession(program, 'monday', '2026-10-05', DEFAULT_SETTINGS, NOW);
    expect(s.exercises.map(e => e.exerciseId)).toEqual(['a', 'b', 'c']);
    expect(s.exercises[0]!.snapshot.notes).toBe('not below flat');
    expect(s.exercises[1]!.snapshot.superset).toBe('d1-ss1');
    expect(s.exercises.every(e => e.status === 'planned' && e.sets.length === 0)).toBe(true);
    expect(s.exerciseIds).toEqual(['a', 'b', 'c']);
    expect(s.deload).toBe(false);
    expect(progress(s)).toEqual({ done: 0, target: 7 });
  });
  it('applies deload: half the sets (rounded up), target RIR +2, loads untouched', () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, deload: { active: true, since: '2026-10-05' } };
    const s = createSession(program, 'monday', '2026-10-05', settings, NOW);
    expect(s.deload).toBe(true);
    expect(s.exercises.map(e => e.snapshot.sets)).toEqual([2, 1, 1]);
    expect(s.exercises[0]!.snapshot.targetRir).toBe(4);
  });
  it('throws for a rest day', () => {
    expect(() => createSession(program, 'tuesday', '2026-10-06', DEFAULT_SETTINGS, NOW)).toThrow(/no tuesday/);
  });
});

describe('set logging', () => {
  const base = createSession(program, 'monday', '2026-10-05', DEFAULT_SETTINGS, NOW);
  it('logs, updates, removes, and tracks done/next', () => {
    let s = withSetLogged(base, 'a', w(40, 10, 2));
    expect(s.exercises[0]!.status).toBe('done');
    expect(isDone(s.exercises[0]!)).toBe(false);
    expect(nextIncompleteId(s)).toBe('a');
    s = withSetLogged(s, 'a', w(40, 9, 1));
    s = withSetLogged(s, 'a', w(40, 8, 0));
    expect(isDone(s.exercises[0]!)).toBe(true);
    expect(nextIncompleteId(s)).toBe('b');
    expect(nextIncompleteId(s, 'a')).toBe('b');
    s = withSetUpdated(s, 'a', 2, w(40, 9, 0));
    expect(s.exercises[0]!.sets[2]!.reps).toBe(9);
    s = withSetRemoved(s, 'a', 0);
    expect(s.exercises[0]!.sets).toHaveLength(2);
    expect(isDone(s.exercises[0]!)).toBe(false);
    s = withSetRemoved(withSetRemoved(s, 'a', 0), 'a', 0);
    expect(s.exercises[0]!.status).toBe('planned');
  });
  it('counts extra sets beyond the target in progress', () => {
    let s = base;
    for (let i = 0; i < 4; i++) s = withSetLogged(s, 'a', w(40, 10, 2));
    expect(progress(s)).toEqual({ done: 4, target: 7 });
  });
});

describe('skip / swap / add', () => {
  const base = createSession(program, 'monday', '2026-10-05', DEFAULT_SETTINGS, NOW);
  it('skip removes the exercise from the target and from next', () => {
    const s = withSkipped(base, 'a', true);
    expect(progress(s).target).toBe(4);
    expect(nextIncompleteId(s)).toBe('b');
    expect(withSkipped(s, 'a', false).exercises[0]!.status).toBe('planned');
  });
  it('swap keeps set/rep/rest scheme, records the original, and can be undone', () => {
    const s = withSwap(base, 'a', { name: 'Smith Incline', loadType: 'plate', muscles: ['chest'] });
    const e = s.exercises[0]!;
    expect(e.exerciseId).toBe('custom:smith-incline');
    expect(e.status).toBe('swapped');
    expect(e.swappedFrom?.id).toBe('a');
    expect(e.snapshot).toMatchObject({ sets: 3, repsMin: 6, repsMax: 10, restSec: 120, name: 'Smith Incline', code: 'SWAP' });
    expect(s.exerciseIds).toEqual(['custom:smith-incline', 'b', 'c']);
    const back = withSwapUndone(s, 'custom:smith-incline');
    expect(back.exercises[0]!.exerciseId).toBe('a');
    expect(back.exercises[0]!.status).toBe('planned');
  });
  it('add appends a custom exercise with its own scheme; ids never collide', () => {
    let s = withAdded(base, { name: 'Hammer Curl', loadType: 'dumbbell', muscles: ['biceps'], sets: 2 });
    s = withAdded(s, { name: 'Hammer Curl', loadType: 'dumbbell', muscles: [] });
    expect(s.exercises.map(e => e.exerciseId)).toEqual(['a', 'b', 'c', 'custom:hammer-curl', 'custom:hammer-curl-2']);
    expect(s.exercises[3]!.addedInSession).toBe(true);
    expect(s.exercises[3]!.snapshot.sets).toBe(2);
    expect(s.exercises[4]!.snapshot.musclesGuessed).toBe(true);
    expect(withRemoved(s, 'custom:hammer-curl-2').exercises).toHaveLength(4);
  });
});

describe('rest / finish / summary', () => {
  const base = createSession(program, 'monday', '2026-10-05', DEFAULT_SETTINGS, NOW);
  it('rest is an absolute timestamp', () => {
    const s = withRest(base, 'a', 120, NOW);
    expect(s.restEndsAt).toBe(NOW + 120000);
    expect(withRest(s, 'b', 0, NOW).restEndsAt).toBeNull();
  });
  it('summary reports sets, duration, progression hits, PRs, skips and swaps', () => {
    let s = base;
    for (let i = 0; i < 3; i++) s = withSetLogged(s, 'a', w(40, 10, 2));
    s = withSkipped(s, 'c', true);
    s = withSwap(s, 'b', { name: 'Cable Raise', loadType: 'stack', muscles: ['shoulders'] });
    s = withSetLogged(s, 'custom:cable-raise', w(10, 15, 1));
    s = withFinished(s, NOW + 50 * 60000, { text: 'good', pain: '', sleep: 7, energy: 8 });
    const prev = { ...createSession(program, 'monday', '2026-09-28', DEFAULT_SETTINGS, NOW - 7 * 86400000), id: 'prev' };
    const prevLogged = withSetLogged(withSetLogged(withSetLogged(prev, 'a', w(40, 8, 2)), 'a', w(40, 8, 2)), 'a', w(40, 8, 2));
    const sum = summarize(s, [prevLogged, s], DEFAULT_SETTINGS, NOW + 60 * 60000);
    expect(sum.totalSets).toBe(4);
    expect(sum.durationMin).toBe(50);
    expect(sum.progressed.map(p => [p.name, p.nextLoad])).toEqual([['Press', 42.5]]);
    expect(sum.prs.map(p => p.kind)).toEqual(['e1rm']);
    expect(sum.skipped).toEqual(['Pull']);
    expect(sum.swapped).toEqual([{ from: 'Raise', to: 'Cable Raise' }]);
  });
});
