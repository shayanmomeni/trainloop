// Progression algorithm. Edit this file to change suggestion rules.
// NOTE (Phase 1): this is the original v1 logic, ported unchanged.
// Phase 2 will rewrite it to match the spec rules (EASY → +inc, GOOD → +1 rep,
// LIMIT → hold, FAIL → −7.5% deload). EASY rule = every set must be easy.
;(() => {
  window.TL = window.TL || {};
  const { formatWeight } = window.TL.utils;

  function suggestNext(history, exercise) {
    if (!history || !history.length) return { action: 'start', message: 'First time — start light and feel it out', weight: null };
    const last = history[history.length - 1];
    if (!last.sets || !last.sets.length) return { action: 'start', message: 'First time', weight: null };
    const all = last.sets.every(s => s && s.reps >= exercise.repsMax && (s.effort === 'good' || s.effort === 'limit'));
    const anyFail = last.sets.some(s => s && s.effort === 'failed');
    const allEasy = last.sets.every(s => s && s.effort === 'easy');
    const firstSet = last.sets[0];
    const lastWeight = firstSet?.weight ?? 0;
    if (anyFail) return { action: 'hold', weight: lastWeight, message: `Same weight (${formatWeight(firstSet, exercise.loadType)}). Focus on clean reps.` };
    if (all || allEasy) {
      const inc = exercise.loadType === 'plate' ? 1.25 : 2.5;
      const next = +(lastWeight + inc).toFixed(2);
      const unit = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';
      return { action: 'progress', weight: next, message: `Try ${next}${unit} — you hit top range cleanly` };
    }
    return { action: 'hold', weight: lastWeight, message: `Same weight (${formatWeight(firstSet, exercise.loadType)}). Push for ${exercise.repsMax} reps every set.` };
  }

  window.TL.logic = { suggestNext };
})();
