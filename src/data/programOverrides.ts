// Per-exercise progression overrides edited in-app (ADR-13). They live on the
// program's exercise (same fields as v8 JSON) so export round-trips them, and
// are pushed into any unfinished session's snapshot so the open card reacts.
import type { Program, Session } from '@/domain/types';

export interface Overrides { increment?: number | null; targetRir?: number | null; confirmTwice?: boolean | null }

/** null clears the override (falls back to settings defaults). */
export function applyOverridesToProgram(p: Program, exerciseId: string, o: Overrides): Program {
  const days = { ...p.days };
  let changed = false;
  for (const [k, day] of Object.entries(days)) {
    if (!day) continue;
    const idx = day.exercises.findIndex(e => e.id === exerciseId);
    if (idx === -1) continue;
    const ex = { ...day.exercises[idx]! };
    if (o.increment !== undefined) { if (o.increment === null) delete ex.increment; else ex.increment = o.increment; }
    if (o.targetRir !== undefined) { if (o.targetRir === null) delete ex.targetRir; else ex.targetRir = o.targetRir; }
    if (o.confirmTwice !== undefined) { if (o.confirmTwice === null || o.confirmTwice === false) delete ex.confirmTwice; else ex.confirmTwice = true; }
    const exercises = day.exercises.slice();
    exercises[idx] = ex;
    days[k as keyof typeof days] = { ...day, exercises };
    changed = true;
  }
  return changed ? { ...p, days } : p;
}

export function applyOverridesToSession(s: Session, exerciseId: string, o: Overrides): Session {
  if (s.finishedAt) return s;
  let changed = false;
  const exercises = s.exercises.map(e => {
    if (e.exerciseId !== exerciseId) return e;
    const snap = { ...e.snapshot };
    if (o.increment !== undefined) { if (o.increment === null) delete snap.increment; else snap.increment = o.increment; }
    if (o.targetRir !== undefined && !s.deload) { if (o.targetRir === null) delete snap.targetRir; else snap.targetRir = o.targetRir; }
    if (o.confirmTwice !== undefined) { if (!o.confirmTwice) delete snap.confirmTwice; else snap.confirmTwice = true; }
    changed = true;
    return { ...e, snapshot: snap };
  });
  return changed ? { ...s, exercises } : s;
}
