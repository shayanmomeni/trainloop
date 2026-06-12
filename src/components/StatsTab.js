// Stats tab — prioritized dashboard.
//
// Date range toggle (7d / 30d / 90d / all time) at top scopes most sections,
// EXCEPT the Calendar grid (always last 30 days) and Beach body progress
// (always all-time so the journey arc stays visible).
//
// Section order:
//   1. Beach body progress      — weight line vs 75kg target, current/Δ/weekly-rate
//   2. Calendar grid (30 days)  — colored cells: lime=workout, blue=rest, gray=empty
//   3. Volume vs target         — weekly sets/body-part vs program target, colored bars
//   4. Per-exercise progression — collapsible rows with ↑→↓ trend (last 3 entries)
//   5. Effort distribution      — EASY/GOOD/LIMIT/FAIL share with coaching footer
//   6. Session intensity        — auto-shown once 3+ Garmin sessions exist
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useMemo } = React;
  const { Icon, LineChart } = window.TL.components;
  const { PROGRAM, EFFORT_LEVELS } = window.TL;
  const { formatWeight, isoDate, parseISODate, shiftISO, dayOfWeek, titleCase } = window.TL.utils;
  const { getActiveProgramDays, getProgramDaysById, listAllPrograms } = window.TL.blocks;

  // Hardcoded for now; future: pull from active block.goal or profile.targetWeightKg.
  const TARGET_WEIGHT_KG = 75;

  // --- body-part classifier -------------------------------------------------
  // Fallback heuristic over exercise names — explicit ex.bodyPart (now set on
  // every built-in exercise) always wins at the call sites.
  const BODY_PART_ORDER = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'calves', 'core', 'forearms', 'other'];
  function bodyPartOf(ex) {
    const n = (ex?.name || '').toLowerCase();
    if (/wrist/.test(n))                                       return 'forearms';
    // Rear-delt work (reverse fly / butterfly reverse / face pull) is
    // shoulders, not back — checked before the back regex catches it.
    if (/lateral|shoulder|face pull|rear|reverse fly|butterfly reverse/.test(n)) return 'shoulders';
    if (/triceps|tri.*extension/.test(n))                                        return 'triceps';
    if (/biceps|hammer/.test(n))                               return 'biceps';
    if (/chest|crossover/.test(n))                             return 'chest';
    if (/pull|row|butterfly/.test(n))                          return 'back';
    if (/calf/.test(n))                                        return 'calves';
    if (/leg press|leg curl|leg extension|hackenschmidt|booty|abduction/.test(n)) return 'legs';
    if (/crunch|leg raise|dead bug|hollow/.test(n))            return 'core';
    return 'other';
  }

  // Tonnage = Σ(weight × reps) per set — weights can differ across sets
  // (drop sets, back-off sets), so set 1's weight can't stand in for all.
  function tonnage(h) {
    return (h?.sets || []).reduce((sum, s) => sum + ((s?.weight || 0) * (s?.reps || 0)), 0);
  }

  function trendFor(historyInScope) {
    if (!historyInScope || historyInScope.length < 2) return 'flat';
    const last3 = historyInScope.slice(-3);
    const t0 = tonnage(last3[0]);
    const tN = tonnage(last3[last3.length - 1]);
    const ref = Math.max(1, t0);
    const ratio = (tN - t0) / ref;
    if (ratio > 0.02) return 'up';
    if (ratio < -0.02) return 'down';
    return 'flat';
  }

  function StatsTab({ data, onJumpToDate }) {
    const [range, setRange] = useState('30d');
    const [expandedRows, setExpandedRows] = useState({});
    const toggleRow = (id) => setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));

    const today = isoDate();
    const rangeDays = range === 'all' ? null : { '7d': 7, '30d': 30, '90d': 90 }[range];
    const cutoff = rangeDays != null ? shiftISO(today, -(rangeDays - 1)) : null;
    const inScope = (date) => !cutoff || (date && date >= cutoff);

    // --- session/measurement collections -------------------------------------
    const allSessions = useMemo(() => Object.values(data.sessions || {}), [data.sessions]);
    const scopedSessions = useMemo(() => allSessions.filter(s => inScope(s.date)), [allSessions, cutoff]);

    const weeksInScope = useMemo(() => {
      if (rangeDays != null) return rangeDays / 7;
      // 'all' — span from first to last session date inclusive
      if (!allSessions.length) return 1;
      const dates = allSessions.map(s => s.date).filter(Boolean).sort();
      if (!dates.length) return 1;
      const days = (parseISODate(dates[dates.length - 1]) - parseISODate(dates[0])) / 86400000 + 1;
      return Math.max(1, days / 7);
    }, [rangeDays, allSessions]);

    // --- 1. Beach body progress ----------------------------------------------
    // Source: ONLY data.measurements (written exclusively by MeasurementsTab's
    // saveEntry). No fallback, no other read path. If the Body tab shows
    // "No measurements yet" the user's data.measurements is {} and this
    // filter returns []. To audit yourself in the browser: DevTools →
    // Application → IndexedDB → trainloop-db → kv → trainloop-data →
    // expand `measurements` — if any entries are there, that's where the
    // weight comes from.
    const sortedMeasurements = useMemo(() => {
      return Object.values(data.measurements || {})
        .filter(m =>
          m
          && typeof m === 'object'
          && typeof m.weightKg === 'number'
          && Number.isFinite(m.weightKg)
          && m.weightKg > 0
          && typeof m.date === 'string'
          && m.date.length > 0
        )
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date));
    }, [data.measurements]);

    const bodyStats = useMemo(() => {
      if (sortedMeasurements.length === 0) return null;
      const first = sortedMeasurements[0];
      const last = sortedMeasurements[sortedMeasurements.length - 1];
      const weeklyRate = sortedMeasurements.length >= 2
        ? (() => {
            const days = (parseISODate(last.date) - parseISODate(first.date)) / 86400000;
            if (days <= 0) return null;
            return (last.weightKg - first.weightKg) / (days / 7);
          })()
        : null;
      const toGo = last.weightKg - TARGET_WEIGHT_KG;
      return { current: last.weightKg, toGo, weeklyRate };
    }, [sortedMeasurements]);

    const weightSeries = sortedMeasurements.map(m => ({ x: m.date, y: m.weightKg }));

    // --- 2. Calendar grid (last 30 days fixed) -------------------------------
    // Cells are capped at today's date — no future positions are ever
    // generated (no trailing empty cells either; the last row can be partial).
    const calendarCells = useMemo(() => {
      const sessionsByDate = {};
      const restsByDate = {};
      for (const s of allSessions)            if (s.date) sessionsByDate[s.date] = s;
      for (const r of Object.values(data.restDays || {})) if (r.date) restsByDate[r.date] = r;

      const cells = [];
      const todayD = parseISODate(today);
      const todayMs = todayD.getTime();
      const startD = new Date(todayD);
      startD.setDate(todayD.getDate() - 29); // 30 days inclusive
      // leading empty cells to align to weekday (Sunday-start week)
      for (let i = 0; i < startD.getDay(); i++) cells.push({ empty: true, key: `lead-${i}` });
      for (let i = 0; i < 30; i++) {
        const d = new Date(startD);
        d.setDate(startD.getDate() + i);
        if (d.getTime() > todayMs) break; // safety: never render future cells
        const iso = isoDate(d);
        const sess = sessionsByDate[iso];
        const rest = restsByDate[iso];
        let color = 'gray';
        if (sess?.completed) color = 'lime';
        else if (sess) color = 'partial';   // started but not finished
        else if (rest) color = 'blue';
        cells.push({ date: iso, dayNum: d.getDate(), monthFirst: d.getDate() === 1, color, key: iso });
      }
      // intentionally NO trailing-empty pad — the last row stops at today.
      return cells;
    }, [allSessions, data.restDays, today]);

    const monthsSpanned = useMemo(() => {
      const seen = new Set();
      const labels = [];
      for (const cell of calendarCells) {
        if (cell.empty) continue;
        const d = parseISODate(cell.date);
        const label = d.toLocaleString('en-US', { month: 'short' });
        if (!seen.has(label)) { seen.add(label); labels.push(label); }
      }
      return labels;
    }, [calendarCells]);

    // --- 3. Volume vs target -------------------------------------------------
    // Target is derived from the ACTIVE program, not always the built-in.
    const activeProgramDays = useMemo(() => getActiveProgramDays(data), [data?.blocks, data?.programs]);
    const weeklyTarget = useMemo(() => {
      const t = {};
      for (const day of Object.values(activeProgramDays || {})) {
        for (const ex of (day.exercises || [])) {
          const bp = ex.bodyPart || bodyPartOf(ex);
          t[bp] = (t[bp] || 0) + (ex.sets || 0);
        }
      }
      return t;
    }, [activeProgramDays]);

    // "Volume vs target" is always a weekly question, so this section uses
    // a fixed last-7-days window regardless of the date toggle. Previously
    // dividing by the toggle's window-weeks gave misleading rates like
    // "1.9/13 sets/wk" when the user just had 1 week of data inside a 30-day
    // scope.
    const last7Cutoff = useMemo(() => shiftISO(today, -6), [today]);
    const observedSetsThisWeek = useMemo(() => {
      const o = {};
      for (const s of allSessions) {
        if (!s.date || s.date < last7Cutoff) continue;
        // Each session lives under whichever program was active at its
        // creation — resolved via s.programRef (defaults to built-in).
        const programDays = getProgramDaysById(data, s.programRef);
        for (let i = 0; i < (s.exercises || []).length; i++) {
          const sessEx = s.exercises[i];
          const def = programDays?.[s.day]?.exercises?.[i];
          if (!def) continue;
          // Replacement overrides body part if set; else prefer explicit
          // def.bodyPart from the program, falling back to the heuristic.
          const bp = sessEx?.replacement?.bodyPart || def.bodyPart || bodyPartOf(def);
          const cnt = (sessEx.sets || []).filter(Boolean).length;
          o[bp] = (o[bp] || 0) + cnt;
        }
      }
      return o;
    }, [allSessions, last7Cutoff, data]);

    const volumeRows = useMemo(() => {
      return BODY_PART_ORDER
        .filter(bp => (weeklyTarget[bp] || 0) > 0)
        .map(bp => {
          const target = weeklyTarget[bp];
          const actual = observedSetsThisWeek[bp] || 0;
          const pct = target > 0 ? actual / target : 0;
          return { bp, target, actual, pct };
        });
    }, [weeklyTarget, observedSetsThisWeek]);

    const totalSetsThisWeek = useMemo(
      () => Object.values(observedSetsThisWeek).reduce((s, n) => s + n, 0),
      [observedSetsThisWeek]
    );

    // --- 4. Per-exercise progression ----------------------------------------
    // Iterate exercises across ALL programs (built-in + imported customs) so
    // history under any exercise.id can be matched back to its definition.
    const allExercises = useMemo(() => {
      const out = [];
      const seen = new Set();
      for (const p of listAllPrograms(data)) {
        for (const day of Object.values(p.days || {})) {
          for (const ex of (day.exercises || [])) {
            if (!ex?.id || seen.has(ex.id)) continue;
            seen.add(ex.id);
            out.push(ex);
          }
        }
      }
      return out;
    }, [data?.programs]);
    const progressionList = useMemo(() => {
      const out = allExercises.map(ex => {
        const full = data.history?.[ex.id] || [];
        const scoped = full.filter(h => inScope(h.date));
        return { exercise: ex, history: scoped };
      }).filter(p => p.history.length > 0);
      out.sort((a, b) => (b.history[b.history.length - 1].date || '').localeCompare(a.history[a.history.length - 1].date || ''));
      return out;
    }, [allExercises, data.history, cutoff]);

    // --- 5. Effort distribution ---------------------------------------------
    const effortDist = useMemo(() => {
      const counts = { easy: 0, good: 0, limit: 0, failed: 0 };
      let total = 0;
      for (const s of scopedSessions) {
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
    }, [scopedSessions]);

    // --- 6. Session intensity (gated) ---------------------------------------
    const garminSessions = useMemo(() => {
      return scopedSessions
        .filter(s => s.garmin && (s.garmin.avgHr || s.garmin.duration))
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    }, [scopedSessions]);
    const showIntensity = garminSessions.length >= 3;
    const hrSeries = garminSessions.filter(s => s.garmin.avgHr > 0).map(s => ({ x: s.date, y: s.garmin.avgHr }));
    const durSeries = garminSessions.filter(s => s.garmin.duration > 0).map(s => ({ x: s.date, y: s.garmin.duration }));

    // --- render --------------------------------------------------------------
    return (
      <div className="col gap-3">
        {/* Date range toggle */}
        <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
          {[
            { id: '7d',  label: '7 days' },
            { id: '30d', label: '30 days' },
            { id: '90d', label: '90 days' },
            { id: 'all', label: 'All time' },
          ].map(opt => (
            <button key={opt.id} onClick={() => setRange(opt.id)}
              className={range === opt.id ? 'pill active' : 'pill'}>{opt.label}</button>
          ))}
        </div>

        {/* 1. Beach body progress */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="trendUp" size={16} color="var(--accent)" />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Beach body progress</span>
            <span style={{ fontSize: 13, color: 'var(--mute)', marginLeft: 'auto' }}>target {TARGET_WEIGHT_KG}kg</span>
          </div>
          {bodyStats ? (
            <div>
              <div className="row gap-3" style={{ padding: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div>
                  <div className="hdr-eyebrow">Current</div>
                  <div className="mono" style={{ fontSize: 28, fontWeight: 900, color: 'var(--text)', lineHeight: 1.1 }}>{bodyStats.current.toFixed(1)}<span style={{ fontSize: 14, color: 'var(--mute)' }}>kg</span></div>
                </div>
                <div>
                  <div className="hdr-eyebrow">To go</div>
                  <div className="mono" style={{ fontSize: 18, fontWeight: 800, color: bodyStats.toGo > 0 ? 'var(--amber-text)' : 'var(--accent-text)' }}>
                    {bodyStats.toGo > 0 ? '−' : '+'}{Math.abs(bodyStats.toGo).toFixed(1)}<span style={{ fontSize: 13, color: 'var(--mute)' }}>kg</span>
                  </div>
                </div>
                <div>
                  <div className="hdr-eyebrow">Weekly avg</div>
                  <div className="mono" style={{ fontSize: 18, fontWeight: 800, color: bodyStats.weeklyRate == null ? 'var(--mute)' : (bodyStats.weeklyRate < 0 ? 'var(--accent-text)' : 'var(--amber-text)') }}>
                    {bodyStats.weeklyRate == null
                      ? '—'
                      : `${bodyStats.weeklyRate > 0 ? '+' : ''}${bodyStats.weeklyRate.toFixed(2)}`
                    }<span style={{ fontSize: 13, color: 'var(--mute)' }}>kg/wk</span>
                  </div>
                </div>
              </div>
              <div style={{ padding: 8 }}>
                <LineChart
                  data={weightSeries}
                  unit="kg"
                  decimals={1}
                  height={140}
                  color="var(--accent)"
                  fillColor="rgba(14,117,105,0.06)"
                  referenceLines={[{ y: TARGET_WEIGHT_KG, color: 'var(--amber)', label: `target ${TARGET_WEIGHT_KG}kg` }]}
                />
              </div>
            </div>
          ) : (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--mute)', fontSize: 13 }}>
              Log weight on the Body tab to track progress.
            </div>
          )}
        </div>

        {/* 2. Calendar grid (last 30 days) */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="calendar" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Last 30 days</span>
            <span style={{ fontSize: 13, color: 'var(--mute)', marginLeft: 'auto' }}>tap a day to open it</span>
          </div>
          <div style={{ padding: 12 }}>
            {monthsSpanned.length > 0 && (
              <div className="row gap-2" style={{ fontSize: 12, fontWeight: 800, color: 'var(--mute)', marginBottom: 8, justifyContent: 'center' }}>
                {monthsSpanned.map((m, i) => (
                  <span key={m}>{m}{i < monthsSpanned.length - 1 ? ' ·' : ''}</span>
                ))}
              </div>
            )}
            <div className="cal-grid" style={{ marginBottom: 6 }}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => (
                <div key={`wd-${i}`} style={{ textAlign: 'center', fontSize: 12, fontWeight: 700, color: 'var(--text-faint)' }}>{w}</div>
              ))}
            </div>
            <div className="cal-grid">
              {calendarCells.map(cell => (
                cell.empty
                  ? <div key={cell.key} className="cal-cell cal-empty" />
                  : (
                    <button key={cell.key} className={`cal-cell cal-${cell.color}`}
                      onClick={() => onJumpToDate?.(cell.date)} title={cell.date}>
                      {cell.dayNum}
                    </button>
                  )
              ))}
            </div>
            <div className="row gap-3" style={{ marginTop: 10, fontSize: 12, color: 'var(--mute)', flexWrap: 'wrap' }}>
              <span className="row gap-1" style={{ alignItems: 'center' }}><span className="cal-legend cal-lime" />Workout</span>
              <span className="row gap-1" style={{ alignItems: 'center' }}><span className="cal-legend cal-partial" />In progress</span>
              <span className="row gap-1" style={{ alignItems: 'center' }}><span className="cal-legend cal-blue" />Rest day</span>
              <span className="row gap-1" style={{ alignItems: 'center' }}><span className="cal-legend cal-gray" />Empty</span>
            </div>
          </div>
        </div>

        {/* 3. This week's volume vs target — fixed 7-day window */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="barChart" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>This week's volume</span>
            <span style={{ fontSize: 13, color: 'var(--mute)', marginLeft: 'auto' }}>last 7 days · vs plan target</span>
          </div>
          <div style={{ padding: 14 }}>
            {totalSetsThisWeek === 0 ? (
              <div style={{ color: 'var(--mute)', fontSize: 12, textAlign: 'center', padding: 8 }}>No working sets logged in the last 7 days.</div>
            ) : (
              <div className="col gap-2">
                {volumeRows.map(r => {
                  // §2.5: success ≥100% · warning 70–99% · danger <70%.
                  const color = r.pct >= 1 ? 'var(--success)' : r.pct >= 0.7 ? 'var(--warning)' : 'var(--danger)';
                  return (
                    <div key={r.bp} className="col gap-1" style={{ padding: '5px 0' }}>
                      <div className="row between">
                        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{titleCase(r.bp)}</span>
                        <span className="mono" style={{ fontSize: 13, fontWeight: 600, color }}>
                          {r.actual} / {r.target} sets
                        </span>
                      </div>
                      <div style={{ height: 6, background: 'rgba(29,28,25,0.06)', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ width: `${Math.min(100, r.pct * 100)}%`, height: '100%', borderRadius: 3, background: color, transition: 'width 0.25s ease' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 4. Per-exercise progression — collapsible with trend arrow */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="trendUp" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Per-exercise progression</span>
            <span style={{ fontSize: 13, color: 'var(--mute)', marginLeft: 'auto' }}>tap to expand</span>
          </div>
          {progressionList.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: 'var(--mute)', fontSize: 13 }}>No history in this window.</div>
          ) : (
            <div>
              {progressionList.map(({ exercise, history }, idx) => {
                const isExpanded = !!expandedRows[exercise.id];
                const trend = trendFor(history);
                const trendGlyph = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
                // §2.5: trend badge tinted success / neutral / danger.
                const trendColor = trend === 'up' ? 'var(--success)' : trend === 'down' ? 'var(--danger)' : 'var(--text-dim)';
                const trendBg = trend === 'up' ? 'rgba(18,138,69,0.12)' : trend === 'down' ? 'rgba(217,52,43,0.12)' : 'rgba(29,28,25,0.05)';
                // Mono delta: top-set weight, first vs last entry in scope.
                const wOf = (h) => (h?.sets || []).reduce((m, s) => Math.max(m, s?.weight ?? 0), 0);
                const delta = history.length >= 2 ? +(wOf(history[history.length - 1]) - wOf(history[0])).toFixed(2) : 0;
                const deltaLabel = delta === 0 ? '±0' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} kg`;
                const series = history.map(h => ({ x: h.date, y: h.sets?.[0]?.weight ?? 0 }));
                const unit = exercise.loadType === 'plate' ? 'kg/s' : 'kg';
                return (
                  <div key={exercise.id} style={{ borderTop: idx === 0 ? 'none' : '1px solid var(--border-soft)' }}>
                    <button onClick={() => toggleRow(exercise.id)}
                      style={{ width: '100%', padding: '13px 12px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--text)' }}>
                      <div className="row gap-2" style={{ alignItems: 'center' }}>
                        <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: 9, background: trendBg, color: trendColor, display: 'inline-grid', placeItems: 'center', fontSize: 14, fontWeight: 800 }}>{trendGlyph}</span>
                        <span style={{ fontSize: 14, fontWeight: 600, flex: 1, minWidth: 0 }} className="truncate">{exercise.name}</span>
                        <span className="mono" style={{ color: trendColor, fontSize: 13, fontWeight: 600 }}>{deltaLabel}</span>
                        <span style={{ color: 'var(--mute)' }}><Icon name={isExpanded ? 'chevronUp' : 'chevronDown'} size={14} /></span>
                      </div>
                    </button>
                    {isExpanded && (
                      <div style={{ padding: '0 12px 12px' }}>
                        <LineChart data={series} unit={unit} decimals={1} color="var(--accent)" fillColor="rgba(14,117,105,0.06)" height={80} />
                        <div className="col gap-1" style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-soft)' }}>
                          {history.slice().reverse().map((h, i) => {
                            const firstSet = h.sets?.[0];
                            const weightLabel = firstSet ? formatWeight(firstSet, exercise.loadType) : '—';
                            const reps = (h.sets || []).map(s => s?.reps ?? '—').join(',');
                            const efforts = (h.sets || []).map(s => {
                              const eff = EFFORT_LEVELS.find(e => e.id === s?.effort);
                              return eff?.label || titleCase(s?.effort || '—');
                            }).join('-');
                            return (
                              <div key={`${h.date}-${i}`} className="mono" style={{ fontSize: 13, lineHeight: 1.6 }}>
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

        {/* 5. Effort distribution */}
        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="activity" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Effort distribution</span>
          </div>
          <div style={{ padding: 14 }}>
            {effortDist.total === 0 ? (
              <div style={{ color: 'var(--mute)', fontSize: 12, textAlign: 'center', padding: 8 }}>No working sets logged in this window.</div>
            ) : (
              <div className="col gap-2">
                {EFFORT_LEVELS.map(e => {
                  const count = effortDist.counts[e.id] || 0;
                  const pct = effortDist.total > 0 ? Math.round((count / effortDist.total) * 100) : 0;
                  const barColor = e.cls === 'fail' ? 'var(--red)'
                                 : e.cls === 'limit' ? 'var(--amber)'
                                 : e.cls === 'good' ? 'var(--accent)' : 'var(--blue)';
                  return (
                    <div key={e.id} className="col gap-1" style={{ paddingBottom: 4 }}>
                      <div className="row between" style={{ fontSize: 11 }}>
                        <span style={{ color: 'var(--dim)' }}>{e.label} ({pct}%)</span>
                        <span className="mono" style={{ color: 'var(--text)' }}>{count} sets</span>
                      </div>
                      <div style={{ height: 6, background: 'var(--card)', borderRadius: 999, overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: barColor, transition: 'width 0.25s ease' }} />
                      </div>
                    </div>
                  );
                })}
                <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 6, lineHeight: 1.5 }}>
                  Aim for the bulk in GOOD. Heavy EASY = under-loading. Heavy FAIL = too aggressive.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 6. Session intensity — auto-shown once 3+ Garmin sessions exist */}
        {showIntensity && (
          <div className="card">
            <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
              <Icon name="heart" size={16} color="var(--red-text)" />
              <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Session intensity</span>
              <span style={{ fontSize: 13, color: 'var(--mute)', marginLeft: 'auto' }}>{garminSessions.length} Garmin sessions</span>
            </div>
            <div className="grid-2" style={{ padding: 8, gap: 6 }}>
              <div>
                <div className="label" style={{ marginLeft: 6 }}>Avg HR</div>
                <LineChart data={hrSeries} unit=" bpm" decimals={0} color="var(--red)" emptyMessage="No HR logged." />
              </div>
              <div>
                <div className="label" style={{ marginLeft: 6 }}>Duration</div>
                <LineChart data={durSeries} unit=" min" decimals={0} color="var(--blue)" emptyMessage="No durations." />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  window.TL.components.StatsTab = StatsTab;
})();
