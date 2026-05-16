// Root component: auth gate, tab router, data hooks, fixed bottom UI.
// The actual ReactDOM render call lives at the bottom of this file.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect, useCallback } = React;
  const {
    Icon, PasswordGate, TrainTab, StatsTab, ExportTab, ProfileTab, MeasurementsTab, HomeRoutineTab,
    SessionBottomBar, EffortInfoModal, EndSessionModal,
  } = window.TL.components;
  const { PROGRAM } = window.TL;
  const { isoDate, getCurrentDay, dayOfWeek, parseISODate, shiftISO } = window.TL.utils;
  const { loadAll, saveAll, AUTH_KEY, HISTORY_CAP } = window.TL.storage;
  const { ensureBlocksMigrated, getActiveBlock, BUILTIN_BLOCK } = window.TL.blocks;

  function App() {
    const [authed, setAuthed] = useState(() => {
      try { return localStorage.getItem(AUTH_KEY) === 'ok'; } catch { return false; }
    });
    const [tab, setTab] = useState('train');
    const [day, setDay] = useState(getCurrentDay());
    // viewDate decouples WHICH DATE the Train tab is showing from "today".
    // Day picker still picks the workout template; date stepper picks the date.
    // Auto-create only happens on today's date; past/future dates need an
    // explicit "+ Add workout" action.
    const [viewDate, setViewDate] = useState(isoDate());
    const [data, setData] = useState(null);
    const [showInfo, setShowInfo] = useState(false);
    const [showGarmin, setShowGarmin] = useState(false);

    useEffect(() => {
      if (!authed) return;
      let cancelled = false;
      (async () => {
        const loaded = await loadAll();
        const migrated = ensureBlocksMigrated(loaded);
        if (cancelled) return;
        setData(migrated);
        if (migrated !== loaded) saveAll(migrated);
      })();
      return () => { cancelled = true; };
    }, [authed]);

    const programDay = PROGRAM[day];
    const today = isoDate();
    const isToday = viewDate === today;
    const sessionKey = `${viewDate}:${day}`;
    const restKey = `${viewDate}:${day}`;

    useEffect(() => {
      // Auto-create only for today. Past/future dates need an explicit add
      // action so the user doesn't litter storage with phantom empty sessions
      // while just browsing.
      if (!isToday) return;
      if (!data || !programDay || programDay.isRest) return;
      if (!data.sessions[sessionKey]) {
        const activeBlock = getActiveBlock(data) || BUILTIN_BLOCK;
        const fresh = {
          date: viewDate,
          day,
          blockId: activeBlock.id,
          startTime: Date.now(),
          exercises: programDay.exercises.map(ex => ({
            id: ex.id,
            loadType: ex.loadType,
            warmups: [null, null, null],
            sets: Array(ex.sets).fill(null),
          })),
          garmin: null,
        };
        const next = { ...data, sessions: { ...data.sessions, [sessionKey]: fresh } };
        setData(next);
        saveAll(next);
      }
    }, [data, day, sessionKey, programDay, isToday, viewDate]);

    // Date stepper: changing date auto-snaps the day picker to match that
    // date's day-of-week (user can still override afterwards).
    const goPrevDate = useCallback(() => {
      const next = shiftISO(viewDate, -1);
      setViewDate(next);
      setDay(dayOfWeek(parseISODate(next)));
    }, [viewDate]);
    const goNextDate = useCallback(() => {
      const next = shiftISO(viewDate, +1);
      setViewDate(next);
      setDay(dayOfWeek(parseISODate(next)));
    }, [viewDate]);
    const goToday = useCallback(() => {
      const t = isoDate();
      setViewDate(t);
      setDay(getCurrentDay());
    }, []);

    // Jump from Stats calendar cell → Train tab focused on that date. If
    // there's an existing session/restDay for the date, snap day to its
    // recorded day-template; otherwise use the calendar day-of-week.
    const handleJumpToDate = useCallback((iso) => {
      const sessForDate = Object.values(data?.sessions || {}).find(s => s.date === iso);
      const restForDate = Object.values(data?.restDays || {}).find(r => r.date === iso);
      const dayKey = sessForDate?.day || restForDate?.day || dayOfWeek(parseISODate(iso));
      setViewDate(iso);
      setDay(dayKey);
      setTab('train');
    }, [data]);

    const session = data?.sessions?.[sessionKey];
    const restLog = data?.restDays?.[restKey];

    const updateData = useCallback((updater) => {
      setData(prev => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveAll(next);
        return next;
      });
    }, []);

    // Manual session creation for past/future dates ("+ ADD WORKOUT" button).
    const handleAddSession = useCallback(() => {
      updateData(prev => {
        if (prev.sessions[sessionKey]) return prev;
        if (!programDay || programDay.isRest) return prev;
        const activeBlock = getActiveBlock(prev) || BUILTIN_BLOCK;
        const fresh = {
          date: viewDate,
          day,
          blockId: activeBlock.id,
          startTime: Date.now(),
          exercises: programDay.exercises.map(ex => ({
            id: ex.id,
            loadType: ex.loadType,
            warmups: [null, null, null],
            sets: Array(ex.sets).fill(null),
          })),
          garmin: null,
        };
        return { ...prev, sessions: { ...prev.sessions, [sessionKey]: fresh } };
      });
    }, [sessionKey, viewDate, day, programDay, updateData]);

    const handleSetSave = useCallback((exIdx, setIdx, setData) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        // Support out-of-bounds setIdx — once FINISH has compacted the array,
        // editable "ghost" slots beyond the stored length need to be writable.
        const newExercises = sess.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          const newSets = [...(ex.sets || [])];
          while (newSets.length <= setIdx) newSets.push(null);
          newSets[setIdx] = setData;
          return { ...ex, sets: newSets };
        });
        const newSess = { ...sess, exercises: newExercises };
        let newHistory = prev.history;

        const def = programDay.exercises[exIdx];
        const setsArr = newExercises[exIdx].sets;
        const filledSets = setsArr.filter(Boolean);
        // Snapshot history on every save (not just allFilled) so edits after
        // FINISH keep stats fresh. Mid-session entries are filtered out for
        // suggestion logic in ExerciseCard via a date check.
        if (filledSets.length > 0) {
          const existing = prev.history[def.id] || [];
          const today = viewDate;
          const filtered = existing.filter(h => h.date !== today);
          const updated = [...filtered, {
            date: today,
            loadType: def.loadType,
            sets: filledSets,
          }].slice(-HISTORY_CAP);
          newHistory = { ...prev.history, [def.id]: updated };
        }

        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: newSess },
          history: newHistory,
        };
      });
    }, [sessionKey, programDay, updateData]);

    const handleWarmupSave = useCallback((exIdx, warmupIdx, wdata) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const newExercises = sess.exercises.map((ex, i) =>
          i === exIdx ? { ...ex, warmups: ex.warmups.map((w, wi) => wi === warmupIdx ? wdata : w) } : ex
        );
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, exercises: newExercises } },
        };
      });
    }, [sessionKey, updateData]);

    const handleSetDelete = useCallback((exIdx, setIdx) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const newExercises = sess.exercises.map((ex, i) =>
          i === exIdx ? { ...ex, sets: ex.sets.map((s, si) => si === setIdx ? null : s) } : ex
        );
        const def = programDay.exercises[exIdx];
        const today = viewDate;
        const setsAfter = newExercises[exIdx].sets.filter(Boolean);
        const existing = prev.history[def.id] || [];
        const withoutToday = existing.filter(h => h.date !== today);
        // Rewrite today's snapshot with the surviving sets; if nothing left, drop it.
        const newHistory = setsAfter.length > 0
          ? { ...prev.history, [def.id]: [...withoutToday, {
              date: today, loadType: def.loadType, sets: setsAfter,
            }].slice(-HISTORY_CAP) }
          : (withoutToday.length === existing.length
              ? prev.history
              : { ...prev.history, [def.id]: withoutToday });
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, exercises: newExercises } },
          history: newHistory,
        };
      });
    }, [sessionKey, programDay, updateData]);

    const handleWarmupDelete = useCallback((exIdx, warmupIdx) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const newExercises = sess.exercises.map((ex, i) =>
          i === exIdx ? { ...ex, warmups: ex.warmups.map((w, wi) => wi === warmupIdx ? null : w) } : ex
        );
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, exercises: newExercises } },
        };
      });
    }, [sessionKey, updateData]);

    // FINISH = done. Drops null set slots, flags completed: true (which
    // toggles the "Workout logged" pill on the Train tab), writes garmin
    // payload (or null on Skip), and snapshots history for any exercise that
    // has at least one logged set — even partial sessions land in stats.
    // Editing afterwards is fully allowed; this isn't a lock.
    const handleFinish = useCallback((gdata) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const compactedExercises = (sess.exercises || []).map(ex => ({
          ...ex,
          sets: (ex.sets || []).filter(Boolean),
        }));
        const today = viewDate;
        let history = prev.history || {};
        compactedExercises.forEach((ex, i) => {
          const def = programDay?.exercises?.[i];
          if (!def || !ex.sets.length) return;
          const existing = history[def.id] || [];
          const filtered = existing.filter(h => h.date !== today);
          const updated = [...filtered, {
            date: today,
            loadType: def.loadType,
            sets: ex.sets,
          }].slice(-HISTORY_CAP);
          history = { ...history, [def.id]: updated };
        });
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: {
            ...sess,
            exercises: compactedExercises,
            garmin: gdata,
            completed: true,
            completedAt: sess.completedAt || Date.now(),
          } },
          history,
        };
      });
    }, [sessionKey, programDay, updateData]);

    const handleRestSave = useCallback((rdata) => {
      updateData(prev => {
        const activeBlock = getActiveBlock(prev) || BUILTIN_BLOCK;
        return {
          ...prev,
          restDays: { ...prev.restDays, [restKey]: { date: viewDate, day, blockId: activeBlock.id, ...rdata } },
        };
      });
    }, [restKey, day, updateData]);

    const handleLogout = () => {
      try { localStorage.removeItem(AUTH_KEY); } catch {}
      setAuthed(false);
    };

    if (!authed) return <PasswordGate onUnlock={() => setAuthed(true)} />;
    if (!data) return <div className="gate"><div style={{ color: 'var(--mute)' }}>Loading...</div></div>;

    const dateLabel = parseISODate(viewDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const histories = data.history || {};

    return (
      <div className="app">
        <div className="container">
          <div className="row between" style={{ marginBottom: 14, alignItems: 'flex-start' }}>
            <div>
              {tab === 'train' ? (
                <div className="row" style={{ alignItems: 'baseline' }}>
                  <h1 className="hdr-title">{programDay.label}</h1>
                  {!programDay.isRest && <span className="hdr-sub">{programDay.title}</span>}
                </div>
              ) : (
                <h1 className="hdr-title">{tab.toUpperCase()}</h1>
              )}
            </div>
            <div className="row gap-2">
              {tab === 'train' && (
                <button onClick={() => setShowInfo(true)} className="btn-icon"><Icon name="info" size={18} /></button>
              )}
              <button onClick={handleLogout} className="btn-icon" title="Lock"><Icon name="logout" size={16} /></button>
            </div>
          </div>

          {tab === 'train' && (
            <TrainTab
              day={day} onDayChange={setDay} programDay={programDay}
              session={session} restLog={restLog} histories={histories}
              phase={getActiveBlock(data)?.phase || BUILTIN_BLOCK.phase}
              viewDate={viewDate} isToday={isToday}
              onPrevDate={goPrevDate} onNextDate={goNextDate} onGoToday={goToday}
              onAddSession={handleAddSession}
              onSetSave={handleSetSave} onWarmupSave={handleWarmupSave} onRestSave={handleRestSave}
              onSetDelete={handleSetDelete} onWarmupDelete={handleWarmupDelete}
              onOpenGarmin={() => setShowGarmin(true)} dateLabel={dateLabel}
            />
          )}
          {tab === 'stats' && <StatsTab data={data} onJumpToDate={handleJumpToDate} />}
          {tab === 'profile' && <ProfileTab data={data} onUpdate={updateData} />}
          {tab === 'body' && <MeasurementsTab data={data} onUpdate={updateData} />}
          {tab === 'home' && <HomeRoutineTab data={data} onUpdate={updateData} />}
          {tab === 'export' && <ExportTab data={data} />}
        </div>

        {tab === 'train' && session && !programDay.isRest && !session.completed && (
          <SessionBottomBar session={session} programDay={programDay} onMarkComplete={() => setShowGarmin(true)} />
        )}

        <div className="tabbar">
          <div className="tabbar-inner tabbar-6">
            {[
              { id: 'train', label: 'Train', icon: 'activity' },
              { id: 'stats', label: 'Stats', icon: 'barChart' },
              { id: 'home', label: 'Home', icon: 'home' },
              { id: 'body', label: 'Body', icon: 'trendUp' },
              { id: 'profile', label: 'Profile', icon: 'user' },
              { id: 'export', label: 'Export', icon: 'download' },
            ].map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} className={tab === t.id ? 'tab-btn active' : 'tab-btn'}>
                <Icon name={t.icon} size={20} />
                <span className="lbl">{t.label.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>

        <EffortInfoModal open={showInfo} onClose={() => setShowInfo(false)} />
        <EndSessionModal
          open={showGarmin}
          onClose={() => setShowGarmin(false)}
          garminData={session?.garmin}
          dateLabel={dateLabel}
          onFinish={handleFinish}
        />
      </div>
    );
  }

  window.TL.components.App = App;
  ReactDOM.createRoot(document.getElementById('root')).render(<App />);
})();
