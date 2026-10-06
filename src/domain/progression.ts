// Double progression engine (ADR-13).
//
// Rule: if EVERY working set of the last non-deload session reached repsMax at
// RIR <= targetRir (and none failed), suggest load + increment. Otherwise hold
// the load and push reps toward the top of the range.
//
// Safety guards (ported from v1 logic.js, run first):
//   any failed set                       -> -7.5% load, rounded down to increment
//   majority of sets below repsMin       -> -7.5% load ("too heavy for the range")
//   a set 1-2 reps short of repsMin @RIR0 -> hold ("close, fight for repsMin")
//
// Bodyweight: no load to change; progress reps, hold on a fail.
// confirmTwice (v8): the bump needs two consecutive qualifying sessions.
// Deload sessions are never evidence (filtered by the caller via `deload`).
import type { ExerciseHistoryEntry, ExerciseSnapshot, Settings, Suggestion } from './types';
import { incrementFor, roundToIncrement } from './warmup';

export function targetRirFor(ex: Pick<ExerciseSnapshot, 'targetRir'>, settings: Settings): number {
  return typeof ex.targetRir === 'number' ? ex.targetRir : settings.targetRir;
}

export function loadUnit(loadType: ExerciseSnapshot['loadType']): string {
  return loadType === 'plate' ? 'kg/side' : loadType === 'dumbbell' ? 'kg/hand' : 'kg';
}

export function formatLoad(load: number | null, loadType: ExerciseSnapshot['loadType']): string {
  if (loadType === 'bodyweight') return 'BW';
  if (load == null) return '—';
  return `${load} ${loadUnit(loadType)}`;
}

/** Heaviest working set of an entry (back-off sets don't drag the anchor down). */
export function topLoad(entry: ExerciseHistoryEntry): number {
  return entry.sets.reduce((m, s) => Math.max(m, s.load), 0);
}

export function topSet(entry: ExerciseHistoryEntry) {
  return entry.sets.reduce<ExerciseHistoryEntry['sets'][number] | null>((best, s) => {
    if (!best) return s;
    if (s.load > best.load) return s;
    if (s.load === best.load && s.reps > best.reps) return s;
    return best;
  }, null);
}

/** True when the session qualifies for a load increase under double progression. */
export function sessionQualifies(entry: ExerciseHistoryEntry, targetRir: number): boolean {
  const sets = entry.sets;
  if (!sets.length) return false;
  const target = entry.snapshot.sets;
  if (sets.length < target) return false;   // skipped sets are not progress
  return sets.every(s => !s.failed && s.reps >= entry.snapshot.repsMax && (s.rir ?? 99) <= targetRir);
}

