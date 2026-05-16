// Progression algorithm. Edit this file to change suggestion rules.
//
// Rules (spec, EASY = every set is conservative):
//   FAIL  (any set)         → −7.5% deload, snapped down to load increment
//   EASY  (every set easy)  → +increment, same rep target
//   LIMIT (any set at ceil) → hold weight AND reps (you tapped the ceiling)
//   GOOD  (all at top reps) → +increment (cleaned the top of the rep range)
//   GOOD  (default)         → hold weight, push for one more rep per set
//
;(() => {
  window.TL = window.TL || {};
  const { formatWeight } = window.TL.utils;

  function loadIncrement(loadType) {
    return loadType === 'plate' ? 1.25 : 2.5;
  }

  function loadUnit(loadType) {
    return loadType === 'plate' ? 'kg/side'
         : loadType === 'dumbbell' ? 'kg/hand'
         : 'kg';
  }

  function suggestNext(history, exercise) {
    if (!history || !history.length) {
      return { action: 'start', message: 'First time — start light and feel it out', weight: null };
    }
    const last = history[history.length - 1];
    const sets = (last?.sets || []).filter(Boolean);
    if (!sets.length) return { action: 'start', message: 'First time', weight: null };

    const firstSet = sets[0];
    const lastWeight = firstSet?.weight ?? 0;
    const inc = loadIncrement(exercise.loadType);
    const unit = loadUnit(exercise.loadType);

    const anyFail  = sets.some(s => s.effort === 'failed');
    const allEasy  = sets.every(s => s.effort === 'easy');
    const anyLimit = sets.some(s => s.effort === 'limit');
    const allHitTopWithGood =
      sets.length === exercise.sets &&
      sets.every(s => s.reps >= exercise.repsMax && s.effort === 'good');

    if (anyFail) {
      const target = lastWeight * 0.925;                 // −7.5% deload
      const next = Math.max(0, Math.floor(target / inc) * inc);
      return {
        action: 'deload',
        weight: +next.toFixed(2),
        message: `Drop to ${next}${unit} — last session had a missed/broken set.`,
      };
    }

    if (allEasy) {
      const next = +(lastWeight + inc).toFixed(2);
      return {
        action: 'progress',
        weight: next,
        message: `Try ${next}${unit} — every set was easy, add weight.`,
      };
    }

    if (anyLimit) {
      return {
        action: 'hold',
        weight: lastWeight,
        message: `Same weight (${formatWeight(firstSet, exercise.loadType)}). You hit the ceiling — match last time.`,
      };
    }

    if (allHitTopWithGood) {
      const next = +(lastWeight + inc).toFixed(2);
      return {
        action: 'progress',
        weight: next,
        message: `Try ${next}${unit} — you cleaned the top of the rep range.`,
      };
    }

    return {
      action: 'hold',
      weight: lastWeight,
      message: `Same weight (${formatWeight(firstSet, exercise.loadType)}). Push for one more rep per set.`,
    };
  }

  window.TL.logic = { suggestNext, loadIncrement, loadUnit };
})();
