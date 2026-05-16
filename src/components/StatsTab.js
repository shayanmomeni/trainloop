// Stats tab — block-aware aggregations and trends.
//
// Sections in order:
//   1. Top stat cards (sessions / exercises tracked in scope)
//   2. Per-exercise progression line charts (toggle: this block | all time)
//   3. Volume by body part for the active block (bar rows)
//   4. Effort distribution for the active block (bar rows)
//   5. Energy balance from dailyMetrics
//   6. Session intensity (avg HR + duration over time, from session.garmin)
//   7. Rest-discipline flags (≥12 sets and duration < sets × 2 min = "rushed")
//   8. Rest days surface
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useMemo } = React;
  const { Icon, LineChart, BarRow } = window.TL.components;
  const { PROGRAM, EFFORT_LEVELS } = window.TL;
  const { formatWeight } = window.TL.utils;
  const { getActiveBlock } = window.TL.blocks;

  // --- body-part classifier (heuristic over exercise names) ------------------
  const BODY_PART_ORDER = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'calves', 'core', 'forearms', 'other'];
  function bodyPartOf(ex) {
    const n = (ex?.name || '').toLowerCase();
    if (/wrist/.test(n))                                       return 'forearms';
    if (/lateral|shoulder|face pull/.test(n))                  return 'shoulders';
    if (/triceps|tri.*extension/.test(n))                      return 'triceps';
    if (/biceps|hammer/.test(n))                               return 'biceps';
    if (/chest|crossover/.test(n))                             return 'chest';
    if (/pull|row|butterfly/.test(n))                          return 'back';
    if (/calf/.test(n))                                        return 'calves';
    if (/leg press|leg curl|leg extension|hackenschmidt|booty|abduction/.test(n)) return 'legs';
    if (/crunch|leg raise|dead bug|hollow/.test(n))            return 'core';
    return 'other';
  }

  function inDateRange(date, startDate, endDate) {
    if (!date) return false;
    if (startDate && date < startDate) return false;
    if (endDate && date > endDate) return false;
    return true;
  }

  function StatsTab({ data }) {
    const [scope, setScope] = useState('block'); // 'block' | 'all'
    const [expandedRows, setExpandedRows] = useState({}); // per-exercise expand state for progression rows
    const toggleRow = (id) => setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));
    const activeBlock = useMemo(() => getActiveBlock(data), [data.blocks]);
    const blockId = activeBlock?.id || null;
    const blockStart = activeBlock?.startDate || null;
    const blockEnd = activeBlock?.endDate || null;

    // -- scoped session lists -------------------------------------------------
    const allSessions = useMemo(() => Object.values(data.sessions || {}), [data.sessions]);
    const blockSessions = useMemo(
      () => allSessions.filter(s => blockId ? s.blockId === blockId : true),
      [allSessions, blockId]
    );
    const scopedSessions = scope === 'block' ? blockSessions : allSessions;

    // -- per-exercise progression --------------------------------------------
    const allExercises = useMemo(() => Object.values(PROGRAM).flatMap(d => d.exercises || []), []);
    const progressionList = useMemo(() => {
      const out = allExercises.map(ex => {
        let history = data.history?.[ex.id] || [];
        if (scope === 'block' && blockStart) {
          history = history.filter(h => inDateRange(h.date, blockStart, blockEnd));
        }
        return { exercise: ex, history };
      }).filter(p => p.history.length > 0);
      out.sort((a, b) => (b.history[b.history.length - 1].date || '').localeCompare(a.history[a.history.length - 1].date || ''));
      return out;
    }, [allExercises, data.history, scope, blockStart, blockEnd]);

    // -- volume by body part (active block only) ------------------------------
    const volumeByBodyPart = useMemo(() => {
      const counts = {};
      for (const s of blockSessions) {
        if (!s.exercises) continue;
        const program = PROGRAM[s.day];
        s.exercises.forEach((ex, i) => {
          const def = program?.exercises?.[i];
          if (!def) return;
          const bp = bodyPartOf(def);
          const setCount = (ex.sets || []).filter(Boolean).length;
          counts[bp] = (counts[bp] || 0) + setCount;
        });
      }
      return BODY_PART_ORDER
        .map(bp => ({ bp, sets: counts[bp] || 0 }))
        .filter(r => r.sets > 0);
    }, [blockSessions]);
    const volumeMax = Math.max(1, ...volumeByBodyPart.map(r => r.sets));

    // -- effort distribution (active block) -----------------------------------
    const effortDist = useMemo(() => {
      const counts = { easy: 0, good: 0, limit: 0, failed: 0 };
      let total = 0;
      for (const s of blockSessions) {
        for (const ex of (s.exercises || [])) {
          for (const set of (ex.sets || [])) {
            if (set?.effort && counts[set.effort] != null) {
              counts[set.effort] += 1;
              total += 1;
            }
          }
        }
      }
      return { counts, total };
    }, [blockSessions]);

    // -- energy balance from dailyMetrics ------------------------------------
    const energyBalance = useMemo(() => {
      const entries = Object.values(data.dailyMetrics || {})
        .filter(d => (d.caloriesEaten || 0) > 0 || (d.totalKcal || 0) > 0)
        .map(d => ({ x: d.date, y: (d.caloriesEaten || 0) - (d.totalKcal || 0) }));
      if (scope === 'block' && blockStart) {
        return entries.filter(e => inDateRange(e.x, blockStart, blockEnd));
      }
      return entries;
    }, [data.dailyMetrics, scope, blockStart, blockEnd]);

    // -- session intensity (Garmin) ------------------------------------------
    const intensitySessions = useMemo(() => {
      return scopedSessions
        .filter(s => s.garmin && (s.garmin.avgHr || s.garmin.duration))
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    }, [scopedSessions]);
    const hrSeries = intensitySessions.filter(s => s.garmin.avgHr > 0).map(s => ({ x: s.date, y: s.garmin.avgHr }));
    const durSeries = intensitySessions.filter(s => s.garmin.duration > 0).map(s => ({ x: s.date, y: s.garmin.duration }));

    // -- rest-discipline check -----------------------------------------------
    const rushed = useMemo(() => {
      const out = [];
      for (const s of scopedSessions) {
        const setCount = (s.exercises || []).reduce((sum, ex) => sum + (ex.sets || []).filter(Boolean).length, 0);
        const dur = s.garmin?.duration;
        if (setCount >= 12 && dur && dur < setCount * 2) {
          out.push({ date: s.date, day: s.day, setCount, duration: dur, expected: setCount * 2 });
        }
      }
      return out.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }, [scopedSessions]);

    // -- rest days surface ---------------------------------------------------
    const recentRestDays = useMemo(() => {
      const restDays = Object.values(data.restDays || {});
      const scoped = scope === 'block' && blockId ? restDays.filter(r => r.blockId === blockId) : restDays;
      return scoped.sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 8);
    }, [data.restDays, scope, blockId]);

    return (
      <div className="col gap-3">
        {/* scope toggle */}
        <div className="row gap-2">
          <button onClick={() => setScope('block')} className={scope === 'block' ? 'pill active' : 'pill'}>THIS BLOCK</button>
          <button onClick={() => setScope('all')} className={scope === 'all' ? 'pill active' : 'pill'}>ALL TIME</button>
          {scope === 'block' && activeBlock && (
            <div style={{ fontSize: 11, color: 'var(--mute)', marginLeft: 6 }}>
              {activeBlock.name} · {activeBlock.startDate} → {activeBlock.endDate || 'now'}
            </div>
          )}
        </div>

        {/* top counts */}
        <div className="grid-2">
          <div className="stat-card">
            <div className="stat-eyebrow">SESSIONS</div>
            <div className="stat-val">{scopedSessions.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-eyebrow">EXERCISES TRACKED</div>
            <div className="stat-val">{progressionList.length}</div>
          </div>
        </div>

        {/* volume by body part */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="barChart" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Volume by body part</span>
            <span style={{ fontSize: 11, color: 'var(--mute)' }}>· this block</span>
          </div>
          <div style={{ padding: 14 }}>
            {volumeByBodyPart.length === 0 ? (
              <div style={{ color: 'var(--mute)', fontSize: 12, textAlign: 'center', padding: 8 }}>No volume logged yet in this block.</div>
            ) : (
              <div className="col gap-2">
                {volumeByBodyPart.map(r => (
                  <BarRow key={r.bp} label={r.bp.toUpperCase()} value={r.sets} max={volumeMax} suffix=" sets" />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* effort distribution */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="activity" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Effort distribution</span>
            <span style={{ fontSize: 11, color: 'var(--mute)' }}>· this block</span>
          </div>
          <div style={{ padding: 14 }}>
            {effortDist.total === 0 ? (
              <div style={{ color: 'var(--mute)', fontSize: 12, textAlign: 'center', padding: 8 }}>No working sets logged yet.</div>
            ) : (
              <div className="col gap-2">
                {EFFORT_LEVELS.map(e => {
                  const count = effortDist.counts[e.id] || 0;
                  const pct = Math.round((count / effortDist.total) * 100);
                  const colorVar = e.cls === 'fail' ? 'var(--red)'
                                 : e.cls === 'limit' ? 'var(--amber)'
                                 : e.cls === 'good' ? 'var(--accent)' : 'var(--blue)';
                  return <BarRow key={e.id} label={`${e.label} (${pct}%)`} value={count} max={effortDist.total} color={colorVar} suffix=" sets" />;
                })}
                <div style={{ fontSize: 11, color: 'var(--mute)', marginTop: 6 }}>
                  Aim for the bulk of sets to land in GOOD. Heavy EASY % suggests under-loading; heavy FAIL % suggests too aggressive.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* energy balance */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="heart" size={16} color="var(--red-text)" />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Energy balance</span>
            <span style={{ fontSize: 11, color: 'var(--mute)' }}>· eaten − burned</span>
          </div>
          <div style={{ padding: 8 }}>
            <LineChart data={energyBalance} unit=" kcal" decimals={0} color="var(--amber)" fillColor="rgba(251,191,36,0.08)"
              emptyMessage="Log Daily check-ins on Profile with kcal eaten + burned to see balance." />
          </div>
        </div>

        {/* session intensity */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="heart" size={16} color="var(--red-text)" />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Session intensity</span>
            <span style={{ fontSize: 11, color: 'var(--mute)' }}>· Garmin</span>
          </div>
          <div className="grid-2" style={{ padding: 8, gap: 6 }}>
            <div>
              <div className="label" style={{ marginLeft: 6 }}>Avg HR</div>
              <LineChart data={hrSeries} unit=" bpm" decimals={0} color="var(--red)" emptyMessage="No Garmin HR logged." />
            </div>
            <div>
              <div className="label" style={{ marginLeft: 6 }}>Duration</div>
              <LineChart data={durSeries} unit=" min" decimals={0} color="var(--blue)" emptyMessage="No durations logged." />
            </div>
          </div>
        </div>

        {/* rest discipline */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="alertTriangle" size={16} color={rushed.length ? 'var(--amber-text)' : 'var(--mute)'} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Rest discipline</span>
            <span style={{ fontSize: 11, color: 'var(--mute)' }}>· ≥12 sets, &lt; 2 min avg = "rushed"</span>
          </div>
          <div style={{ padding: 14 }}>
            {rushed.length === 0 ? (
              <div style={{ color: 'var(--mute)', fontSize: 12, textAlign: 'center', padding: 8 }}>No rushed sessions flagged.</div>
            ) : (
              <div className="col gap-2">
                {rushed.map(r => (
                  <div key={r.date} className="row between mono" style={{ fontSize: 12, padding: '6px 0' }}>
                    <span style={{ color: 'var(--text)' }}>{r.date} ({r.day?.toUpperCase()})</span>
                    <span style={{ color: 'var(--amber-text)' }}>
                      {r.duration} min for {r.setCount} sets · target {r.expected}+
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* per-exercise progression — collapsible per exercise */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="trendUp" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Per-exercise progression</span>
          </div>
          {progressionList.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--mute)', fontSize: 13 }}>Log some sessions first to see progress.</div>
          ) : (
            <div>
              {progressionList.map(({ exercise, history }, idx) => {
                const isExpanded = !!expandedRows[exercise.id];
                const series = history.map(h => ({ x: h.date, y: h.sets?.[0]?.weight ?? 0 }));
                const unit = exercise.loadType === 'plate' ? 'kg/s' : 'kg';
                return (
                  <div key={exercise.id} style={{ borderTop: idx === 0 ? 'none' : '1px solid var(--border-soft)' }}>
                    <button
                      onClick={() => toggleRow(exercise.id)}
                      style={{ width: '100%', padding: 12, background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--text)' }}
                    >
                      <div className="row gap-2" style={{ alignItems: 'center' }}>
                        <span className="code-tag">{exercise.code}</span>
                        <span style={{ fontSize: 13, fontWeight: 700, flex: 1, minWidth: 0 }} className="truncate">{exercise.name}</span>
                        <span style={{ color: 'var(--mute)', fontSize: 11 }}>{history.length} entr{history.length === 1 ? 'y' : 'ies'}</span>
                        <span style={{ color: 'var(--mute)' }}><Icon name={isExpanded ? 'chevronUp' : 'chevronDown'} size={14} /></span>
                      </div>
                    </button>
                    {isExpanded && (
                      <div style={{ padding: '0 12px 12px' }}>
                        <LineChart data={series} unit={unit} decimals={1} color="var(--accent)" fillColor="rgba(163,230,53,0.06)" height={80} />
                        <div className="col gap-1" style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-soft)' }}>
                          {history.slice().reverse().map((h, i) => {
                            const firstSet = h.sets?.[0];
                            const weightLabel = firstSet ? formatWeight(firstSet, exercise.loadType) : '—';
                            const reps = (h.sets || []).map(s => s?.reps ?? '—').join(',');
                            const efforts = (h.sets || []).map(s => {
                              const eff = EFFORT_LEVELS.find(e => e.id === s?.effort);
                              return eff?.label || (s?.effort || '—').toUpperCase();
                            }).join('-');
                            return (
                              <div key={`${h.date}-${i}`} className="mono" style={{ fontSize: 11, lineHeight: 1.6 }}>
                                <span style={{ color: 'var(--mute)' }}>{h.date}</span>
                                <span style={{ color: 'var(--mute)' }}> · </span>
                                <span style={{ color: 'var(--text)' }}>{weightLabel} × {reps}</span>
                                <span style={{ color: 'var(--mute)' }}> · </span>
                                <span style={{ color: 'var(--dim)' }}>{efforts}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* rest days surface */}
        {recentRestDays.length > 0 && (
          <div className="card">
            <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
              <Icon name="coffee" size={16} />
              <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Rest days logged</span>
            </div>
            <div style={{ padding: 8 }} className="col gap-1">
              {recentRestDays.map((r, i) => (
                <div key={i} className="row between mono" style={{ fontSize: 11, padding: '6px 8px' }}>
                  <span style={{ color: 'var(--mute)' }}>{r.date}</span>
                  <span style={{ color: 'var(--dim)' }}>
                    {r.activity} · {r.duration || 0}min · {r.steps || 0} steps
                    {r.homeRoutine ? ' · ✓home' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  window.TL.components.StatsTab = StatsTab;
})();
