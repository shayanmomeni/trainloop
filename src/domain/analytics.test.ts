import { describe, expect, it } from 'vitest';
import { bestSetSeries, e1rmSeries, exerciseIndex, plannedSetsPerMuscle, volumeSeries, weekSummary } from './analytics';
import { parseProgramJSON } from '@/data/import/programImport';
import { createSession, withFinished, withSetLogged, withSwap } from '@/features/session/sessionLogic';
import { DEFAULT_SETTINGS, type SetLog } from './types';

const program = parseProgramJSON({ name: 'T', days: {
  monday: { exercises: [
    { id: 'press', name: 'Press', sets: 3, repsMin: 6, repsMax: 10, rest: '2min', loadType: 'plate', muscles: ['chest'] },
    { id: 'pull', name: 'Pull-ups', sets: 3, repsMin: 5, repsMax: 10, rest: '2min', loadType: 'bodyweight', muscles: ['back'] },
  ] },
  thursday: { exercises: [{ id: 'press2', name: 'Press 2', sets: 2, repsMin: 8, repsMax: 12, rest: '90s', loadType: 'stack', muscles: ['chest', 'triceps'] }] },
}, version: 8 }, { id: 'p', now: 1 }).program;

const w = (load: number, reps: number, rir: number): SetLog => ({ kind: 'working', load, reps, rir, failed: false, loggedAt: 1 });
const T = 1_800_000_000_000;

function session(date: string, sets: SetLog[], pullSets: SetLog[] = []) {
  let s = { ...createSession(program, 'monday', date, DEFAULT_SETTINGS, T), id: `s-${date}` };
  for (const x of sets) s = withSetLogged(s, 'press', x);
  for (const x of pullSets) s = withSetLogged(s, 'pull', x);
  return withFinished(s, T + 60 * 60000, { text: '', pain: '', sleep: null, energy: null });
}

describe('exerciseIndex', () => {
  it('lists exercises newest-first with best-ever and uses the latest snapshot name', () => {
    const a = session('2026-09-28', [w(40, 10, 2), w(40, 9, 1)], [w(0, 8, 2)]);
    let b = session('2026-10-05', [w(42.5, 8, 2)]);
    b = withSwap(b, 'pull', { name: 'Chin-ups', loadType: 'bodyweight', muscles: ['back', 'biceps'] });
    b = withSetLogged(b, 'custom:chin-ups', w(0, 7, 2));
    const idx = exerciseIndex([a, b]);
    expect(idx.map(e => e.exerciseId)).toEqual(['custom:chin-ups', 'press', 'pull']); // same date → alphabetical
    const press = idx[1]!;
    expect(press.sessions).toBe(2);
    expect(press.bestEver).toMatchObject({ load: 42.5, reps: 8 });
    expect(press.lastDate).toBe('2026-10-05');
    expect(idx[0]!.name).toBe('Chin-ups');
  });
  it('builds series for charts', () => {
    const a = session('2026-09-28', [w(40, 10, 2), w(40, 9, 1)], [w(0, 8, 2), w(0, 6, 1)]);
    const b = session('2026-10-05', [w(42.5, 8, 2)]);
    const idx = exerciseIndex([a, b]);
    const press = idx.find(e => e.exerciseId === 'press')!;
    expect(bestSetSeries(press.entries)).toEqual([{ x: '2026-09-28', y: 40, label: '40 × 10' }, { x: '2026-10-05', y: 42.5, label: '42.5 × 8' }]);
    expect(volumeSeries(press.entries).map(p => p.y)).toEqual([760, 340]);
    expect(e1rmSeries(press.entries).map(p => p.y)).toEqual([53.3, 53.8]);
    const pull = idx.find(e => e.exerciseId === 'pull')!;
    expect(bestSetSeries(pull.entries)[0]).toEqual({ x: '2026-09-28', y: 8, label: '8 reps' });
    expect(volumeSeries(pull.entries)[0]!.label).toBe('14 reps');
  });
});

describe('plannedSetsPerMuscle', () => {
  it('sums program sets per muscle across days', () => {
    expect(plannedSetsPerMuscle(program)).toEqual({ chest: 5, back: 3, triceps: 2 });
    expect(plannedSetsPerMuscle(null)).toEqual({});
  });
});

describe('weekSummary', () => {
  it('aggregates sessions, hard sets, duration and cardio inside Monday..Sunday', () => {
    const inWeek = session('2026-10-06', [w(40, 10, 2), w(40, 10, 4)], [w(0, 8, 3)]);
    const outside = session('2026-10-12', [w(40, 10, 2)]);
    const ws = weekSummary([inWeek, outside], '2026-10-05', [{ date: '2026-10-07', schemaVersion: 2, type: 'walk', minutes: 40 }, { date: '2026-10-13', schemaVersion: 2, type: 'walk', minutes: 99 }]);
    expect(ws.sessions.map(s => s.date)).toEqual(['2026-10-06']);
    expect(ws.workingSets).toBe(3);
    expect(ws.hardSets).toBe(2);                 // RIR 4 set is not hard
    expect(ws.durationMin).toBe(60);
    expect(ws.hardPerMuscle).toEqual({ chest: 1, back: 1 });
    expect(ws.cardioMinutes).toBe(40);
    expect(ws.weekEnd).toBe('2026-10-11');
  });
});
