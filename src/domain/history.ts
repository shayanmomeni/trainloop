// Build the progression engine's input from sessions (ADR-10: no history cache).
import type { ExerciseHistoryEntry, Session } from './types';
import { workingSets } from './volume';

/** All entries for every exercise, oldest first, keyed by exerciseId. */
export function historyByExercise(sessions: Session[]): Map<string, ExerciseHistoryEntry[]> {
  const map = new Map<string, ExerciseHistoryEntry[]>();
  const sorted = sessions.slice().sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
  for (const s of sorted) {
    for (const ex of s.exercises) {
      const sets = workingSets(ex.sets);
      if (!sets.length) continue;
      const list = map.get(ex.exerciseId) ?? [];
      list.push({ sessionId: s.id, date: s.date, deload: s.deload, snapshot: ex.snapshot, sets });
      map.set(ex.exerciseId, list);
    }
  }
  return map;
}

/** Entries for one exercise, excluding `excludeSessionId` (the session being logged). */
export function historyFor(sessions: Session[], exerciseId: string, excludeSessionId?: string): ExerciseHistoryEntry[] {
  return (historyByExercise(sessions).get(exerciseId) ?? []).filter(h => h.sessionId !== excludeSessionId);
}
