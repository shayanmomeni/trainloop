// Volume, hard sets, tonnage and PR detection over sessions.
import type { ExerciseHistoryEntry, MuscleGroup, Session, SetLog } from './types';
import { weekStartOf, shiftISO } from './dates';

export const HARD_SET_RIR_MAX = 3;

export function workingSets(sets: SetLog[]): SetLog[] {
  return sets.filter(s => s.kind === 'working');
}

export function isHardSet(s: SetLog): boolean {
  return s.kind === 'working' && (s.failed || (s.rir ?? 99) <= HARD_SET_RIR_MAX);
}

export function tonnage(sets: SetLog[]): number {
  return workingSets(sets).reduce((sum, s) => sum + s.load * s.reps, 0);
}

/** Hard sets per muscle group across sessions. A superset B counts normally. */
export function hardSetsPerMuscle(sessions: Session[]): Record<MuscleGroup, number> {
  const out = {} as Record<MuscleGroup, number>;
  for (const s of sessions) {
    for (const ex of s.exercises) {
      const n = ex.sets.filter(isHardSet).length;
      if (!n) continue;
      for (const m of ex.snapshot.muscles) out[m] = (out[m] ?? 0) + n;
    }
  }
  return out;
}

export function sessionsInWeek(sessions: Session[], weekStart: string): Session[] {
  const end = shiftISO(weekStart, 6);
  return sessions.filter(s => s.date >= weekStart && s.date <= end);
}

export function sessionsInWeekOf(sessions: Session[], date: string): Session[] {
  return sessionsInWeek(sessions, weekStartOf(date));
}

export function totalWorkingSets(s: Session): number {
  return s.exercises.reduce((n, ex) => n + workingSets(ex.sets).length, 0);
}

/** Best working set by load, then reps. */
export function bestSet(sets: SetLog[]): SetLog | null {
  return workingSets(sets).reduce<SetLog | null>((b, s) => {
    if (!b) return s;
    if (s.load > b.load) return s;
    if (s.load === b.load && s.reps > b.reps) return s;
    return b;
  }, null);
}

/** Epley estimated 1RM, used only to compare PRs across rep counts. */
export function e1rm(s: SetLog): number {
  return s.load * (1 + s.reps / 30);
}

export interface PR { exerciseId: string; name: string; set: SetLog; kind: 'load' | 'reps' | 'e1rm' }

/** PRs in `session` compared with `history` (all prior entries of the same exercise). */
export function detectPRs(session: Session, historyByExercise: Map<string, ExerciseHistoryEntry[]>): PR[] {
  const prs: PR[] = [];
  for (const ex of session.exercises) {
    const best = bestSet(ex.sets);
    if (!best) continue;
    const prior = (historyByExercise.get(ex.exerciseId) ?? []).filter(h => h.sessionId !== session.id);
    const priorSets = prior.flatMap(h => h.sets);
    if (!priorSets.length) continue;
    const priorMaxLoad = Math.max(...priorSets.map(s => s.load));
    const priorMaxE1 = Math.max(...priorSets.map(e1rm));
    if (ex.snapshot.loadType === 'bodyweight') {
      const priorMaxReps = Math.max(...priorSets.map(s => s.reps));
      if (best.reps > priorMaxReps) prs.push({ exerciseId: ex.exerciseId, name: ex.snapshot.name, set: best, kind: 'reps' });
      continue;
    }
    if (best.load > priorMaxLoad) prs.push({ exerciseId: ex.exerciseId, name: ex.snapshot.name, set: best, kind: 'load' });
    else if (e1rm(best) > priorMaxE1 + 1e-9) prs.push({ exerciseId: ex.exerciseId, name: ex.snapshot.name, set: best, kind: 'e1rm' });
  }
  return prs;
}

/** 7-day rolling average of a date→value series ending at `endDate` (inclusive). */
export function rollingAverage(points: { date: string; value: number }[], endDate: string, days = 7): number | null {
  const start = shiftISO(endDate, -(days - 1));
  const inWin = points.filter(p => p.date >= start && p.date <= endDate);
  if (!inWin.length) return null;
  return +(inWin.reduce((s, p) => s + p.value, 0) / inWin.length).toFixed(2);
}
