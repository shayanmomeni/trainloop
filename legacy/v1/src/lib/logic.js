// Progression algorithm. Edit this file to change suggestion rules.
//
// Inputs:
//   history    — array of past session entries for this exercise, oldest first.
//                Each entry: { date, sets: [{ weight, reps, effort }, ...] }
//   exercise   — exercise definition from programs.js. Optional field:
//                  progressionMode: 'linear' | 'reps_first' | 'hold' | 'auto'
//                Default: 'reps_first' (conservative). 'hold' for bodyweight.
//   context    — { phase: 'cut' | 'maintenance' | 'bulk' | 'recomp' | 'strength' | 'hypertrophy' }
//                phase defaults to 'cut' when omitted.
//
// Modes:
//   hold        — never bump weight. Only nudge reps.
//   linear      — bump weight after any CLEAN session (every set EASY, or
//                 every set GOOD at top of rep range).
//   reps_first  — conservative: bump weight only after TWO consecutive clean
//                 sessions. The first clean session earns a "match it again" hold.
//   auto        — resolves via phase:
//                   bulk / strength / hypertrophy → linear
//                   cut / maintenance / recomp    → reps_first
//
// FAIL safety: any FAIL in the last session forces a −7.5% deload in
// weighted modes, regardless of phase. Form integrity beats progression.
// In hold mode / bodyweight there is no working weight to drop, so FAIL
// holds the load with form-first advice instead of suggesting "0kg".
//
// Range floor: a session only counts as CLEAN if every set also reached
// repsMin — easy reps below the range floor are not progression evidence.
// Below-range safety (weighted modes, after the FAIL check):
//   majority of sets below repsMin            → −7.5% deload ("too heavy
//                                               for the rep range")
//   a set 1-2 reps short of repsMin at LIMIT  → hold ("close — fight for
//                                               repsMin")
//
// Returns:
//   {
//     action:    'start' | 'hold' | 'progress' | 'deload',
//     weight,
//     message,    short text for the card
//     reasoning,  longer explanation surfaced by the ⓘ button
//     mode,       resolved mode used (post-auto resolution)
//     phase,      phase context used
//   }
;(() => {
  window.TL = window.TL || {};
  const { formatWeight } = window.TL.utils;

  function loadIncrement(loadType) {
    return loadType === 'plate' ? 1.25 : 2.5;
  }

  function loadUnit(loadType) {
    return loadType === 'plate'    ? 'kg/side'
         : loadType === 'dumbbell' ? 'kg/hand'
         :                            'kg';
  }

  function autoModeForPhase(phase) {
    if (phase === 'bulk' || phase === 'strength' || phase === 'hypertrophy') return 'linear';
    return 'reps_first';
  }

  function resolveMode(exercise, phase) {
    const raw = exercise?.progressionMode
              || (exercise?.loadType === 'bodyweight' ? 'hold' : 'reps_first');
    return raw === 'auto' ? autoModeForPhase(phase) : raw;
  }

  function sessionIsClean(sessionEntry, exercise) {
    const sets = (sessionEntry?.sets || []).filter(Boolean);
    if (!sets.length) return false;
    return sets.every(s =>
      (s.reps ?? 0) >= (exercise.repsMin ?? 0) &&
      (s.effort === 'easy' ||
       (s.effort === 'good' && s.reps >= exercise.repsMax))
    );
  }

  function suggestNext(history, exercise, context = {}) {
    const phase = context.phase || 'cut';
    const mode  = resolveMode(exercise, phase);
    const inc   = loadIncrement(exercise.loadType);
    const unit  = loadUnit(exercise.loadType);

    if (!history || !history.length) {
      return {
        action: 'start', weight: null,
        message: 'First time — start light and feel it out.',
        reasoning: `New exercise, no history. Pick a weight you can do ${exercise.repsMin}-${exercise.repsMax} clean reps with. ${mode} progression resumes after the first session.`,
        mode, phase,
      };
    }

    const last = history[history.length - 1];
    const lastSets = (last?.sets || []).filter(Boolean);
    if (!lastSets.length) {
      return {
        action: 'start', weight: null,
        message: 'First time',
        reasoning: `Most recent entry has no logged sets. ${mode} progression resumes once you log a real session.`,
        mode, phase,
      };
    }

    // Weight anchor: the HEAVIEST working set of the last session, so
    // back-off/drop sets don't drag the suggestion down.
    const lastWeight    = lastSets.reduce((m, s) => Math.max(m, s.weight ?? 0), 0);
    const lastWeightFmt = formatWeight({ weight: lastWeight }, exercise.loadType);
    const lastClean     = sessionIsClean(last, exercise);
    const anyFail       = lastSets.some(s => s.effort === 'failed');
    const allEasy       = lastSets.every(s => s.effort === 'easy');
    const anyLimit      = lastSets.some(s => s.effort === 'limit');

    // 1. Safety net: any FAIL → −7.5% deload in weighted modes. Hold mode /
    // bodyweight has no weight to drop — hold the load, fix form.
    if (anyFail) {
      if (mode === 'hold' || exercise.loadType === 'bodyweight') {
        return {
          action: 'hold', weight: lastWeight,
          message: `Same load — a set broke down last time. Clean reps first.`,
          reasoning: `One or more sets failed last session. There's no working weight to deload on this movement, so keep the same load, cut a rep or two if you must, and rebuild clean form before chasing reps again.`,
          mode, phase,
        };
      }
      const target = lastWeight * 0.925;
      const next   = Math.max(0, Math.floor(target / inc) * inc);
      return {
        action: 'deload',
        weight: +next.toFixed(2),
        message: `Drop to ${next}${unit} — last session had a missed/broken set.`,
        reasoning: `One or more sets failed at ${lastWeightFmt} last session. A −7.5% deload (to ${next}${unit}, rounded down to the nearest ${inc}${unit}) lets you rebuild clean reps before grinding back up.`,
        mode, phase,
      };
    }

    // 2. Mode-specific progression.

    if (mode === 'hold') {
      const msg = anyLimit
        ? `Match last (${lastWeightFmt}). You hit the ceiling.`
        : `Same weight (${lastWeightFmt}). Push for +1 rep per set.`;
      const why = anyLimit
        ? `"Hold" mode keeps the weight pinned. Last session you tapped LIMIT, so match the same effort and try to clean it up.`
        : `"Hold" mode keeps the weight pinned (typical for bodyweight). Target one more clean rep per set than last time.`;
      return { action: 'hold', weight: lastWeight, message: msg, reasoning: why, mode, phase };
    }

    // 2b. Range floor (weighted modes only — hold returned above).
    const repsMin = exercise.repsMin ?? 0;
    const belowMin = lastSets.filter(s => (s.reps ?? 0) < repsMin);
    if (belowMin.length * 2 > lastSets.length) {
      const target = lastWeight * 0.925;
      const next   = Math.max(0, Math.floor(target / inc) * inc);
      return {
        action: 'deload',
        weight: +next.toFixed(2),
        message: `Drop to ${next}${unit} — too heavy for the rep range.`,
        reasoning: `${belowMin.length} of ${lastSets.length} sets finished below the ${repsMin}-rep floor at ${lastWeightFmt}. The weight is ahead of the ${repsMin}-${exercise.repsMax} range — a −7.5% deload (to ${next}${unit}, rounded down to the nearest ${inc}${unit}) puts you back where clean in-range reps are possible.`,
        mode, phase,
      };
    }
    if (belowMin.some(s => s.effort === 'limit' && repsMin - (s.reps ?? 0) <= 2)) {
      return {
        action: 'hold', weight: lastWeight,
        message: `Match last (${lastWeightFmt}). Close — fight for ${repsMin}.`,
        reasoning: `A set stopped 1-2 reps short of the ${repsMin}-rep floor at LIMIT. You're close: keep ${lastWeightFmt} and fight for ${repsMin}+ clean reps before any weight change.`,
        mode, phase,
      };
    }

    if (mode === 'linear') {
      if (lastClean) {
        const next   = +(lastWeight + inc).toFixed(2);
        const driver = allEasy ? 'every set was easy' : 'you cleaned the top reps';
        return {
          action: 'progress',
          weight: next,
          message: `Try ${next}${unit} — ${driver}.`,
          reasoning: `"Linear" mode in ${phase} phase progresses after any clean session — every set EASY, or every set GOOD at the top of the rep range. Last session qualified, so bump to ${next}${unit}.`,
          mode, phase,
        };
      }
      if (anyLimit) {
        return {
          action: 'hold', weight: lastWeight,
          message: `Match last (${lastWeightFmt}). You hit the ceiling.`,
          reasoning: `"Linear" mode: LIMIT means you're at the cap for ${lastWeightFmt}. Match the same effort cleanly before any weight bump.`,
          mode, phase,
        };
      }
      return {
        action: 'hold', weight: lastWeight,
        message: `Same weight (${lastWeightFmt}). Push for +1 rep per set.`,
        reasoning: `"Linear" mode: last session wasn't fully clean (mixed efforts, or sub-top reps). Add a rep per set first.`,
        mode, phase,
      };
    }

    if (mode === 'reps_first') {
      const prev      = history.length >= 2 ? history[history.length - 2] : null;
      const prevClean = prev ? sessionIsClean(prev, exercise) : false;

      if (lastClean && prevClean) {
        const next = +(lastWeight + inc).toFixed(2);
        return {
          action: 'progress',
          weight: next,
          message: `Try ${next}${unit} — second clean session in a row.`,
          reasoning: `"Reps-first" mode in ${phase} phase is conservative: bump weight only after TWO consecutive clean sessions. Both qualified — earn the ${next}${unit}.`,
          mode, phase,
        };
      }
      if (lastClean) {
        const nextIfClean = +(lastWeight + inc).toFixed(2);
        return {
          action: 'hold', weight: lastWeight,
          message: `Match last (${lastWeightFmt}). One more clean session earns the bump.`,
          reasoning: `"Reps-first" mode: last session was clean but the one before wasn't (or doesn't exist yet). Hit ${lastWeightFmt} cleanly one more time and next session bumps to ${nextIfClean}${unit}.`,
          mode, phase,
        };
      }
      if (anyLimit) {
        return {
          action: 'hold', weight: lastWeight,
          message: `Match last (${lastWeightFmt}). You hit the ceiling.`,
          reasoning: `"Reps-first" mode: LIMIT means you're at the cap. Match the same reps cleanly before any bump.`,
          mode, phase,
        };
      }
      return {
        action: 'hold', weight: lastWeight,
        message: `Same weight (${lastWeightFmt}). Push for +1 rep per set.`,
        reasoning: `"Reps-first" mode: last session wasn't clean. Add reps within the target range before adding weight.`,
        mode, phase,
      };
    }

    // Defensive fallback (shouldn't reach if modes stay in the enum).
    return {
      action: 'hold', weight: lastWeight,
      message: `Same weight (${lastWeightFmt}).`,
      reasoning: `Unknown mode "${mode}". Defaulting to hold. Check programs.js progressionMode for this exercise.`,
      mode, phase,
    };
  }

  window.TL.logic = { suggestNext, loadIncrement, loadUnit, resolveMode, sessionIsClean };
})();
