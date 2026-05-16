// Train tab body: day picker + calendar row + day content (rest screen or
// exercise cards + garmin pill). The page header lives in App.js so it can
// adapt to whichever tab is active.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { Icon, DayPicker, ExerciseCard, RestDayScreen } = window.TL.components;

  function TrainTab({
    day, onDayChange, programDay,
    session, restLog, histories, phase,
    onSetSave, onWarmupSave, onRestSave,
    onSetDelete, onWarmupDelete,
    onOpenGarmin, dateLabel,
  }) {
    return (
      <>
        <DayPicker day={day} onChange={onDayChange} />
        <div className="calendar-row">
          <Icon name="calendar" size={12} />
          <span>{dateLabel}</span>
        </div>

        {programDay.isRest ? (
          <RestDayScreen restLog={restLog} onSaveRest={onRestSave} />
        ) : (
          <div className="col gap-3">
            {programDay.exercises.map((ex, i) => (
              <ExerciseCard key={ex.id} exercise={ex} idx={i}
                sessionData={session?.exercises?.[i]}
                history={histories[ex.id] || []}
                phase={phase}
                onSetSave={(setIdx, sd) => onSetSave(i, setIdx, sd)}
                onWarmupSave={(wi, wd) => onWarmupSave(i, wi, wd)}
                onSetDelete={(setIdx) => onSetDelete?.(i, setIdx)}
                onWarmupDelete={(wi) => onWarmupDelete?.(i, wi)} />
            ))}
            {session?.garmin && (
              <div className="garmin-pill">
                <div className="row gap-2" style={{ color: 'var(--red-text)', fontWeight: 800, fontSize: 13, marginBottom: 6 }}>
                  <Icon name="heart" size={14} /> Workout logged
                </div>
                <div className="mono" style={{ fontSize: 12, color: 'var(--dim)' }}>
                  {session.garmin.duration}min · avg HR {session.garmin.avgHr} · max {session.garmin.maxHr} · {session.garmin.calories} kcal · recovery {session.garmin.recoveryHr}hr
                  {session.garmin.zone4Pct ? ` · z4+ ${session.garmin.zone4Pct}%` : ''}
                </div>
                {session.garmin.notes && (
                  <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 6, fontStyle: 'italic' }}>"{session.garmin.notes}"</div>
                )}
                <button onClick={onOpenGarmin} className="small-link" style={{ marginTop: 4 }}>edit</button>
              </div>
            )}
          </div>
        )}
      </>
    );
  }

  window.TL.components.TrainTab = TrainTab;
})();
