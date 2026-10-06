// Root component: auth gate, tab router, data hooks, fixed bottom UI.
// The actual ReactDOM render call lives at the bottom of this file.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect, useCallback } = React;
  const {
    Icon, PasswordGate, TrainTab, StatsTab, ExportTab, ProfileTab, HomeRoutineTab,
    SessionBottomBar, EffortInfoModal, EndSessionModal, Toast,
  } = window.TL.components;
  const { PROGRAM } = window.TL;
  const { isoDate, getCurrentDay, dayOfWeek, parseISODate, shiftISO, titleCase } = window.TL.utils;
  const { loadAll, saveAll, AUTH_KEY, HISTORY_CAP } = window.TL.storage;
  const { ensureBlocksMigrated, cleanupJunkBlocks, cleanupUntitledBlocks, cleanupEmptySessions, getActiveBlock, BUILTIN_BLOCK, BUILTIN_PROGRAM_ID, getActiveProgramDays, getProgramDaysById, getProgramDay } = window.TL.blocks;

  // Helpers for replacement-aware history writes. History under a replacement
  // is keyed by `replacement:${slug}` and the entry carries the replacement
  // metadata so Stats / future analytics can distinguish it.
  function historyKeyFor(def, sessEx) {
    if (sessEx?.replacement?.slug) return `replacement:${sessEx.replacement.slug}`;
    return def.id;
  }
  function historyEntryFor(def, sessEx, dateIso, filledSets) {
    if (sessEx?.replacement) {
      return {
        date: dateIso,
        loadType: sessEx.replacement.loadType,
        sets: filledSets,
        replacement: true,
        replacedExId: def.id,
        customName: sessEx.replacement.customName,
        bodyPart: sessEx.replacement.bodyPart,
      };
    }
    return { date: dateIso, loadType: def.loadType, sets: filledSets };
  }
  // History buckets must stay date-sorted: backfilling a past date via the
  // date stepper would otherwise append out of order, breaking the
  // "last entry = most recent" assumption in suggestNext/Stats and making
  // the cap evict whatever happens to sit at index 0 instead of the oldest.
  function sortAndCapHistory(entries) {
    return entries
      .slice()
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      .slice(-HISTORY_CAP);
  }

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
        const dejunked = cleanupJunkBlocks(migrated);
        const titled = cleanupUntitledBlocks(dejunked);
        const cleaned = cleanupEmptySessions(titled);
        if (cancelled) return;
        setData(cleaned);
        if (cleaned !== loaded) saveAll(cleaned);
      })();
      return () => { cancelled = true; };
    }, [authed]);

    // Active program's days come from the active block's programRef. Built-in
    // PROGRAM is the fallback when no block / no programRef matches.
    const activeProgramDays = data ? getActiveProgramDays(data) : PROGRAM;
    const today = isoDate();
    const isToday = viewDate === today;
    const sessionKey = `${viewDate}:${day}`;
    const restKey = `${viewDate}:${day}`;
    const session = data?.sessions?.[sessionKey];
    const restLog = data?.restDays?.[restKey];
    // A logged session is always interpreted through the program it was
    // created under (session.programRef) — both for rendering and for the
    // history writes below. The ACTIVE program only applies to days with no
    // session yet; otherwise changing a phase's plan mid-phase would
    // positionally misalign old sessions' exercises and snapshot their sets
    // under the wrong exercise ids.
    const sessionProgramDay = (data && session?.programRef)
      ? getProgramDaysById(data, session.programRef)?.[day]
      : null;
    // Days the active plan doesn't define resolve to a rest day — NOT to the
    // built-in PROGRAM's day, which belongs to a different plan entirely.
    const programDay = sessionProgramDay || getProgramDay(activeProgramDays, day);

    // Sessions are now created LAZILY on first set/warm-up save (see
    // makeFreshSession + handleSetSave/handleWarmupSave below). The previous
    // auto-create useEffect produced phantoms when the user tapped a
    // different day in the picker — each tap on a non-today weekday created
    // an empty `${today}:${that_day}` session because it didn't already
    // exist. Result: a drill-in could show 5 phantom rows for today's date
    // with SUNDAY/MONDAY/WEDNESDAY/SATURDAY labels.
    //
    // Lazy creation keeps storage clean. The Train tab UI handles a null
    // session: ExerciseCard renders empty/editable rows and SessionBottomBar
    // simply doesn't render until first save.

    function makeFreshSession(prev) {
      const activeBlock = getActiveBlock(prev) || BUILTIN_BLOCK;
      const programRef = activeBlock.programRef || BUILTIN_PROGRAM_ID;
      return {
        date: viewDate,
        day,
        blockId: activeBlock.id,
        programRef,
        // Elapsed time only means something for a session logged live —
        // backfilled past/future dates get no startTime (TIME shows 0).
        startTime: viewDate === isoDate() ? Date.now() : null,
        exercises: programDay.exercises.map(ex => ({
          id: ex.id,
          loadType: ex.loadType,
          warmups: [null, null, null],
          sets: Array(ex.sets).fill(null),
        })),
        garmin: null,
      };
    }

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
        return { ...prev, sessions: { ...prev.sessions, [sessionKey]: makeFreshSession(prev) } };
      });
    }, [sessionKey, viewDate, day, programDay, updateData]);

    const handleSetSave = useCallback((exIdx, setIdx, setData) => {
      updateData(prev => {
        // Lazy-create the session on the user's first real interaction.
        let sess = prev.sessions[sessionKey];
        let sessions = prev.sessions;
        if (!sess) {
          if (!programDay || programDay.isRest) return prev;
          sess = makeFreshSession(prev);
          sessions = { ...prev.sessions, [sessionKey]: sess };
        }
        prev = { ...prev, sessions };
        if (!sess) return prev;
        // Support out-of-bounds setIdx — sessions finished before FINISH
        // stopped compacting null slots have shorter stored arrays, so
        // editable "ghost" slots beyond the stored length stay writable.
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
        const sessEx = newExercises[exIdx];
        const setsArr = sessEx.sets;
        const filledSets = setsArr.filter(Boolean);
        // Snapshot history on every save (not just allFilled) so edits after
        // FINISH keep stats fresh. Mid-session entries are filtered out for
        // suggestion logic in ExerciseCard via a date check. When a
        // replacement is active, the snapshot lives under its own key.
        if (filledSets.length > 0) {
          const today = viewDate;
          const histKey = historyKeyFor(def, sessEx);
          const existing = prev.history[histKey] || [];
          const filtered = existing.filter(h => h.date !== today);
          const updated = sortAndCapHistory([...filtered, historyEntryFor(def, sessEx, today, filledSets)]);
          newHistory = { ...prev.history, [histKey]: updated };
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
        // Lazy-create the session on first interaction.
        let sess = prev.sessions[sessionKey];
        let sessions = prev.sessions;
        if (!sess) {
          if (!programDay || programDay.isRest) return prev;
          sess = makeFreshSession(prev);
          sessions = { ...prev.sessions, [sessionKey]: sess };
        }
        prev = { ...prev, sessions };
        if (!sess) return prev;
        const newExercises = sess.exercises.map((ex, i) =>
          i === exIdx ? { ...ex, warmups: ex.warmups.map((w, wi) => wi === warmupIdx ? wdata : w) } : ex
        );
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, exercises: newExercises } },
        };
      });
    }, [sessionKey, programDay, updateData]);

    const handleSetDelete = useCallback((exIdx, setIdx) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const newExercises = sess.exercises.map((ex, i) =>
          i === exIdx ? { ...ex, sets: ex.sets.map((s, si) => si === setIdx ? null : s) } : ex
        );
        const def = programDay.exercises[exIdx];
        const sessEx = newExercises[exIdx];
        const today = viewDate;
        const setsAfter = sessEx.sets.filter(Boolean);
        const histKey = historyKeyFor(def, sessEx);
        const existing = prev.history[histKey] || [];
        const withoutToday = existing.filter(h => h.date !== today);
        // Rewrite today's snapshot with the surviving sets; if nothing left, drop it.
        const newHistory = setsAfter.length > 0
          ? { ...prev.history, [histKey]: sortAndCapHistory([...withoutToday, historyEntryFor(def, sessEx, today, setsAfter)]) }
          : (withoutToday.length === existing.length
              ? prev.history
              : { ...prev.history, [histKey]: withoutToday });
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, exercises: newExercises } },
          history: newHistory,
        };
      });
    }, [sessionKey, programDay, updateData, viewDate]);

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

    // FINISH = done. Flags completed: true (which toggles the "Workout
    // logged" pill on the Train tab), writes garmin payload (Skip passes
    // null, which keeps any previously saved payload instead of wiping it),
    // and snapshots history for any exercise that has at least one logged
    // set — even partial sessions land in stats. Set arrays keep their null
    // slots so positions (e.g. "skipped set 2 of 4") survive; read sites
    // filter nulls. Editing afterwards is fully allowed; this isn't a lock.
    const handleFinish = useCallback((gdata) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const today = viewDate;
        let history = prev.history || {};
        (sess.exercises || []).forEach((ex, i) => {
          const def = programDay?.exercises?.[i];
          const filledSets = (ex.sets || []).filter(Boolean);
          if (!def || !filledSets.length) return;
          const histKey = historyKeyFor(def, ex);
          const existing = history[histKey] || [];
          const filtered = existing.filter(h => h.date !== today);
          const updated = sortAndCapHistory([...filtered, historyEntryFor(def, ex, today, filledSets)]);
          history = { ...history, [histKey]: updated };
        });
        // Added exercises snapshot under their own slug bucket, same as replacements.
        (sess.extras || []).forEach((ex) => {
          const filledSets = (ex.sets || []).filter(Boolean);
          if (!ex.slug || !filledSets.length) return;
          const histKey = `replacement:${ex.slug}`;
          const existing = history[histKey] || [];
          const filtered = existing.filter(h => h.date !== today);
          const entry = { date: today, loadType: ex.loadType, sets: filledSets, replacement: true, added: true, customName: ex.name, bodyPart: ex.bodyPart };
          history = { ...history, [histKey]: sortAndCapHistory([...filtered, entry]) };
        });
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: {
            ...sess,
            garmin: gdata ?? sess.garmin ?? null,
            completed: true,
            completedAt: sess.completedAt || Date.now(),
          } },
          history,
        };
      });
    }, [sessionKey, programDay, updateData, viewDate]);

    // Apply an in-session replacement to an exercise card. Scrubs any
    // original-key history snapshot for the viewed date (those sets weren't
    // for the original after all).
    const handleReplace = useCallback((exIdx, replacement) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const def = programDay?.exercises?.[exIdx];
        if (!def) return prev;
        const newExercises = sess.exercises.map((ex, i) =>
          i === exIdx ? { ...ex, replacement } : ex
        );
        const origExisting = prev.history[def.id] || [];
        const origScrubbed = origExisting.filter(h => h.date !== viewDate);
        let newHistory = prev.history;
        if (origScrubbed.length !== origExisting.length) {
          if (origScrubbed.length === 0) {
            const { [def.id]: _, ...rest } = newHistory;
            newHistory = rest;
          } else {
            newHistory = { ...newHistory, [def.id]: origScrubbed };
          }
        }
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, exercises: newExercises } },
          history: newHistory,
        };
      });
    }, [sessionKey, programDay, updateData, viewDate]);

    // Undo a replacement. Clears the field on the session; scrubs the
    // replacement-key history snapshot for the viewed date so it doesn't
    // become an orphan after the user reverts. Logged sets in the session
    // stay (user can edit / delete manually if they want).
    const handleUndoReplace = useCallback((exIdx) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        const oldRep = sess.exercises[exIdx]?.replacement;
        const newExercises = sess.exercises.map((ex, i) => {
          if (i !== exIdx) return ex;
          const { replacement, ...rest } = ex;
          return rest;
        });
        let newHistory = prev.history;
        if (oldRep?.slug) {
          const histKey = `replacement:${oldRep.slug}`;
          const existing = prev.history[histKey] || [];
          const filtered = existing.filter(h => h.date !== viewDate);
          if (filtered.length !== existing.length) {
            if (filtered.length === 0) {
              const { [histKey]: _, ...rest } = newHistory;
              newHistory = rest;
            } else {
              newHistory = { ...newHistory, [histKey]: filtered };
            }
          }
        }
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, exercises: newExercises } },
          history: newHistory,
        };
      });
    }, [sessionKey, updateData, viewDate]);

    // --- Added (session-scoped) exercises -----------------------------------
    // "+ Add exercise" appends an exercise to TODAY'S session only; it never
    // touches the program template. Each added exercise is self-describing
    // (its own def + log arrays) and stores history under `replacement:${slug}`
    // — the same bucket replacements use — so re-adding the same movement on
    // another day accumulates history the same way.
    const handleExtraHistoryEntry = (extra, dateIso, filledSets) => ({
      date: dateIso,
      loadType: extra.loadType,
      sets: filledSets,
      replacement: true,
      added: true,
      customName: extra.name,
      bodyPart: extra.bodyPart,
    });

    const handleAddExtra = useCallback((pick) => {
      updateData(prev => {
        // Lazy-create the session on first interaction, exactly like set saves.
        let sess = prev.sessions[sessionKey];
        let sessions = prev.sessions;
        if (!sess) {
          if (!programDay || programDay.isRest) return prev;
          sess = makeFreshSession(prev);
          sessions = { ...prev.sessions, [sessionKey]: sess };
        }
        const extras = sess.extras || [];
        // Unique id `${dayCode}-extra-N`, incrementing past any existing ids so
        // a remove-then-re-add can't collide with a still-referenced history key.
        const dayCode = programDay.code || day;
        const existingIds = new Set(extras.map(e => e.id));
        let n = extras.length + 1;
        let id = `${dayCode}-extra-${n}`;
        while (existingIds.has(id)) { n += 1; id = `${dayCode}-extra-${n}`; }
        const TARGET_SETS = 3;
        const extra = {
          id,
          code: 'ADD',
          name: pick.customName,
          loadType: pick.loadType,
          bodyPart: pick.bodyPart,
          slug: pick.slug,
          // Sensible defaults for an ad-hoc exercise (the picker only captures
          // name/loadType/bodyPart). Progression mode is left unset so
          // resolveMode derives it from loadType.
          targetSets: TARGET_SETS,
          repsMin: 8,
          repsMax: 12,
          rest: '90s',
          warmup: false,
          note: '',
          sets: Array(TARGET_SETS).fill(null),
          warmups: [null, null, null],
        };
        return {
          ...prev,
          sessions: { ...sessions, [sessionKey]: { ...sess, extras: [...extras, extra] } },
        };
      });
    }, [sessionKey, programDay, day, updateData]);

    const handleRemoveExtra = useCallback((extraId) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess?.extras) return prev;
        const extra = sess.extras.find(e => e.id === extraId);
        const newExtras = sess.extras.filter(e => e.id !== extraId);
        // Defensive: scrub this date's snapshot under the extra's slug. Remove
        // is only offered before any set is logged (so normally a no-op), but
        // a warm-up-only add followed by remove should leave nothing behind.
        let newHistory = prev.history;
        if (extra?.slug) {
          const histKey = `replacement:${extra.slug}`;
          const existing = prev.history[histKey] || [];
          const filtered = existing.filter(h => h.date !== viewDate);
          if (filtered.length !== existing.length) {
            if (filtered.length === 0) {
              const { [histKey]: _, ...rest } = newHistory;
              newHistory = rest;
            } else {
              newHistory = { ...newHistory, [histKey]: filtered };
            }
          }
        }
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, extras: newExtras } },
          history: newHistory,
        };
      });
    }, [sessionKey, updateData, viewDate]);

    const handleExtraSetSave = useCallback((extraId, setIdx, sdata) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess?.extras) return prev;
        const newExtras = sess.extras.map(ex => {
          if (ex.id !== extraId) return ex;
          const newSets = [...(ex.sets || [])];
          while (newSets.length <= setIdx) newSets.push(null);
          newSets[setIdx] = sdata;
          return { ...ex, sets: newSets };
        });
        const extra = newExtras.find(e => e.id === extraId);
        let newHistory = prev.history;
        const filledSets = (extra?.sets || []).filter(Boolean);
        if (extra && filledSets.length > 0) {
          const histKey = `replacement:${extra.slug}`;
          const existing = prev.history[histKey] || [];
          const filtered = existing.filter(h => h.date !== viewDate);
          const updated = sortAndCapHistory([...filtered, handleExtraHistoryEntry(extra, viewDate, filledSets)]);
          newHistory = { ...prev.history, [histKey]: updated };
        }
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, extras: newExtras } },
          history: newHistory,
        };
      });
    }, [sessionKey, updateData, viewDate]);

    const handleExtraSetDelete = useCallback((extraId, setIdx) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess?.extras) return prev;
        const newExtras = sess.extras.map(ex =>
          ex.id === extraId ? { ...ex, sets: ex.sets.map((s, si) => si === setIdx ? null : s) } : ex
        );
        const extra = newExtras.find(e => e.id === extraId);
        let newHistory = prev.history;
        if (extra) {
          const histKey = `replacement:${extra.slug}`;
          const setsAfter = (extra.sets || []).filter(Boolean);
          const existing = prev.history[histKey] || [];
          const withoutToday = existing.filter(h => h.date !== viewDate);
          newHistory = setsAfter.length > 0
            ? { ...prev.history, [histKey]: sortAndCapHistory([...withoutToday, handleExtraHistoryEntry(extra, viewDate, setsAfter)]) }
            : (withoutToday.length === existing.length
                ? prev.history
                : { ...prev.history, [histKey]: withoutToday });
        }
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, extras: newExtras } },
          history: newHistory,
        };
      });
    }, [sessionKey, updateData, viewDate]);

    const handleExtraWarmupSave = useCallback((extraId, warmupIdx, wdata) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess?.extras) return prev;
        const newExtras = sess.extras.map(ex =>
          ex.id === extraId
            ? { ...ex, warmups: (ex.warmups || [null, null, null]).map((w, wi) => wi === warmupIdx ? wdata : w) }
            : ex
        );
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, extras: newExtras } },
        };
      });
    }, [sessionKey, updateData]);

    const handleExtraWarmupDelete = useCallback((extraId, warmupIdx) => {
      updateData(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess?.extras) return prev;
        const newExtras = sess.extras.map(ex =>
          ex.id === extraId
            ? { ...ex, warmups: (ex.warmups || [null, null, null]).map((w, wi) => wi === warmupIdx ? null : w) }
            : ex
        );
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, extras: newExtras } },
        };
      });
    }, [sessionKey, updateData]);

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

    // The session bar mounts once the day has a logged set and isn't finished.
    // The toast anchors above it (or just above the tab bar when it's absent),
    // so it never floats up over the effort buttons.
    const loggedSetCount =
      (session?.exercises || []).reduce((n, ex) => n + (ex.sets || []).filter(Boolean).length, 0) +
      (session?.extras || []).reduce((n, ex) => n + (ex.sets || []).filter(Boolean).length, 0);
    const sessionBarVisible = tab === 'train' && !!session && !programDay.isRest && !session.completed && loggedSetCount > 0;

    return (
      <div className="app">
        <div className="container">
          <div className="row between" style={{ marginBottom: 14, alignItems: 'flex-start' }}>
            <div>
              {tab === 'train' ? (
                <div className="row" style={{ alignItems: 'baseline' }}>
                  <h1 className="hdr-title">{titleCase(programDay.label)}</h1>
                  {!programDay.isRest && <span className="hdr-sub">{programDay.title}</span>}
                </div>
              ) : (
                <h1 className="hdr-title">{titleCase(tab)}</h1>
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
              day={day} onDayChange={setDay} programDay={programDay} activeProgramDays={activeProgramDays}
              session={session} restLog={restLog} histories={histories}
              phase={getActiveBlock(data)?.phase || BUILTIN_BLOCK.phase}
              viewDate={viewDate} isToday={isToday}
              onPrevDate={goPrevDate} onNextDate={goNextDate} onGoToday={goToday}
              onAddSession={handleAddSession}
              onSetSave={handleSetSave} onWarmupSave={handleWarmupSave} onRestSave={handleRestSave}
              onSetDelete={handleSetDelete} onWarmupDelete={handleWarmupDelete}
              onReplace={handleReplace} onUndoReplace={handleUndoReplace}
              onAddExtra={handleAddExtra} onRemoveExtra={handleRemoveExtra}
              onExtraSetSave={handleExtraSetSave} onExtraWarmupSave={handleExtraWarmupSave}
              onExtraSetDelete={handleExtraSetDelete} onExtraWarmupDelete={handleExtraWarmupDelete}
              onOpenGarmin={() => setShowGarmin(true)} dateLabel={dateLabel}
            />
          )}
          {tab === 'stats' && <StatsTab data={data} onJumpToDate={handleJumpToDate} />}
          {tab === 'profile' && <ProfileTab data={data} onUpdate={updateData} />}
          {tab === 'home' && <HomeRoutineTab data={data} onUpdate={updateData} />}
          {tab === 'export' && <ExportTab data={data} />}
        </div>

        {sessionBarVisible && (
          <SessionBottomBar session={session} programDay={programDay} onMarkComplete={() => setShowGarmin(true)} />
        )}

        <div className="tabbar">
          <div className="tabbar-inner tabbar-5">
            {[
              { id: 'train', label: 'Train', icon: 'activity' },
              { id: 'stats', label: 'Stats', icon: 'barChart' },
              { id: 'home', label: 'Home', icon: 'home' },
              { id: 'profile', label: 'Profile', icon: 'user' },
              { id: 'export', label: 'Export', icon: 'download' },
            ].map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} className={tab === t.id ? 'tab-btn active' : 'tab-btn'}>
                <Icon name={t.icon} size={22} />
                <span className="lbl">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <Toast aboveSessionBar={sessionBarVisible} />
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
