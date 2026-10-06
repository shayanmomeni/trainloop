// Pure session operations. Every function returns a new Session; the screen
// passes the result to store.saveSession. Nothing here touches React or IDB.
import type {
  DayKey, Exercise, ExerciseSnapshot, LoadType, MuscleGroup, Program, Session, SessionExercise, SessionNotes, SetLog, Settings, WatchData,
} from '@/domain/types';
import { SCHEMA_VERSION } from '@/domain/types';
import { deloadSets, deloadTargetRir } from '@/domain/deload';
import { targetRirFor, sessionQualifies, suggestNext } from '@/domain/progression';
import { historyByExercise } from '@/domain/history';
import { detectPRs, workingSets, type PR } from '@/domain/volume';
import { guessMuscles } from '@/domain/muscles';
import { parseISODate } from '@/domain/dates';

export const EMPTY_NOTES: SessionNotes = { text: '', pain: '', sleep: null, energy: null };

export function newId(prefix: string): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rnd}`;
}

export function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'custom';
}

/** Snapshot an exercise definition, applying deload adjustments (ADR-15). */
export function snapshotFor(ex: Exercise, deload: boolean, settings: Settings): ExerciseSnapshot {
  const { extra: _e, ...snap } = ex;
  if (!deload) return snap;
  return { ...snap, sets: deloadSets(snap.sets), targetRir: deloadTargetRir(targetRirFor(snap, settings)) };
}

export function createSession(program: Program, dayKey: DayKey, date: string, settings: Settings, now: number): Session {
  const day = program.days[dayKey];
  if (!day) throw new Error(`${program.name} has no ${dayKey}`);
  const deload = settings.deload.active;
  const exercises: SessionExercise[] = day.exercises.map(ex => ({
    exerciseId: ex.id, snapshot: snapshotFor(ex, deload, settings), status: 'planned', sets: [],
  }));
  return {
    id: newId('ses'), schemaVersion: SCHEMA_VERSION, date, programId: program.id, dayKey,
    dayLabel: day.label, dayTitle: day.title, startedAt: now, finishedAt: null, deload,
    notes: { ...EMPTY_NOTES }, exercises, exerciseIds: exercises.map(e => e.exerciseId),
    restEndsAt: null, restForExerciseId: null,
  };
}

export function findSession(sessions: Session[], date: string, dayKey: DayKey): Session | null {
  return sessions.find(s => s.date === date && s.dayKey === dayKey) ?? null;
}

export function sessionsOn(sessions: Session[], date: string): Session[] {
  return sessions.filter(s => s.date === date);
}

export function workingCount(se: SessionExercise): number { return workingSets(se.sets).length; }
export function isDone(se: SessionExercise): boolean { return se.status === 'skipped' || workingCount(se) >= se.snapshot.sets; }

export function progress(s: Session): { done: number; target: number } {
  let done = 0, target = 0;
  for (const e of s.exercises) {
    if (e.status === 'skipped') continue;
    target += e.snapshot.sets;
    done += Math.min(workingCount(e), e.snapshot.sets) + Math.max(0, workingCount(e) - e.snapshot.sets);
  }
  return { done, target };
}

export function nextIncompleteId(s: Session, after?: string): string | null {
  const start = after ? s.exercises.findIndex(e => e.exerciseId === after) + 1 : 0;
  for (let i = start; i < s.exercises.length; i++) {
    const e = s.exercises[i]!;
    if (!isDone(e)) return e.exerciseId;
  }
  return null;
}

function mapEx(s: Session, exerciseId: string, f: (e: SessionExercise) => SessionExercise): Session {
  const exercises = s.exercises.map(e => (e.exerciseId === exerciseId ? f(e) : e));
  return { ...s, exercises, exerciseIds: Array.from(new Set(exercises.map(e => e.exerciseId))) };
}

export function withSetLogged(s: Session, exerciseId: string, set: SetLog): Session {
  return mapEx(s, exerciseId, e => ({ ...e, status: e.status === 'planned' || e.status === 'skipped' ? 'done' : e.status, sets: [...e.sets, set] }));
}

export function withSetUpdated(s: Session, exerciseId: string, index: number, set: SetLog): Session {
  return mapEx(s, exerciseId, e => ({ ...e, sets: e.sets.map((x, i) => (i === index ? set : x)) }));
}

export function withSetRemoved(s: Session, exerciseId: string, index: number): Session {
  return mapEx(s, exerciseId, e => {
    const sets = e.sets.filter((_x, i) => i !== index);
    const status = sets.length === 0 && e.status === 'done' ? 'planned' : e.status;
    return { ...e, sets, status };
  });
}

export function withSkipped(s: Session, exerciseId: string, skipped: boolean): Session {
  return mapEx(s, exerciseId, e => ({ ...e, status: skipped ? 'skipped' : (e.sets.length ? (e.swappedFrom ? 'swapped' : 'done') : (e.swappedFrom ? 'swapped' : 'planned')) }));
}

export interface CustomDef { name: string; loadType: LoadType; muscles: MuscleGroup[]; sets?: number; repsMin?: number; repsMax?: number; restSec?: number; notes?: string }

function customId(s: Session, name: string): string {
  const base = `custom:${slugify(name)}`;
  let id = base, n = 2;
  while (s.exercises.some(e => e.exerciseId === id)) id = `${base}-${n++}`;
  return id;
}

/** One-off swap: keeps sets/reps/rest from the original, logs it as a swap. */
export function withSwap(s: Session, exerciseId: string, def: CustomDef): Session {
  const orig = s.exercises.find(e => e.exerciseId === exerciseId);
  if (!orig) return s;
  const base = orig.swappedFrom ?? orig.snapshot;
  const id = customId(s, def.name);
  const snapshot: ExerciseSnapshot = {
    ...base, id, code: 'SWAP', name: def.name, loadType: def.loadType,
    muscles: def.muscles.length ? def.muscles : guessMuscles(def.name), musclesGuessed: !def.muscles.length,
    superset: base.superset, supersetRole: base.supersetRole, notes: def.notes ?? base.notes,
  };
  const exercises = s.exercises.map(e => (e.exerciseId === exerciseId
    ? { ...e, exerciseId: id, snapshot, status: 'swapped' as const, swappedFrom: base, sets: e.sets.length ? e.sets : [] }
    : e));
  return { ...s, exercises, exerciseIds: Array.from(new Set(exercises.map(e => e.exerciseId))) };
}

export function withSwapUndone(s: Session, exerciseId: string): Session {
  const cur = s.exercises.find(e => e.exerciseId === exerciseId);
  if (!cur?.swappedFrom) return s;
  const snapshot = cur.swappedFrom;
  const exercises = s.exercises.map(e => (e.exerciseId === exerciseId
    ? { exerciseId: snapshot.id, snapshot, status: (e.sets.length ? 'done' : 'planned') as SessionExercise['status'], sets: e.sets }
    : e));
  return { ...s, exercises, exerciseIds: Array.from(new Set(exercises.map(e => e.exerciseId))) };
}

export function withAdded(s: Session, def: CustomDef): Session {
  const id = customId(s, def.name);
  const snapshot: ExerciseSnapshot = {
    id, code: 'ADD', name: def.name, sets: def.sets ?? 3, repsMin: def.repsMin ?? 8, repsMax: def.repsMax ?? 12,
    rest: `${def.restSec ?? 90}s`, restSec: def.restSec ?? 90, loadType: def.loadType, warmup: false, notes: def.notes ?? '',
    muscles: def.muscles.length ? def.muscles : guessMuscles(def.name), musclesGuessed: !def.muscles.length, superset: null, supersetRole: null,
  };
  const exercises = [...s.exercises, { exerciseId: id, snapshot, status: 'planned' as const, addedInSession: true, sets: [] }];
  return { ...s, exercises, exerciseIds: Array.from(new Set(exercises.map(e => e.exerciseId))) };
}

export function withRemoved(s: Session, exerciseId: string): Session {
  const exercises = s.exercises.filter(e => e.exerciseId !== exerciseId);
  return { ...s, exercises, exerciseIds: Array.from(new Set(exercises.map(e => e.exerciseId))) };
}

export function withRest(s: Session, exerciseId: string, sec: number, now: number): Session {
  return { ...s, restEndsAt: sec > 0 ? now + sec * 1000 : null, restForExerciseId: sec > 0 ? exerciseId : null };
}
export function withRestCleared(s: Session): Session { return { ...s, restEndsAt: null, restForExerciseId: null }; }

export function withFinished(s: Session, now: number, notes: SessionNotes, watch?: WatchData): Session {
  return { ...s, finishedAt: now, notes, ...(watch ? { watch } : {}), restEndsAt: null, restForExerciseId: null };
}
export function withReopened(s: Session): Session { return { ...s, finishedAt: null }; }

export function durationMin(s: Session, now: number): number {
  const end = s.finishedAt ?? now;
  return Math.max(0, Math.round((end - s.startedAt) / 60000));
}

/** startedAt for a backfilled (non-today) session: 18:00 local on that date. */
export function backfillStart(date: string): number {
  return parseISODate(date).getTime() + 18 * 3600 * 1000;
}

export interface Summary {
  totalSets: number; warmups: number; durationMin: number; prs: PR[];
  progressed: { name: string; nextLoad: number | null; message: string }[];
  skipped: string[]; swapped: { from: string; to: string }[]; added: string[];
}

export function summarize(s: Session, allSessions: Session[], settings: Settings, now: number): Summary {
  const others = allSessions.filter(x => x.id !== s.id);
  const hist = historyByExercise([...others, s]);
  const prs = detectPRs(s, hist);
  const progressed: Summary['progressed'] = [];
  for (const e of s.exercises) {
    const ws = workingSets(e.sets);
    if (!ws.length) continue;
    const entry = { sessionId: s.id, date: s.date, deload: s.deload, snapshot: e.snapshot, sets: ws };
    if (!s.deload && sessionQualifies(entry, targetRirFor(e.snapshot, settings))) {
      const sug = suggestNext([...(historyByExercise(others).get(e.exerciseId) ?? []), entry], e.snapshot, settings);
      progressed.push({ name: e.snapshot.name, nextLoad: sug.load, message: sug.message });
    }
  }
  return {
    totalSets: s.exercises.reduce((n, e) => n + workingCount(e), 0),
    warmups: s.exercises.reduce((n, e) => n + e.sets.filter(x => x.kind === 'warmup').length, 0),
    durationMin: durationMin(s, now),
    prs, progressed,
    skipped: s.exercises.filter(e => e.status === 'skipped').map(e => e.snapshot.name),
    swapped: s.exercises.filter(e => e.swappedFrom).map(e => ({ from: e.swappedFrom!.name, to: e.snapshot.name })),
    added: s.exercises.filter(e => e.addedInSession).map(e => e.snapshot.name),
  };
}
