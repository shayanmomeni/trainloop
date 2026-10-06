// Warm-up ramp: percentages of the planned working load, rounded to the
// equipment increment so every number is actually loadable (v1 rule, kept).
import type { ExerciseSnapshot, Settings, WarmupStep } from './types';
import { DEFAULT_WARMUP_SCHEME } from './types';

/** Increment for one exercise: per-exercise override, else the settings default. */
export function incrementFor(ex: Pick<ExerciseSnapshot, 'loadType' | 'increment'>, settings: Settings): number {
  if (typeof ex.increment === 'number' && ex.increment > 0) return ex.increment;
  if (ex.loadType === 'bodyweight') return 0;
  return settings.increments[ex.loadType];
}

export function roundToIncrement(load: number, inc: number, mode: 'nearest' | 'down' = 'nearest'): number {
  if (!(inc > 0)) return +load.toFixed(2);
  const q = load / inc;
  const r = mode === 'down' ? Math.floor(q + 1e-9) : Math.round(q);
  return +(r * inc).toFixed(2);
}

export interface WarmupPlan { pct: number; reps: number; load: number }

export function warmupPlan(
  ex: Pick<ExerciseSnapshot, 'loadType' | 'increment' | 'warmupScheme'>,
  workingLoad: number,
  settings: Settings,
): WarmupPlan[] {
  const scheme: readonly WarmupStep[] = ex.warmupScheme?.length ? ex.warmupScheme : DEFAULT_WARMUP_SCHEME;
  if (ex.loadType === 'bodyweight') return scheme.map(s => ({ pct: s.pct, reps: s.reps, load: 0 }));
  const inc = incrementFor(ex, settings);
  // A stack machine can't go below one increment; a plate side can be empty (0).
  const floor = ex.loadType === 'stack' ? inc : 0;
  return scheme.map(s => ({
    pct: s.pct,
    reps: s.reps,
    load: workingLoad > 0 ? Math.max(floor, roundToIncrement(workingLoad * s.pct, inc)) : 0,
  }));
}
