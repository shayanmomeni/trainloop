// ExerciseCard — collapsible card showing one exercise + its warm-ups + working sets.
// When the user has applied an in-session replacement, the card runs against
// an "effective exercise" (effEx) that swaps in the custom name / loadType /
// bodyPart while keeping the program's sets / reps / rest / warm-up policy.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState } = React;
  const { Icon, WarmupRow, SetRow, ReplaceExerciseModal } = window.TL.components;
  const { suggestNext } = window.TL.logic;
  const { formatWeight, isoDate, titleCase } = window.TL.utils;

  // Expansion is CONTROLLED by TrainTab (expanded + onToggle): exactly one
  // card is open at a time ("the only lifted card on screen", §2.1), and the
  // auto-advance after the final set is orchestrated by the parent, which
  // owns the full list — no cross-card window events.
  function ExerciseCard({
    exercise, idx, sessionData, history, phase, viewDate, isNext,
    expanded, onToggle, onCompleted,
    onSetSave, onWarmupSave, onSetDelete, onWarmupDelete,
    onReplace, onUndoReplace,
    // Added (session-scoped) exercise: no template to Swap back to, carries an
    // "Added" chip, and can be removed via onRemove until its first set lands.
    isAdded = false, onRemove,
  }) {
    const [showReason, setShowReason] = useState(false);
    const [showReplace, setShowReplace] = useState(false);
    // Live draft of the set-1 weight, so warm-ups fill in as the user dials
    // it in on a first-time exercise (no history → no suggested weight yet).
    const [draftFirstWeight, setDraftFirstWeight] = useState(null);

    const replacement = sessionData?.replacement;
    // Effective exercise: replacement overrides name + loadType + bodyPart;
    // everything else (sets, repsMin/Max, rest, warmup, note) inherits.
    // When the load type changes, the inherited progressionMode is dropped
    // so resolveMode re-derives it from the replacement's loadType —
    // otherwise e.g. a bodyweight swap would inherit reps_first and get
    // weight-bump suggestions for a weightless movement.
    const effEx = replacement ? (() => {
      const e = {
        ...exercise,
        name: replacement.customName,
        loadType: replacement.loadType,
        bodyPart: replacement.bodyPart,
      };
      if (replacement.loadType !== exercise.loadType) delete e.progressionMode;
      return e;
    })() : exercise;

    const completed = (sessionData?.sets || []).filter(s => s).length;
    const totalSets = effEx.sets;
    const isDone = completed >= totalSets;

    // history snapshots write on every save; the currently-viewed date's entry
    // can sit in `history` mid-session. The "last session" + suggestion logic
    // want the PREVIOUS workout, so filter the viewed date out.
    const cursorDate = viewDate || isoDate();
    const pastHistory = (history || []).filter(h => h.date !== cursorDate);
    const suggestion = suggestNext(pastHistory, effEx, { phase });
    const last = pastHistory.length ? pastHistory[pastHistory.length - 1] : null;
    const firstSavedWeight = sessionData?.sets?.find(s => s)?.weight;
    const firstSavedReps = sessionData?.sets?.find(s => s)?.reps;
    const seedWeight = firstSavedWeight ?? suggestion?.weight ?? 0;
    const seedReps = firstSavedReps ?? effEx.repsMax;
    const warmups = sessionData?.warmups || [null, null, null];
    // Warm-ups compute from the best known working weight: a logged set 1,
    // else the live set-1 draft, else the suggestion. 0 = unknown → "— × N".
    const wuWorkingWeight = firstSavedWeight ?? draftFirstWeight ?? suggestion?.weight ?? 0;
    const wuNeedsWeight = effEx.loadType !== 'bodyweight' && !(wuWorkingWeight > 0);

    const toggle = () => onToggle?.();

    const handleSetSave = (i, data) => {
      const wasEmptySlot = !sessionData?.sets?.[i];
      const filledBefore = (sessionData?.sets || []).filter(Boolean).length;
      onSetSave(i, data);
      // Final set of this exercise just logged → let TrainTab run the
      // 750ms collapse-and-advance (§1.4).
      if (wasEmptySlot && filledBefore + 1 >= totalSets) onCompleted?.();
    };

    // Completed-card meta: "4 sets done · top 52.5 kg × 10" (§2.1).
    const filledSets = (sessionData?.sets || []).filter(Boolean);
    const topSet = filledSets.reduce((m, s) => ((s.weight ?? 0) > (m?.weight ?? -1) ? s : m), null);
    const topLabel = topSet
      ? (effEx.loadType === 'bodyweight' ? `top ${topSet.reps} reps` : `top ${topSet.weight} kg × ${topSet.reps}`)
      : null;
    const metaLine = expanded
      ? `${completed}/${totalSets} sets logged`
      : isDone
        ? `${completed} sets done${topLabel ? ` · ${topLabel}` : ''}`
        : `${completed}/${totalSets} sets · ${totalSets} × ${effEx.repsMin}–${effEx.repsMax} · rest ${effEx.rest}`;

    return (
      <div className={`card${isDone && !expanded ? ' card-done' : ''}${expanded ? ' card-expanded' : ''}`}>
        {/* Header is a div+role=button so the inline Swap control can be a
            real nested <button> without violating HTML nesting rules. */}
        <div
          className="ex-head"
          onClick={toggle}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }}
          role="button"
          tabIndex={0}
        >
          <div className="row gap-3" style={{ alignItems: 'center' }}>
            <div className={`ex-num${expanded ? ' open' : isDone ? ' done' : ''}`}>
              {isDone ? <Icon name="check" size={18} /> : idx + 1}
            </div>
            <div className="flex-1">
              <div className="row gap-2">
                <span className="truncate" style={{ fontWeight: 700, fontSize: expanded ? 17 : 16, color: isDone && !expanded ? 'var(--text-done)' : 'var(--text)' }}>{effEx.name}</span>
                <span className="code-tag">{exercise.code}</span>
                {replacement && <span className="chip chip-info">Custom</span>}
                {isAdded && <span className="chip chip-info">Added</span>}
                {isNext && !expanded && !isDone && <span className="chip chip-next">Next</span>}
              </div>
              {replacement && expanded && (
                <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: 2 }}>
                  replaces {exercise.name} · {titleCase(replacement.bodyPart)}
                </div>
              )}
              <div className="ex-meta" style={{ marginTop: 3 }}>{metaLine}</div>
            </div>
            {expanded && !isAdded && (
              <button
                onClick={(e) => { e.stopPropagation(); setShowReplace(true); }}
                className="btn-swap"
                aria-label="Replace exercise"
              >
                Swap
              </button>
            )}
            {onRemove && completed === 0 && (
              <button
                onClick={(e) => { e.stopPropagation(); onRemove(); }}
                className="btn-remove-ex"
                aria-label="Remove added exercise"
              >
                <Icon name="x" size={13} /> remove
              </button>
            )}
            <div style={{ color: 'var(--text-faint)' }}>
              <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={16} />
            </div>
          </div>
        </div>

        {expanded && (
          <div className="ex-body col gap-3">
            {effEx.note && !replacement && (
              <div className="info-line">
                <Icon name="info" size={12} />
                <span>{effEx.note}</span>
              </div>
            )}

            {last ? (
              <div className="last-box">
                <div className="last-eyebrow">Last session · {last.date}</div>
                <div className="mono" style={{ fontSize: 13, color: 'var(--text)' }}>
                  {formatWeight(last.sets[0], effEx.loadType)} × {last.sets.map(s => s?.reps ?? '—').join(', ')} reps
                </div>
                <div className="suggestion">
                  <Icon name="trendUp" size={12} color="var(--accent)" />
                  <span style={{ flex: 1 }}>{suggestion.message}</span>
                  <button onClick={() => setShowReason(true)} className="btn-ghost" style={{ padding: 2 }} aria-label="Why this suggestion">
                    <Icon name="info" size={12} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="last-box" style={{ fontSize: 12, color: 'var(--dim)' }}>
                <span style={{ color: 'var(--mute)' }}>First time — </span>
                {replacement ? 'no history yet for this custom exercise.' : 'start light, feel it, log what you do'}
              </div>
            )}

            {effEx.warmup && (
              <>
                <div className="section-eyebrow wu">
                  <Icon name="flame" size={12} /> Warm-up
                </div>
                <div className="col gap-2">
                  {[0.5, 0.7, 0.85].map((pct, i) => (
                    <WarmupRow key={i} idx={i} percent={pct} workingWeight={wuWorkingWeight} exercise={effEx}
                      saved={warmups[i]}
                      onSave={(d) => onWarmupSave(i, d)}
                      onDelete={warmups[i] ? () => onWarmupDelete?.(i) : null} />
                  ))}
                </div>
                {wuNeedsWeight && (
                  <div style={{ fontSize: 12, color: 'var(--text-faint)', marginTop: -2 }}>
                    Set your working weight first — warm-ups fill in once you do.
                  </div>
                )}
                <div className="section-eyebrow ws" style={{ marginTop: 4 }}>
                  <Icon name="activity" size={12} /> Working sets
                </div>
              </>
            )}

            <div className="ws-list">
              {Array.from({ length: totalSets }).map((_, i) => (
                <div className="ws-item" key={i}>
                  <SetRow setIdx={i} set={sessionData?.sets?.[i]}
                    prevWeight={i === 0 ? seedWeight : sessionData?.sets?.[i - 1]?.weight ?? seedWeight}
                    prevReps={i === 0 ? seedReps : sessionData?.sets?.[i - 1]?.reps ?? seedReps}
                    exercise={effEx}
                    onWeightDraft={i === 0 ? setDraftFirstWeight : undefined}
                    onSave={(data) => handleSetSave(i, data)}
                    onDelete={sessionData?.sets?.[i] ? () => onSetDelete?.(i) : null} />
                </div>
              ))}
            </div>
          </div>
        )}

        {showReason && (
          <div className="modal-backdrop" onClick={() => setShowReason(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="row between" style={{ marginBottom: 10 }}>
                <h2 style={{ fontSize: 16 }}>Suggestion logic</h2>
                <button onClick={() => setShowReason(false)} className="close"><Icon name="x" size={18} /></button>
              </div>
              <div className="row gap-2" style={{ marginBottom: 12 }}>
                <span className="code-tag" style={{ color: 'var(--accent-text)' }}>{titleCase(suggestion.mode)}</span>
                <span className="code-tag">{titleCase(suggestion.phase)} phase</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--dim)', lineHeight: 1.6 }}>
                {suggestion.reasoning}
              </div>
              <div style={{ fontSize: 13, color: 'var(--mute)', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-soft)' }}>
                Change this exercise's mode in <span className="mono">src/data/programs.js</span> (progressionMode field).
              </div>
              <button onClick={() => setShowReason(false)} className="btn btn-dark" style={{ width: '100%', marginTop: 14, padding: '12px' }}>Close</button>
            </div>
          </div>
        )}

        {!isAdded && (
          <ReplaceExerciseModal
            open={showReplace}
            onClose={() => setShowReplace(false)}
            exercise={exercise}
            currentReplacement={replacement}
            onSave={(r) => onReplace?.(r)}
            onUndo={() => onUndoReplace?.()}
          />
        )}
      </div>
    );
  }

  window.TL.components.ExerciseCard = ExerciseCard;
})();
