// Train tab body: day picker + calendar row + day content (rest screen or
// exercise cards + garmin pill). The page header lives in App.js so it can
// adapt to whichever tab is active.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { Icon, DayPicker, ExerciseCard, RestDayScreen } = window.TL.components;

  function TrainTab({
    day, onDayChange, programDay,
    session, restLog, histories, phase, locked, onUnlock,
    onSetSave, onWarmupSave, onRestSave,
    onSetDelete, onWarmupDelete,
    onOpenGarmin, dateLabel,
  }) {
    const totalLogged = locked
      ? (session?.exercises || []).reduce((sum, ex) => sum + (ex.sets || []).filter(Boolean).length, 0)
      : 0;
    return (
      <>
        <DayPicker day={day} onChange={onDayChange} />
        <div className="calendar-row">
          <Icon name="calendar" size={12} />
          <span>{dateLabel}</span>
        </div>

        {locked && !programDay.isRest && (
          <div className="card card-pad" style={{ borderColor: 'var(--accent-border)', background: 'rgba(163,230,53,0.06)', marginBottom: 12 }}>
            <div className="row between">
              <div>
                <div className="row gap-2"><Icon name="check" size={16} color="var(--accent)" /><span style={{ fontWeight: 800, color: 'var(--text)' }}>Workout locked</span></div>
                <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 4 }}>
                  {totalLogged} set{totalLogged === 1 ? '' : 's'} logged
                  {session?.garmin?.duration ? ` · ${session.garmin.duration} min` : ''}
                </div>
              </div>
              <button onClick={onUnlock} className="btn btn-dark" style={{ padding: '8px 14px', fontSize: 11 }}>UNLOCK</button>
            </div>
          </div>
        )}

        {programDay.isRest ? (
          <RestDayScreen restLog={restLog} onSaveRest={onRestSave} />
        ) : (
          <div className="col gap-3">
            {programDay.exercises.map((ex, i) => (
              <ExerciseCard key={ex.id} exercise={ex} idx={i}
                sessionData={session?.exercises?.[i]}
                history={histories[ex.id] || []}
                phase={phase} locked={locked}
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
