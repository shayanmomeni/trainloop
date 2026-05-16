// ExerciseCard — collapsible card showing one exercise + its warm-ups + working sets.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState } = React;
  const { Icon, WarmupRow, SetRow } = window.TL.components;
  const { suggestNext } = window.TL.logic;
  const { formatWeight, isoDate } = window.TL.utils;

  function ExerciseCard({ exercise, idx, sessionData, history, phase, viewDate, onSetSave, onWarmupSave, onSetDelete, onWarmupDelete }) {
    const [expanded, setExpanded] = useState(false);
    const [showReason, setShowReason] = useState(false);
    const completed = (sessionData?.sets || []).filter(s => s).length;
    const totalSets = exercise.sets;
    const isDone = completed >= totalSets;
    // history snapshots write on every save (App.js handleSetSave), so the
    // currently-viewed date's entry can sit in `history` mid-session. The
    // "last session" + suggestion logic want the PREVIOUS workout, so filter
    // the viewed date out for both.
    const cursorDate = viewDate || isoDate();
    const pastHistory = (history || []).filter(h => h.date !== cursorDate);
    const suggestion = suggestNext(pastHistory, exercise, { phase });
    const last = pastHistory.length ? pastHistory[pastHistory.length - 1] : null;
    const firstSavedWeight = sessionData?.sets?.find(s => s)?.weight;
    const firstSavedReps = sessionData?.sets?.find(s => s)?.reps;
    const seedWeight = firstSavedWeight ?? suggestion?.weight ?? 0;
    const seedReps = firstSavedReps ?? exercise.repsMax;
    const warmups = sessionData?.warmups || [null, null, null];

    return (
      <div className={`card${isDone ? ' card-done' : ''}`}>
        <button onClick={() => setExpanded(!expanded)} className="ex-head">
          <div className="row gap-3" style={{ alignItems: 'flex-start' }}>
            <div className={`ex-num${isDone ? ' done' : ''}`}>
              {isDone ? <Icon name="check" size={20} /> : idx + 1}
            </div>
            <div className="flex-1">
              <div className="row gap-2" style={{ marginBottom: 4 }}>
                <span className="code-tag">{exercise.code}</span>
                <span className="truncate" style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>{exercise.name}</span>
              </div>
              <div className="ex-meta row gap-3" style={{ flexWrap: 'wrap' }}>
                <span><span className="k">Target:</span> {exercise.sets}×{exercise.repsMin}-{exercise.repsMax}</span>
                <span><span className="k">Rest:</span> {exercise.rest}</span>
                {exercise.warmup && <span style={{ color: 'var(--amber-text)', fontWeight: 700 }}>⚡ Warm-up</span>}
              </div>
              <div style={{ fontSize: 11, color: 'var(--mute)', marginTop: 4 }}>
                <span className="accent-text mono" style={{ fontWeight: 800 }}>{completed}/{totalSets}</span> sets logged
              </div>
            </div>
            <div style={{ color: 'var(--mute)' }}>
              <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={20} />
            </div>
          </div>
        </button>

        {expanded && (
          <div className="ex-body col gap-3">
            {exercise.note && (
              <div className="info-line">
                <Icon name="info" size={12} />
                <span>{exercise.note}</span>
              </div>
            )}

            {last ? (
              <div className="last-box">
                <div className="last-eyebrow">LAST SESSION ({last.date})</div>
                <div className="mono" style={{ fontSize: 13, color: 'var(--text)' }}>
                  {formatWeight(last.sets[0], exercise.loadType)} × {last.sets.map(s => s?.reps ?? '—').join(', ')} reps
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
                <span style={{ color: 'var(--mute)' }}>FIRST TIME — </span>start light, feel it, log what you do
              </div>
            )}

            {exercise.warmup && (
              <>
                <div className="section-eyebrow wu">
                  <Icon name="flame" size={12} /> WARM-UPS (do these before working sets)
                </div>
                <div className="col gap-2">
                  {[0.5, 0.7, 0.85].map((pct, i) => (
                    <WarmupRow key={i} idx={i} percent={pct} workingWeight={seedWeight} exercise={exercise}
                      saved={warmups[i]}
                      onSave={(d) => onWarmupSave(i, d)}
                      onDelete={warmups[i] ? () => onWarmupDelete?.(i) : null} />
                  ))}
                </div>
                <div className="section-eyebrow ws" style={{ marginTop: 4 }}>
                  <Icon name="activity" size={12} /> WORKING SETS
                </div>
              </>
            )}

            <div className="col gap-2">
              {Array.from({ length: totalSets }).map((_, i) => (
                <SetRow key={i} setIdx={i} set={sessionData?.sets?.[i]}
                  prevWeight={i === 0 ? seedWeight : sessionData?.sets?.[i - 1]?.weight ?? seedWeight}
                  prevReps={i === 0 ? seedReps : sessionData?.sets?.[i - 1]?.reps ?? seedReps}
                  exercise={exercise}
                  onSave={(data) => onSetSave(i, data)}
                  onDelete={sessionData?.sets?.[i] ? () => onSetDelete?.(i) : null} />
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
                <span className="code-tag" style={{ color: 'var(--accent-text)' }}>{(suggestion.mode || '').toUpperCase()}</span>
                <span className="code-tag">{(suggestion.phase || '').toUpperCase()} PHASE</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--dim)', lineHeight: 1.6 }}>
                {suggestion.reasoning}
              </div>
              <div style={{ fontSize: 11, color: 'var(--mute)', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-soft)' }}>
                Change this exercise's mode in <span className="mono">src/data/programs.js</span> (progressionMode field).
              </div>
              <button onClick={() => setShowReason(false)} className="btn btn-dark" style={{ width: '100%', marginTop: 14, padding: '12px' }}>Close</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  window.TL.components.ExerciseCard = ExerciseCard;
})();
