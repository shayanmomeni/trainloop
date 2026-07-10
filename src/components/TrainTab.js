// Train tab body: day picker + date stepper + day content (rest screen or
// exercise cards + garmin pill). The page header lives in App.js so it can
// adapt to whichever tab is active.
//
// Day picker = workout template selector (which day-of-week's program runs).
// Date stepper = which calendar date is being viewed/edited. They're
// independent — stepping date auto-syncs the picker to that date's
// day-of-week (App.js does that), but the picker can override afterwards.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect, useRef } = React;
  const { Icon, DayPicker, ExerciseCard, RestDayScreen, ReplaceExerciseModal } = window.TL.components;
  const { isoDate } = window.TL.utils;

  function TrainTab({
    day, onDayChange, programDay, activeProgramDays,
    session, restLog, histories, phase,
    viewDate, isToday,
    onPrevDate, onNextDate, onGoToday, onAddSession,
    onSetSave, onWarmupSave, onRestSave,
    onSetDelete, onWarmupDelete,
    onReplace, onUndoReplace,
    onAddExtra, onRemoveExtra,
    onExtraSetSave, onExtraWarmupSave, onExtraSetDelete, onExtraWarmupDelete,
    onOpenGarmin, dateLabel,
  }) {
    // Compute "is the viewed date today?" locally instead of trusting the prop.
    // Belt-and-suspenders: the prop is already correct, but recomputing here
    // means a malformed parent can't accidentally leave the TODAY pill on.
    const onToday = isToday != null ? isToday : (viewDate === isoDate());

    // Single-card expansion, owned here (§2.1: only one lifted card on
    // screen). Auto-advance (§1.4): 750ms after an exercise's final set is
    // logged, collapse it, expand the next exercise with sets remaining, and
    // scroll it into view. Any manual toggle cancels a pending advance.
    // expandedIdx is a program-exercise index (number) OR an added-exercise
    // key (string `extra:${id}`). One state var → the "only one lifted card"
    // rule holds across both program cards and added cards automatically.
    const [expandedIdx, setExpandedIdx] = useState(null);
    const [showAdd, setShowAdd] = useState(false);
    const cardRefs = useRef({});
    const advanceTimer = useRef(null);
    useEffect(() => () => clearTimeout(advanceTimer.current), []);
    useEffect(() => { setExpandedIdx(null); }, [viewDate, day]);

    const toggleCard = (key) => {
      clearTimeout(advanceTimer.current);
      setExpandedIdx(prev => (prev === key ? null : key));
    };

    // Added exercises don't drive the program auto-advance chain (that walks
    // programDay indices); on their final set they just collapse.
    const handleExtraCompleted = () => {
      if (session?.completed) return;
      clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => setExpandedIdx(null), 750);
    };

    const handleExerciseCompleted = (i) => {
      // Auto-advance is a LIVE-workout convenience. Once the session is
      // finished, the user is correcting values — refilling a slot must NOT
      // slam the card shut and jump away. (Editing a filled slot never
      // reaches here; deleting then re-entering the last set would.)
      if (session?.completed) return;
      clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => {
        const next = programDay.exercises.findIndex((ex, j) => {
          if (j <= i) return false;
          const logged = (session?.exercises?.[j]?.sets || []).filter(Boolean).length;
          return logged < ex.sets;
        });
        setExpandedIdx(next === -1 ? null : next);
        if (next !== -1) {
          setTimeout(() => {
            cardRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 80);
        }
      }, 750);
    };

    return (
      <>
        <DayPicker day={day} onChange={onDayChange} program={activeProgramDays} />

        <div className="calendar-row" style={{ justifyContent: 'space-between', gap: 8 }}>
          <button onClick={onPrevDate} className="btn-icon" aria-label="Previous date">
            <Icon name="chevronLeft" size={16} />
          </button>
          <div className="row gap-2" style={{ flex: 1, justifyContent: 'center', alignItems: 'center', minWidth: 0 }}>
            <span className="truncate" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-dim)' }}>{dateLabel}</span>
            {!onToday && (
              <button onClick={onGoToday} className="btn-today">Today</button>
            )}
          </div>
          <button onClick={onNextDate} className="btn-icon" aria-label="Next date">
            <Icon name="chevronRight" size={16} />
          </button>
        </div>

        {programDay.isRest ? (
          <RestDayScreen restLog={restLog} onSaveRest={onRestSave} />
        ) : !session && !onToday ? (
          <div className="card card-pad" style={{ textAlign: 'center', padding: 28 }}>
            <div style={{ color: 'var(--mute)', fontSize: 13, marginBottom: 16 }}>
              No session logged for this date.
            </div>
            <button onClick={onAddSession} className="btn btn-primary" style={{ padding: '12px 18px' }}>
              + Add workout
            </button>
          </div>
        ) : (
          <div className="col gap-3">
            {programDay.exercises.map((ex, i, all) => {
              // When a replacement is active, this card's "history" comes from
              // a separate bucket (keyed by replacement.slug). Otherwise from
              // the program exercise id.
              const sessEx = session?.exercises?.[i];
              const histKey = sessEx?.replacement
                ? `replacement:${sessEx.replacement.slug}`
                : ex.id;
              // Exactly one card carries the Next chip: the first exercise
              // with fewer logged sets than its target (§2.1).
              const loggedOf = (j) => (session?.exercises?.[j]?.sets || []).filter(Boolean).length;
              const isNext = loggedOf(i) < ex.sets && all.every((prev, j) => j >= i || loggedOf(j) >= prev.sets);
              return (
                <div key={ex.id} ref={(el) => { cardRefs.current[i] = el; }}>
                  <ExerciseCard exercise={ex} idx={i}
                    sessionData={sessEx}
                    history={histories[histKey] || []}
                    phase={phase} viewDate={viewDate} isNext={isNext}
                    expanded={expandedIdx === i}
                    onToggle={() => toggleCard(i)}
                    onCompleted={() => handleExerciseCompleted(i)}
                    onSetSave={(setIdx, sd) => onSetSave(i, setIdx, sd)}
                    onWarmupSave={(wi, wd) => onWarmupSave(i, wi, wd)}
                    onSetDelete={(setIdx) => onSetDelete?.(i, setIdx)}
                    onWarmupDelete={(wi) => onWarmupDelete?.(i, wi)}
                    onReplace={(r) => onReplace?.(i, r)}
                    onUndoReplace={() => onUndoReplace?.(i)} />
                </div>
              );
            })}

            {/* Added (session-scoped) exercises, numbered after the template
                exercises. Each is self-describing, so its def is the extra
                itself (with `sets` = the target count) and its log is the extra
                too (sets/warmups arrays). History lives under its slug. */}
            {(session?.extras || []).map((extra, xi) => {
              const extKey = `extra:${extra.id}`;
              const exDef = { ...extra, sets: extra.targetSets };
              const histKey = `replacement:${extra.slug}`;
              const displayIdx = programDay.exercises.length + xi;
              return (
                <div key={extra.id}>
                  <ExerciseCard exercise={exDef} idx={displayIdx}
                    sessionData={extra}
                    history={histories[histKey] || []}
                    phase={phase} viewDate={viewDate} isNext={false}
                    isAdded onRemove={() => onRemoveExtra?.(extra.id)}
                    expanded={expandedIdx === extKey}
                    onToggle={() => toggleCard(extKey)}
                    onCompleted={handleExtraCompleted}
                    onSetSave={(setIdx, sd) => onExtraSetSave?.(extra.id, setIdx, sd)}
                    onWarmupSave={(wi, wd) => onExtraWarmupSave?.(extra.id, wi, wd)}
                    onSetDelete={(setIdx) => onExtraSetDelete?.(extra.id, setIdx)}
                    onWarmupDelete={(wi) => onExtraWarmupDelete?.(extra.id, wi)} />
                </div>
              );
            })}

            <button onClick={() => setShowAdd(true)} className="btn-add-exercise">
              <Icon name="plus" size={16} /> Add exercise
            </button>

            <ReplaceExerciseModal
              mode="add"
              open={showAdd}
              onClose={() => setShowAdd(false)}
              onSave={(r) => onAddExtra?.(r)}
            />

            {session?.completed && (() => {
              const g = session.garmin;
              const parts = g ? [
                g.duration ? `${g.duration}min` : null,
                g.avgHr ? `HR ${g.avgHr}` : null,
                g.maxHr && g.maxHr !== g.avgHr ? `max ${g.maxHr}` : null,
                g.calories ? `${g.calories} kcal` : null,
                g.recoveryHr ? `recovery ${g.recoveryHr}hr` : null,
                g.zone4Pct ? `z4+ ${g.zone4Pct}%` : null,
              ].filter(Boolean) : [];
              const totalSets = (session.exercises || []).reduce((sum, ex) => sum + (ex.sets || []).filter(Boolean).length, 0);
              const summary = parts.length ? parts.join(' · ') : `${totalSets} set${totalSets === 1 ? '' : 's'} logged`;
              return (
                <div className="garmin-pill">
                  <div className="row gap-2" style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 14, marginBottom: 6 }}>
                    ✓ Workout logged
                    <button onClick={onOpenGarmin} className="small-link" style={{ marginLeft: 'auto' }}>Edit</button>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--text-dim)' }}>{summary}</div>
                  {g?.notes && (
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 6, fontStyle: 'italic' }}>"{g.notes}"</div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </>
    );
  }

  window.TL.components.TrainTab = TrainTab;
})();
