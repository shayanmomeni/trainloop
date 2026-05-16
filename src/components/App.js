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
  const { isoDate, getCurrentDay } = window.TL.utils;
  const { loadAll, saveAll, AUTH_KEY, HISTORY_CAP } = window.TL.storage;
  const { ensureBlocksMigrated, getActiveBlock, BUILTIN_BLOCK } = window.TL.blocks;

  function App() {
    const [authed, setAuthed] = useState(() => {
      try { return localStorage.getItem(AUTH_KEY) === 'ok'; } catch { return false; }
    });
    const [tab, setTab] = useState('train');
    const [day, setDay] = useState(getCurrentDay());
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
    const sessionKey = `${isoDate()}:${day}`;
    const restKey = `${isoDate()}:${day}`;

    useEffect(() => {
      if (!data || !programDay || programDay.isRest) return;
      if (!data.sessions[sessionKey]) {
        const activeBlock = getActiveBlock(data) || BUILTIN_BLOCK;
        const fresh = {
          date: isoDate(),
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
    }, [data, day, sessionKey, programDay]);

    const session = data?.sessions?.[sessionKey];
    const restLog = data?.restDays?.[restKey];

    const updateData = useCallback((updater) => {
      setData(prev => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        saveAll(next);
        return next;
      });
    }, []);

    const handleSetSave = useCallback((exIdx, setIdx, setData) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const newExercises = sess.exercises.map((ex, i) =>
          i === exIdx ? { ...ex, sets: ex.sets.map((s, si) => si === setIdx ? setData : s) } : ex
        );
        const newSess = { ...sess, exercises: newExercises };
        let newHistory = prev.history;

        const exId = programDay.exercises[exIdx].id;
        const allFilled = newExercises[exIdx].sets.every(s => s);
        if (allFilled) {
          const existing = prev.history[exId] || [];
          const today = isoDate();
          const filtered = existing.filter(h => h.date !== today);
          const updated = [...filtered, {
            date: today,
            loadType: programDay.exercises[exIdx].loadType,
            sets: newExercises[exIdx].sets,
          }].slice(-HISTORY_CAP);
          newHistory = { ...prev.history, [exId]: updated };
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
        const exId = programDay.exercises[exIdx].id;
        const today = isoDate();
        // A deleted set means today's exercise is no longer "complete" — drop today's
        // entry from history so it doesn't lie about a finished session.
        const existing = prev.history[exId] || [];
        const newHistoryForEx = existing.filter(h => h.date !== today);
        const newHistory = newHistoryForEx.length === existing.length
          ? prev.history
          : { ...prev.history, [exId]: newHistoryForEx };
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

    // Replaces handleGarminSave. Locks the session: compacts the sets arrays
    // (drops null slots), stamps completed: true, optionally writes garmin.
    // Idempotent — re-locking a locked session just updates fields.
    const handleFinish = useCallback((gdata) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const compactedExercises = (sess.exercises || []).map(ex => ({
          ...ex,
          sets: (ex.sets || []).filter(Boolean),
        }));
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: {
            ...sess,
            exercises: compactedExercises,
            garmin: gdata,
            completed: true,
            completedAt: sess.completedAt || Date.now(),
          } },
        };
      });
    }, [sessionKey, updateData]);

    const handleUnlock = useCallback(() => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        // Re-pad each exercise's sets array back to the program target length
        // (with trailing nulls) so the form has the right number of editable slots.
        const repaddedExercises = (sess.exercises || []).map((ex, i) => {
          const target = programDay?.exercises?.[i]?.sets || ex.sets.length;
          const padding = Math.max(0, target - ex.sets.length);
          return { ...ex, sets: [...ex.sets, ...Array(padding).fill(null)] };
        });
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: {
            ...sess,
            exercises: repaddedExercises,
            completed: false,
          } },
        };
      });
    }, [sessionKey, programDay, updateData]);

    const handleRestSave = useCallback((rdata) => {
      updateData(prev => {
        const activeBlock = getActiveBlock(prev) || BUILTIN_BLOCK;
        return {
          ...prev,
          restDays: { ...prev.restDays, [restKey]: { date: isoDate(), day, blockId: activeBlock.id, ...rdata } },
        };
      });
    }, [restKey, day, updateData]);

    const handleLogout = () => {
      try { localStorage.removeItem(AUTH_KEY); } catch {}
      setAuthed(false);
    };

    if (!authed) return <PasswordGate onUnlock={() => setAuthed(true)} />;
    if (!data) return <div className="gate"><div style={{ color: 'var(--mute)' }}>Loading...</div></div>;

    const dateLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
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
              locked={!!session?.completed}
              onUnlock={handleUnlock}
              onSetSave={handleSetSave} onWarmupSave={handleWarmupSave} onRestSave={handleRestSave}
              onSetDelete={handleSetDelete} onWarmupDelete={handleWarmupDelete}
              onOpenGarmin={() => setShowGarmin(true)} dateLabel={dateLabel}
            />
          )}
          {tab === 'stats' && <StatsTab data={data} />}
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
