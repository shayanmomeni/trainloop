import { describe, expect, it } from 'vitest';
import { sessionQualifies, suggestNext } from './progression';
import type { ExerciseHistoryEntry, ExerciseSnapshot, SetLog } from './types';
import { DEFAULT_SETTINGS } from './types';

const snap = (over: Partial<ExerciseSnapshot> = {}): ExerciseSnapshot => ({
  id: 'x', code: '0', name: 'Test Press', sets: 3, repsMin: 6, repsMax: 10, rest: '2min', restSec: 120,
  loadType: 'plate', warmup: true, notes: '', muscles: ['chest'], musclesGuessed: false,
  superset: null, supersetRole: null, ...over,
});

const set = (load: number, reps: number, rir: number, failed = false): SetLog =>
  ({ kind: 'working', load, reps, rir, failed, loggedAt: 0 });

const entry = (date: string, sets: SetLog[], s: ExerciseSnapshot = snap(), deload = false): ExerciseHistoryEntry =>
  ({ sessionId: date, date, deload, snapshot: s, sets });

describe('sessionQualifies', () => {
  it('needs every planned set at repsMax and RIR <= target', () => {
    expect(sessionQualifies(entry('d', [set(50, 10, 2), set(50, 10, 1), set(50, 10, 2)]), 2)).toBe(true);
    expect(sessionQualifies(entry('d', [set(50, 10, 2), set(50, 9, 1), set(50, 10, 2)]), 2)).toBe(false);
    expect(sessionQualifies(entry('d', [set(50, 10, 3), set(50, 10, 3), set(50, 10, 3)]), 2)).toBe(false);
    expect(sessionQualifies(entry('d', [set(50, 10, 2), set(50, 10, 2)]), 2)).toBe(false); // only 2 of 3 sets
    expect(sessionQualifies(entry('d', [set(50, 10, 0, true), set(50, 10, 0), set(50, 10, 0)]), 2)).toBe(false);
  });
});

describe('suggestNext — double progression', () => {
  it('starts without history', () => {
    const s = suggestNext([], snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('start');
    expect(s.load).toBeNull();
  });

  it('adds one increment when all sets hit the top at target RIR', () => {
    const s = suggestNext([entry('2026-10-01', [set(50, 10, 2), set(50, 10, 2), set(50, 10, 1)])], snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('progress');
    expect(s.load).toBe(52.5);
    expect(s.targetReps).toBe(6);
  });

  it('uses per-loadType increments and per-exercise overrides', () => {
    const stack = suggestNext([entry('d', [set(40, 12, 2), set(40, 12, 2), set(40, 12, 2)])], snap({ loadType: 'stack', repsMax: 12 }), DEFAULT_SETTINGS);
    expect(stack.load).toBe(45);
    const db = suggestNext([entry('d', [set(20, 12, 2), set(20, 12, 2), set(20, 12, 2)])], snap({ loadType: 'dumbbell', repsMax: 12 }), DEFAULT_SETTINGS);
    expect(db.load).toBe(22);
    const custom = suggestNext([entry('d', [set(50, 10, 2), set(50, 10, 2), set(50, 10, 2)])], snap({ increment: 1.25 }), DEFAULT_SETTINGS);
    expect(custom.load).toBe(51.25);
  });

  it('holds and asks for reps when the top was not reached', () => {
    const s = suggestNext([entry('d', [set(50, 10, 2), set(50, 8, 1), set(50, 7, 0)])], snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('hold');
    expect(s.load).toBe(50);
    expect(s.targetReps).toBe(8);
  });

  it('holds when reps were there but RIR was too high', () => {
    const s = suggestNext([entry('d', [set(50, 10, 4), set(50, 10, 3), set(50, 10, 3)])], snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('hold');
  });

  it('drops 7.5% rounded down on a failed set', () => {
    const s = suggestNext([entry('d', [set(50, 8, 0), set(50, 6, 0, true), set(50, 5, 0)])], snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('deload');
    expect(s.load).toBe(45); // 46.25 → down to 2.5 → 45
  });

  it('drops when most sets were below repsMin', () => {
    const s = suggestNext([entry('d', [set(60, 5, 0), set(60, 4, 0), set(60, 6, 0)])], snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('deload');
    expect(s.load).toBe(55);
  });

  it('holds when one set was just short of the floor at RIR 0', () => {
    const s = suggestNext([entry('d', [set(60, 7, 1), set(60, 6, 1), set(60, 5, 0)])], snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('hold');
    expect(s.load).toBe(60);
  });

  it('anchors on the heaviest set so back-off sets do not drag the load down', () => {
    const s = suggestNext([entry('d', [set(60, 10, 2), set(60, 10, 2), set(50, 10, 3)])], snap(), DEFAULT_SETTINGS);
    expect(s.load).toBe(60);
  });

  it('ignores deload sessions as evidence', () => {
    const hist = [
      entry('2026-09-20', [set(50, 10, 2), set(50, 10, 2), set(50, 10, 2)]),
      entry('2026-09-27', [set(50, 5, 4), set(50, 5, 4)], snap(), true),
    ];
    const s = suggestNext(hist, snap(), DEFAULT_SETTINGS);
    expect(s.action).toBe('progress');
    expect(s.load).toBe(52.5);
  });

  it('confirmTwice needs two qualifying sessions in a row', () => {
    const ex = snap({ confirmTwice: true });
    const one = suggestNext([entry('a', [set(50, 10, 2), set(50, 10, 2), set(50, 10, 2)], ex)], ex, DEFAULT_SETTINGS);
    expect(one.action).toBe('hold');
    const two = suggestNext([
      entry('a', [set(50, 10, 2), set(50, 10, 2), set(50, 10, 2)], ex),
      entry('b', [set(50, 10, 2), set(50, 10, 2), set(50, 10, 2)], ex),
    ], ex, DEFAULT_SETTINGS);
    expect(two.action).toBe('progress');
  });

  it('respects a per-exercise targetRir', () => {
    const ex = snap({ targetRir: 0 });
    const s = suggestNext([entry('a', [set(50, 10, 1), set(50, 10, 1), set(50, 10, 1)], ex)], ex, DEFAULT_SETTINGS);
    expect(s.action).toBe('hold');
  });
});

describe('suggestNext — bodyweight', () => {
  const bw = snap({ loadType: 'bodyweight', repsMin: 5, repsMax: 10 });
  it('progresses reps, never load', () => {
    const s = suggestNext([entry('a', [set(0, 8, 2), set(0, 7, 1), set(0, 6, 0)], bw)], bw, DEFAULT_SETTINGS);
    expect(s.action).toBe('addReps');
    expect(s.load).toBe(0);
    expect(s.targetReps).toBe(7);
  });
  it('holds on a fail with form advice', () => {
    const s = suggestNext([entry('a', [set(0, 8, 0), set(0, 5, 0, true), set(0, 4, 0)], bw)], bw, DEFAULT_SETTINGS);
    expect(s.action).toBe('hold');
  });
  it('suggests more reps or added load when the top is reached', () => {
    const s = suggestNext([entry('a', [set(0, 10, 2), set(0, 10, 2), set(0, 10, 1)], bw)], bw, DEFAULT_SETTINGS);
    expect(s.action).toBe('addReps');
    expect(s.targetReps).toBe(11);
  });
});
