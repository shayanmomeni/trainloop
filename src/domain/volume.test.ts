import { describe, expect, it } from 'vitest';
import { detectPRs, hardSetsPerMuscle, rollingAverage, sessionsInWeek, tonnage } from './volume';
import { historyByExercise } from './history';
import { weekStartOf } from './dates';
import type { ExerciseSnapshot, Session, SetLog } from './types';

const snap = (id: string, muscles: ExerciseSnapshot['muscles'], loadType: ExerciseSnapshot['loadType'] = 'stack'): ExerciseSnapshot => ({
  id, code: '0', name: id, sets: 3, repsMin: 8, repsMax: 12, rest: '90s', restSec: 90, loadType,
  warmup: false, notes: '', muscles, musclesGuessed: false, superset: null, supersetRole: null,
});
const w = (load: number, reps: number, rir: number, failed = false): SetLog => ({ kind: 'working', load, reps, rir, failed, loggedAt: 0 });
const wu = (load: number, reps: number): SetLog => ({ kind: 'warmup', load, reps, rir: null, failed: false, loggedAt: 0 });

function session(id: string, date: string, exs: { s: ExerciseSnapshot; sets: SetLog[] }[]): Session {
  return {
    id, schemaVersion: 2, date, programId: 'p', dayKey: 'monday', dayLabel: 'D', dayTitle: '', startedAt: 0, finishedAt: 1,
    deload: false, notes: { text: '', pain: '', sleep: null, energy: null },
    exercises: exs.map(e => ({ exerciseId: e.s.id, snapshot: e.s, status: 'done', sets: e.sets })),
    exerciseIds: exs.map(e => e.s.id), restEndsAt: null, restForExerciseId: null,
  };
}

describe('hardSetsPerMuscle', () => {
  it('counts working sets at RIR <= 3 (and failed), warm-ups never', () => {
    const s = session('a', '2026-10-05', [
      { s: snap('press', ['chest']), sets: [wu(20, 8), w(50, 10, 2), w(50, 10, 4), w(50, 9, 0, true)] },
      { s: snap('dip', ['chest', 'triceps']), sets: [w(0, 10, 3)] },
    ]);
    expect(hardSetsPerMuscle([s])).toEqual({ chest: 3, triceps: 1 });
  });
});

describe('tonnage', () => {
  it('sums load × reps over working sets only', () => {
    expect(tonnage([wu(20, 8), w(50, 10, 2), w(45, 10, 2)])).toBe(950);
  });
});

describe('weeks', () => {
  it('weekStartOf returns Monday', () => {
    expect(weekStartOf('2026-10-06')).toBe('2026-10-05'); // Tuesday → Monday
    expect(weekStartOf('2026-10-05')).toBe('2026-10-05');
    expect(weekStartOf('2026-10-11')).toBe('2026-10-05'); // Sunday belongs to the week before
  });
  it('sessionsInWeek is inclusive Monday..Sunday', () => {
    const mk = (d: string) => session(d, d, []);
    const r = sessionsInWeek([mk('2026-10-04'), mk('2026-10-05'), mk('2026-10-11'), mk('2026-10-12')], '2026-10-05');
    expect(r.map(s => s.date)).toEqual(['2026-10-05', '2026-10-11']);
  });
});

describe('detectPRs', () => {
  it('flags load PRs, e1rm PRs and bodyweight rep PRs', () => {
    const press = snap('press', ['chest']);
    const pull = snap('pull', ['back'], 'bodyweight');
    const old = session('old', '2026-09-01', [
      { s: press, sets: [w(50, 10, 2)] },
      { s: pull, sets: [w(0, 8, 2)] },
    ]);
    const now = session('new', '2026-10-01', [
      { s: press, sets: [w(50, 12, 2)] },   // same load, more reps → e1rm PR
      { s: pull, sets: [w(0, 9, 2)] },      // rep PR
    ]);
    const prs = detectPRs(now, historyByExercise([old, now]));
    expect(prs.map(p => [p.exerciseId, p.kind])).toEqual([['press', 'e1rm'], ['pull', 'reps']]);
    const heavier = session('h', '2026-10-03', [{ s: press, sets: [w(55, 6, 2)] }]);
    expect(detectPRs(heavier, historyByExercise([old, now, heavier])).map(p => p.kind)).toEqual(['load']);
  });
  it('reports nothing on the first ever session', () => {
    const press = snap('press', ['chest']);
    const first = session('f', '2026-10-01', [{ s: press, sets: [w(50, 10, 2)] }]);
    expect(detectPRs(first, historyByExercise([first]))).toEqual([]);
  });
});

describe('rollingAverage', () => {
  it('averages the points inside the window', () => {
    const pts = [
      { date: '2026-09-28', value: 80 }, { date: '2026-10-01', value: 79 },
      { date: '2026-10-04', value: 78 }, { date: '2026-10-06', value: 77 },
    ];
    expect(rollingAverage(pts, '2026-10-06')).toBe(78);
    expect(rollingAverage(pts, '2026-09-20')).toBeNull();
  });
});
