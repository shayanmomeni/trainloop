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
  const { Icon, DayPicker, ExerciseCard, RestDayScreen } = window.TL.components;
  const { isoDate } = window.TL.utils;

  function TrainTab({
    day, onDayChange, programDay, activeProgramDays,
    session, restLog, histories, phase,
    viewDate, isToday,
    onPrevDate, onNextDate, onGoToday, onAddSession,
    onSetSave, onWarmupSave, onRestSave,
    onSetDelete, onWarmupDelete,
    onReplace, onUndoReplace,
    onOpenGarmin, dateLabel,
  }) {
    // Compute "is the viewed date today?" locally instead of trusting the prop.
    // Belt-and-suspenders: the prop is already correct, but recomputing here
    // means a malformed parent can't accidentally leave the TODAY pill on.
    const onToday = isToday != null ? isToday : (viewDate === isoDate());
    return (
      <>
        <DayPicker day={day} onChange={onDayChange} program={activeProgramDays} />

        <div className="calendar-row" style={{ justifyContent: 'space-between', gap: 8 }}>
          <button onClick={onPrevDate} className="btn-ghost" style={{ padding: 4, color: 'var(--dim)' }} aria-label="Previous date">
            <Icon name="chevronLeft" size={16} />
          </button>
          <div className="row gap-2" style={{ flex: 1, justifyContent: 'center', alignItems: 'center', minWidth: 0 }}>
            <Icon name="calendar" size={12} />
            <span className="truncate">{dateLabel}</span>
            {!onToday && (
              <button onClick={onGoToday} className="btn-ghost"
                style={{ padding: '2px 8px', fontSize: 12, fontWeight: 800, color: 'var(--accent-text)', border: '1px solid var(--accent-border)', borderRadius: 6 }}>
                Today
              </button>
            )}
          </div>
          <button onClick={onNextDate} className="btn-ghost" style={{ padding: 4, color: 'var(--dim)' }} aria-label="Next date">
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
                <ExerciseCard key={ex.id} exercise={ex} idx={i}
                  sessionData={sessEx}
                  history={histories[histKey] || []}
                  phase={phase} viewDate={viewDate} isNext={isNext}
                  onSetSave={(setIdx, sd) => onSetSave(i, setIdx, sd)}
                  onWarmupSave={(wi, wd) => onWarmupSave(i, wi, wd)}
                  onSetDelete={(setIdx) => onSetDelete?.(i, setIdx)}
                  onWarmupDelete={(wi) => onWarmupDelete?.(i, wi)}
                  onReplace={(r) => onReplace?.(i, r)}
                  onUndoReplace={() => onUndoReplace?.(i)} />
              );
            })}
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
                  <div className="row gap-2" style={{ color: 'var(--red-text)', fontWeight: 800, fontSize: 13, marginBottom: 6 }}>
                    <Icon name="heart" size={14} /> Workout logged
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--dim)' }}>{summary}</div>
                  {g?.notes && (
                    <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 6, fontStyle: 'italic' }}>"{g.notes}"</div>
                  )}
                  <button onClick={onOpenGarmin} className="small-link" style={{ marginTop: 4 }}>edit</button>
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
