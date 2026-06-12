// Persistent session progress bar above the tab bar (shown only on Train tab,
// non-rest days). Swaps the % readout for an "ADD GARMIN" button once all
// target sets are logged.
//
// NOTE: This is the ONLY place the app renders a workout-elapsed value
// (`{duration}min` in the TIME stat-mini). There is no floating top-of-page
// timer. If you see "0:30" or similar near the iPhone status bar, that's
// the iOS clock bleeding through `apple-mobile-web-app-status-bar-style:
// black-translucent` — the safe-area-inset-top padding on .app handles the
// overlap.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;

  function SessionBottomBar({ session, programDay, onMarkComplete }) {
    // 30s ticker so TIME advances without needing an unrelated re-render.
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
      const t = setInterval(() => setNow(Date.now()), 30000);
      return () => clearInterval(t);
    }, []);
    if (!session || !programDay || programDay.isRest) return null;
    const totalSets = session.exercises.reduce((sum, ex) => sum + (ex.sets?.filter(s => s).length || 0), 0);
    const targetSets = programDay.exercises.reduce((sum, ex) => sum + ex.sets, 0);
    const duration = session.startTime ? Math.floor((now - session.startTime) / 60000) : 0;
    const pct = targetSets > 0 ? Math.round((totalSets / targetSets) * 100) : 0;
    const allDone = totalSets === targetSets && targetSets > 0;

    return (
      <div className="session-bar">
        <div className="session-bar-inner">
          <div className="row gap-3">
            <div className="stat-mini">
              <div className="k">SETS</div>
              <div className="v">{totalSets}<span className="sub">/{targetSets}</span></div>
            </div>
            <div className="stat-mini">
              <div className="k">TIME</div>
              <div className="v">{duration}<span className="sub">min</span></div>
            </div>
          </div>
          <div className="flex-1">
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {allDone ? (
            <button onClick={onMarkComplete} className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 11, letterSpacing: '0.1em' }}>FINISH WORKOUT</button>
          ) : totalSets > 0 ? (
            <div className="row gap-2" style={{ alignItems: 'center' }}>
              <span style={{ color: 'var(--accent-text)', fontFamily: 'ui-monospace', fontWeight: 800, fontSize: 13 }}>{pct}%</span>
              <button onClick={onMarkComplete} className="btn btn-dark" style={{ padding: '6px 10px', fontSize: 10, letterSpacing: '0.1em' }}>FINISH</button>
            </div>
          ) : (
            <div style={{ color: 'var(--accent-text)', fontFamily: 'ui-monospace', fontWeight: 800, fontSize: 14 }}>{pct}%</div>
          )}
        </div>
      </div>
    );
  }

  window.TL.components.SessionBottomBar = SessionBottomBar;
})();
