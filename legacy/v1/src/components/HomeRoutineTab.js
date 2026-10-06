// Home routine tab: 12-minute daily mobility. Tap a row to toggle it done
// (stamps a timestamp). A day "counts" for the streak only when every priority
// exercise in HOME_ROUTINE is checked.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useMemo } = React;
  const { Icon } = window.TL.components;
  const { HOME_ROUTINE } = window.TL;
  const { isoDate, parseISODate } = window.TL.utils;

  const priorityIds = HOME_ROUTINE.filter(r => r.priority).map(r => r.id);

  function dayCounts(dayEntry) {
    if (!dayEntry || !dayEntry.items) return false;
    return priorityIds.every(id => !!dayEntry.items[id]);
  }

  // Today extends the streak but never breaks it: an unfinished today just
  // means the count starts from yesterday (until midnight). Dates are parsed
  // as LOCAL midnight — new Date("YYYY-MM-DD") is UTC and shifts the day for
  // anyone west of GMT.
  function computeStreak(byDate, today = isoDate()) {
    let streak = 0;
    const cursor = parseISODate(today);
    if (dayCounts(byDate[isoDate(cursor)])) streak += 1;
    cursor.setDate(cursor.getDate() - 1);
    while (dayCounts(byDate[isoDate(cursor)])) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function last7Days(today = isoDate()) {
    const out = [];
    const cursor = parseISODate(today);
    for (let i = 0; i < 7; i++) {
      out.unshift(isoDate(cursor));
      cursor.setDate(cursor.getDate() - 1);
    }
    return out;
  }

  function HomeRoutineTab({ data, onUpdate }) {
    const today = isoDate();
    const todayEntry = data.homeRoutine?.[today] || { items: {} };
    const items = todayEntry.items || {};

    const toggle = (id) => {
      onUpdate(prev => {
        const day = prev.homeRoutine?.[today] || { items: {} };
        const currentItems = day.items || {};
        const next = { ...currentItems };
        if (next[id]) delete next[id]; else next[id] = Date.now();
        return {
          ...prev,
          homeRoutine: { ...prev.homeRoutine, [today]: { ...day, items: next } },
        };
      });
    };

    const streak = useMemo(() => computeStreak(data.homeRoutine || {}, today), [data.homeRoutine, today]);
    const week = useMemo(() => last7Days(today), [today]);
    const completedCount = HOME_ROUTINE.filter(r => items[r.id]).length;

    return (
      <div className="col gap-4">
        <div className="card card-pad">
          <div className="row between">
            <div>
              <div className="hdr-eyebrow">Today</div>
              <div style={{ fontSize: 22, fontWeight: 900, marginTop: 4, color: 'var(--text)' }}>
                {completedCount}/{HOME_ROUTINE.length} done
              </div>
              <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 2 }}>{today}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="hdr-eyebrow">Streak</div>
              <div style={{ fontSize: 22, fontWeight: 900, marginTop: 4, color: streak > 0 ? 'var(--accent-text)' : 'var(--mute)' }}>
                {streak}<span style={{ fontSize: 12, color: 'var(--mute)', fontWeight: 700, marginLeft: 4 }}>{streak === 1 ? 'day' : 'days'}</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
            <div className="hdr-eyebrow" style={{ marginBottom: 6 }}>Last 7 days</div>
            <div className="row gap-1" style={{ justifyContent: 'space-between' }}>
              {week.map(d => {
                const counted = dayCounts(data.homeRoutine?.[d]);
                const isToday = d === today;
                return (
                  <div key={d} title={d} className="col" style={{ alignItems: 'center', flex: 1 }}>
                    <div style={{
                      width: 18, height: 18, borderRadius: '50%',
                      background: counted ? 'var(--accent)' : 'var(--card)',
                      border: isToday ? '2px solid var(--accent-text)' : '1px solid var(--border)',
                    }} />
                    <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 4 }}>{d.slice(-2)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="col gap-2">
          {HOME_ROUTINE.map(r => {
            const done = !!items[r.id];
            return (
              <button key={r.id} onClick={() => toggle(r.id)} className="card card-pad row between"
                style={{ textAlign: 'left', cursor: 'pointer', borderColor: done ? 'var(--accent-border)' : undefined, background: done ? 'rgba(14,117,105,0.05)' : undefined }}>
                <div className="row gap-3">
                  <div className={done ? 'toggle-box on' : 'toggle-box'}>
                    <Icon name="check" size={22} />
                  </div>
                  <div>
                    <div className="row gap-2" style={{ alignItems: 'baseline' }}>
                      <span style={{ fontWeight: 700, color: 'var(--text)' }}>{r.name}</span>
                      {r.priority && <span className="code-tag" style={{ color: 'var(--accent-text)' }}>Streak</span>}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--mute)', marginTop: 2 }}>{r.detail}</div>
                  </div>
                </div>
                {done && items[r.id] && (
                  <div className="mono" style={{ fontSize: 12, color: 'var(--mute)' }}>
                    {new Date(items[r.id]).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  window.TL.components.HomeRoutineTab = HomeRoutineTab;
})();
