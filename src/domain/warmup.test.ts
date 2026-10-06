import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './types';
import { incrementFor, roundToIncrement, warmupPlan } from './warmup';

const base = { loadType: 'plate' as const, increment: undefined, warmupScheme: undefined };

describe('roundToIncrement', () => {
  it('rounds to nearest and down', () => {
    expect(roundToIncrement(41.25, 2.5)).toBe(42.5); // 16.5 increments → rounds up
    expect(roundToIncrement(42, 2.5)).toBe(42.5);
    expect(roundToIncrement(41, 2.5)).toBe(40);
    expect(roundToIncrement(46.25, 5, 'down')).toBe(45);
    expect(roundToIncrement(50 * 0.925, 2.5, 'down')).toBe(45);
  });
});

describe('incrementFor', () => {
  it('uses settings defaults per load type and per-exercise override', () => {
    expect(incrementFor({ loadType: 'stack' }, DEFAULT_SETTINGS)).toBe(5);
    expect(incrementFor({ loadType: 'plate' }, DEFAULT_SETTINGS)).toBe(2.5);
    expect(incrementFor({ loadType: 'dumbbell' }, DEFAULT_SETTINGS)).toBe(2);
    expect(incrementFor({ loadType: 'bodyweight' }, DEFAULT_SETTINGS)).toBe(0);
    expect(incrementFor({ loadType: 'plate', increment: 1.25 }, DEFAULT_SETTINGS)).toBe(1.25);
  });
});

describe('warmupPlan', () => {
  it('computes 50/70/85 × 8/5/3 rounded to the increment', () => {
    const plan = warmupPlan(base, 60, DEFAULT_SETTINGS);
    expect(plan).toEqual([
      { pct: 0.5, reps: 8, load: 30 },
      { pct: 0.7, reps: 5, load: 42.5 },
      { pct: 0.85, reps: 3, load: 50 },
    ]);
  });
  it('never goes below one increment on a stack', () => {
    const plan = warmupPlan({ ...base, loadType: 'stack' }, 7.5, DEFAULT_SETTINGS);
    expect(plan.map(p => p.load)).toEqual([5, 5, 5]);
  });
  it('is zero-load for bodyweight and when no working load exists', () => {
    expect(warmupPlan({ ...base, loadType: 'bodyweight' }, 0, DEFAULT_SETTINGS).map(p => p.load)).toEqual([0, 0, 0]);
    expect(warmupPlan(base, 0, DEFAULT_SETTINGS).map(p => p.load)).toEqual([0, 0, 0]);
  });
  it('honours a v8 warmupScheme', () => {
    const plan = warmupPlan({ ...base, warmupScheme: [{ pct: 0.6, reps: 6 }] }, 50, DEFAULT_SETTINGS);
    expect(plan).toEqual([{ pct: 0.6, reps: 6, load: 30 }]);
  });
});
