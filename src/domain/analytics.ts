// History & analytics over sessions (slice 7). Pure.
import type { CardioLog, ExerciseHistoryEntry, ExerciseSnapshot, MuscleGroup, Program, Session, SetLog } from './types';
import { historyByExercise } from './history';
import { bestSet, e1rm, hardSetsPerMuscle, isHardSet, sessionsInWeek, tonnage, workingSets } from './volume';
import { shiftISO } from './dates';

export interface ExerciseIndexEntry {
  exerciseId: string;
  name: string;
  code: string;
  loadType: ExerciseSnapshot['loadType'];
  muscles: MuscleGroup[];
  lastDate: string;
  sessions: number;
  bestEver: SetLog | null;      // by load then reps (reps for bodyweight)
  entries: ExerciseHistoryEntry[];   // oldest first
}

/** Every exercise that has at least one working set, newest first. Name/code come from the latest snapshot. */
export function exerciseIndex(sessions: Session[]): ExerciseIndexEntry[] {
  const out: ExerciseIndexEntry[] = [];
  for (const [exerciseId, entries] of historyByExercise(sessions)) {
    const latest = entries[entries.length - 1]!;
    const all = entries.flatMap(e => e.sets);
    out.push({
      exerciseId, name: latest.snapshot.name, code: latest.snapshot.code, loadType: latest.snapshot.loadType,
      muscles: latest.snapshot.muscles, lastDate: latest.date, sessions: entries.length, bestEver: bestSet(all), entries,
    });
  }
  return out.sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name));
}

export interface SeriesPoint { x: string; y: number; label: string }

/** Best set per session: load for weighted (reps for bodyweight). */
export function bestSetSeries(entries: ExerciseHistoryEntry[]): SeriesPoint[] {
  return entries.map(e => {
    const b = bestSet(e.sets);
    const bw = e.snapshot.loadType === 'bodyweight';
    return { x: e.date, y: b ? (bw ? b.reps : b.load) : 0, label: b ? (bw ? `${b.reps} reps` : `${b.load} × ${b.reps}`) : '—' };
  });
}

/** Estimated 1RM of the best set per session (weighted only). */
export function e1rmSeries(entries: ExerciseHistoryEntry[]): SeriesPoint[] {
  return entries.map(e => {
    const top = e.sets.reduce<SetLog | null>((m, s) => (!m || e1rm(s) > e1rm(m) ? s : m), null);
    return { x: e.date, y: top ? +e1rm(top).toFixed(1) : 0, label: top ? `${top.load} × ${top.reps}` : '—' };
  });
}

/** Volume load (Σ load × reps over working sets) per session; total reps for bodyweight. */
export function volumeSeries(entries: ExerciseHistoryEntry[]): SeriesPoint[] {
  return entries.map(e => {
    const bw = e.snapshot.loadType === 'bodyweight';
    const y = bw ? e.sets.reduce((n, s) => n + s.reps, 0) : tonnage(e.sets);
    return { x: e.date, y, label: bw ? `${y} reps` : `${y} kg` };
  });
}

/** Planned weekly sets per muscle from a program (every day's sets × its muscles). */
export function plannedSetsPerMuscle(program: Program | null): Partial<Record<MuscleGroup, number>> {
  const out: Partial<Record<MuscleGroup, number>> = {};
  if (!program) return out;
  for (const day of Object.values(program.days)) {
    for (const ex of day?.exercises ?? []) for (const m of ex.muscles) out[m] = (out[m] ?? 0) + ex.sets;
  }
  return out;
}

export interface WeekSummary {
  weekStart: string;
  weekEnd: string;
  sessions: Session[];           // finished or not, in the week, by date
  workingSets: number;
  hardSets: number;
  durationMin: number;           // sum of watch.durationMin or finished−started
  hardPerMuscle: Record<MuscleGroup, number>;
  cardioMinutes: number;
}

export function weekSummary(sessions: Session[], weekStart: string, cardio: CardioLog[] = [], now = Date.now()): WeekSummary {
  const inWeek = sessionsInWeek(sessions, weekStart).sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
  const weekEnd = shiftISO(weekStart, 6);
  let working = 0, hard = 0, dur = 0;
  for (const s of inWeek) {
    for (const e of s.exercises) { working += workingSets(e.sets).length; hard += e.sets.filter(isHardSet).length; }
    dur += s.watch?.durationMin ?? Math.max(0, Math.round(((s.finishedAt ?? now) - s.startedAt) / 60000));
  }
  return {
    weekStart, weekEnd, sessions: inWeek, workingSets: working, hardSets: hard, durationMin: dur,
    hardPerMuscle: hardSetsPerMuscle(inWeek),
    cardioMinutes: cardio.filter(c => c.date >= weekStart && c.date <= weekEnd).reduce((n, c) => n + c.minutes, 0),
  };
}
