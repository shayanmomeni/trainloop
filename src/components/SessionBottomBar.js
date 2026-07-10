// Session progress bar (§2.4): appears above the tab bar after the FIRST
// logged set. "9 of 21 sets" + mono elapsed + 4px accent track + Finish pill.
//
// NOTE: This is the ONLY place the app renders a workout-elapsed value.
// There is no floating top-of-page timer.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;

  function SessionBottomBar({ session, programDay, onMarkComplete }) {
    // 1s ticker so the elapsed readout runs while the bar is visible.
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
      const t = setInterval(() => setNow(Date.now()), 1000);
      return () => clearInterval(t);
    }, []);
    if (!session || !programDay || programDay.isRest) return null;
    const extras = session.extras || [];
    // Added exercises count toward both progress and target so the bar reflects
    // the full session, not just the template.
    const totalSets =
      session.exercises.reduce((sum, ex) => sum + (ex.sets?.filter(s => s).length || 0), 0) +
      extras.reduce((sum, ex) => sum + (ex.sets?.filter(s => s).length || 0), 0);
    const targetSets =
      programDay.exercises.reduce((sum, ex) => sum + ex.sets, 0) +
      extras.reduce((sum, ex) => sum + (ex.targetSets || 0), 0);
    if (totalSets === 0) return null; // §2.4: bar appears after the first logged set
    const elapsedMs = session.startTime ? Math.max(0, now - session.startTime) : 0;
    const mins = Math.floor(elapsedMs / 60000);
    const secs = Math.floor((elapsedMs % 60000) / 1000);
    const elapsed = session.startTime ? `${mins}:${String(secs).padStart(2, '0')}` : null;
    const pct = targetSets > 0 ? Math.min(100, Math.round((totalSets / targetSets) * 100)) : 0;

    return (
      <div className="session-bar">
        <div className="session-bar-inner">
          <div className="flex-1">
            <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{totalSets} of {targetSets} sets</span>
              {elapsed && <span className="mono" style={{ fontSize: 12, color: 'var(--text-faint)' }}>{elapsed}</span>}
            </div>
            <div className="progress-track" style={{ marginTop: 6 }}>
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <button onClick={onMarkComplete} className="btn-finish">Finish</button>
        </div>
      </div>
    );
  }

  window.TL.components.SessionBottomBar = SessionBottomBar;
})();