export function suggestNext(
  history: ExerciseHistoryEntry[],      // oldest first, deload sessions excluded
  ex: ExerciseSnapshot,
  settings: Settings,
): Suggestion {
  const targetRir = targetRirFor(ex, settings);
  const inc = incrementFor(ex, settings);
  const unit = loadUnit(ex.loadType);
  const isBw = ex.loadType === 'bodyweight';
  const evidence = history.filter(h => !h.deload && h.sets.length > 0);

  if (!evidence.length) {
    return {
      action: 'start', load: null, targetReps: ex.repsMin,
      message: isBw ? 'First time — aim for the bottom of the range.' : 'First time — start light and find a working weight.',
      reasoning: `No logged sessions yet. Pick a load you can do ${ex.repsMin} clean reps with at about RIR ${targetRir}. Progression starts after this session.`,
    };
  }

  const last = evidence[evidence.length - 1]!;
  const prev = evidence.length >= 2 ? evidence[evidence.length - 2] : null;
  const lastLoad = topLoad(last);
  const lastLoadFmt = formatLoad(lastLoad, ex.loadType);
  const anyFail = last.sets.some(s => s.failed);
  const belowMin = last.sets.filter(s => s.reps < ex.repsMin);
  const lastQualifies = sessionQualifies(last, targetRir);
  const prevQualifies = prev ? sessionQualifies(prev, targetRir) : false;

  // Guard 1: a failed set.
  if (anyFail) {
    if (isBw) {
      return {
        action: 'hold', load: 0, targetReps: ex.repsMin,
        message: 'Same movement — a set broke down last time. Clean reps first.',
        reasoning: 'One or more sets failed. There is no load to drop on a bodyweight movement, so rebuild clean reps at the bottom of the range before chasing more.',
      };
    }
    const next = roundToIncrement(lastLoad * 0.925, inc, 'down');
    return {
      action: 'deload', load: next, targetReps: ex.repsMin,
      message: `Drop to ${next} ${unit} — a set failed last time.`,
      reasoning: `One or more sets failed at ${lastLoadFmt}. A −7.5% drop (to ${next} ${unit}, rounded down to the ${inc} ${unit} increment) lets you rebuild clean reps before working back up.`,
    };
  }

  // Guard 2: load ahead of the rep range.
  if (!isBw && belowMin.length * 2 > last.sets.length) {
    const next = roundToIncrement(lastLoad * 0.925, inc, 'down');
    return {
      action: 'deload', load: next, targetReps: ex.repsMin,
      message: `Drop to ${next} ${unit} — too heavy for the ${ex.repsMin}–${ex.repsMax} range.`,
      reasoning: `${belowMin.length} of ${last.sets.length} sets finished below ${ex.repsMin} reps at ${lastLoadFmt}. A −7.5% drop puts you back where in-range reps are possible.`,
    };
  }

  // Guard 3: close to the floor at RIR 0.
  if (!isBw && belowMin.some(s => (s.rir ?? 99) === 0 && ex.repsMin - s.reps <= 2)) {
    return {
      action: 'hold', load: lastLoad, targetReps: ex.repsMin,
      message: `Keep ${lastLoadFmt}. Close — fight for ${ex.repsMin} reps.`,
      reasoning: `A set stopped 1–2 reps short of the ${ex.repsMin}-rep floor at RIR 0. Hold the load and get every set to ${ex.repsMin}+ before anything changes.`,
    };
  }

  // Bodyweight: reps only.
  if (isBw) {
    const top = topSet(last);
    const minReps = Math.min(...last.sets.map(s => s.reps));
    if (lastQualifies) {
      return {
        action: 'addReps', load: 0, targetReps: Math.min(ex.repsMax + 1, (top?.reps ?? ex.repsMax) + 1),
        message: `All sets hit ${ex.repsMax} at RIR ≤ ${targetRir}. Add a rep per set, or add load if you can.`,
        reasoning: 'Every set reached the top of the range at or under the target RIR. On bodyweight the next step is more reps per set, or external load if the movement allows it.',
      };
    }
    return {
      action: 'addReps', load: 0, targetReps: Math.min(ex.repsMax, minReps + 1),
      message: `Same movement. Push for +1 rep on your weakest set (last: ${last.sets.map(s => s.reps).join(', ')}).`,
      reasoning: `Reps-only progression. Last session: ${last.sets.map(s => `${s.reps} @ RIR ${s.rir ?? '?'}`).join(', ')}. Aim to lift the lowest set by one.`,
    };
  }

  // Double progression.
  const needsConfirm = !!ex.confirmTwice;
  if (lastQualifies && (!needsConfirm || prevQualifies)) {
    const next = roundToIncrement(lastLoad + inc, inc);
    return {
      action: 'progress', load: next, targetReps: ex.repsMin,
      message: `Go to ${next} ${unit} — all sets hit ${ex.repsMax} at RIR ≤ ${targetRir}.`,
      reasoning: `Double progression: every working set reached ${ex.repsMax} reps at or under RIR ${targetRir} at ${lastLoadFmt}${needsConfirm ? ' two sessions in a row' : ''}. Add one increment (${inc} ${unit}) and work the reps back up from ${ex.repsMin}.`,
    };
  }
  if (lastQualifies && needsConfirm) {
    return {
      action: 'hold', load: lastLoad, targetReps: ex.repsMax,
      message: `Match ${lastLoadFmt} once more — a second clean session earns the bump.`,
      reasoning: `This exercise is set to confirm twice. Last session qualified; repeat ${ex.repsMax} reps at RIR ≤ ${targetRir} on every set and next time the load goes up.`,
    };
  }
  const minReps = Math.min(...last.sets.map(s => s.reps));
  const target = Math.min(ex.repsMax, minReps + 1);
  const rirs = last.sets.map(s => s.rir ?? 0);
  const tooHard = rirs.every(r => r === 0) && minReps < ex.repsMax;
  return {
    action: 'hold', load: lastLoad, targetReps: target,
    message: tooHard
      ? `Keep ${lastLoadFmt}. Every set was RIR 0 — own the weight before adding reps.`
      : `Keep ${lastLoadFmt}. Push for ${target}+ reps on every set (last: ${last.sets.map(s => s.reps).join(', ')}).`,
    reasoning: `Double progression: the load goes up only when every set hits ${ex.repsMax} at RIR ≤ ${targetRir}. Last session: ${last.sets.map(s => `${s.reps} @ RIR ${s.rir ?? '?'}`).join(', ')} at ${lastLoadFmt}. Add reps first.`,
  };
}
