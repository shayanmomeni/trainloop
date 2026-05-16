// Stats tab — Phase 1 port of v1 behavior. Phase 2.6 will expand this with
// charts (per-exercise progression, weekly volume, Garmin trend, rest discipline,
// effort distribution) and energy-balance from dailyMetrics.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { Icon } = window.TL.components;
  const { PROGRAM } = window.TL;
  const { formatWeight } = window.TL.utils;

  function StatsTab({ data }) {
    const sessions = Object.values(data.sessions || {});
    const histories = data.history || {};
    const allExercises = Object.values(PROGRAM).flatMap(d => d.exercises || []);
    const progressionList = allExercises
      .map(ex => ({ exercise: ex, history: histories[ex.id] || [] }))
      .filter(p => p.history.length > 0)
      .sort((a, b) => b.history[b.history.length - 1].date.localeCompare(a.history[a.history.length - 1].date));

    return (
      <div className="col gap-3">
        <div className="grid-2">
          <div className="stat-card">
            <div className="stat-eyebrow">SESSIONS LOGGED</div>
            <div className="stat-val">{sessions.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-eyebrow">EXERCISES TRACKED</div>
            <div className="stat-val">{progressionList.length}</div>
          </div>
        </div>

        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="barChart" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Per-Exercise Progression</span>
          </div>
          {progressionList.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--mute)', fontSize: 13 }}>Log some sessions first to see progress.</div>
          ) : (
            <div>
              {progressionList.map(({ exercise, history }, idx) => {
                const last5 = history.slice(-5);
                return (
                  <div key={exercise.id} style={{ padding: 14, borderTop: idx === 0 ? 'none' : '1px solid var(--border-soft)' }}>
                    <div className="row gap-2" style={{ marginBottom: 8 }}>
                      <span className="code-tag">{exercise.code}</span>
                      <span style={{ color: 'var(--text)', fontSize: 13, fontWeight: 700 }}>{exercise.name}</span>
                    </div>
                    <div className="col gap-1">
                      {last5.map((h, i) => {
                        const firstSet = h.sets[0];
                        const reps = h.sets.map(s => s?.reps ?? '—').join(',');
                        const efforts = h.sets.map(s => s?.effort?.[0]?.toUpperCase() ?? '—').join('');
                        return (
                          <div key={i} className="row between mono" style={{ fontSize: 11, gap: 8 }}>
                            <span style={{ color: 'var(--mute)' }}>{h.date}</span>
                            <span className="truncate" style={{ color: 'var(--dim)', flex: 1, textAlign: 'right' }}>{formatWeight(firstSet, exercise.loadType)} × {reps}</span>
                            <span style={{ color: 'var(--mute)' }}>[{efforts}]</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  window.TL.components.StatsTab = StatsTab;
})();
