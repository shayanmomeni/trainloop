// Train tab: today's day of the active program, exercise cards, set logging,
// rest timer, auto-advance, finish + summary. Sessions are created lazily on
// the first logged set (no "start" button); a draft lives in memory until then.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getState, saveSession, setSessionBarVisible, setTab, takeTrainRequest, useStore } from '@/data/store';
import type { DayKey, Session, SetLog } from '@/domain/types';
import { DAY_ORDER } from '@/domain/types';
import { dayKeyOf, formatDateLong, isoDate, shiftISO, titleCase } from '@/domain/dates';
import { historyByExercise } from '@/domain/history';
import { groupForDisplay } from '@/domain/supersets';
import { deloadAgeDays } from '@/domain/deload';
import { Icon } from '@/ui/Icon';
import { toast } from '@/ui/toastBus';
import { ExerciseCard, type CardHandlers } from './ExerciseCard';
import { SessionBar } from './SessionBar';
import { FinishSheet, SummaryCard } from './FinishSheet';
import { SwapSheet } from './SwapSheet';
import { useRestTimer } from './useRestTimer';
import { useWakeLock } from './useWakeLock';
import { BackupReminder } from '@/features/settings/BackupReminder';
import {
  backfillStart, createSession, findSession, isDone, nextIncompleteId, progress, summarize, withAdded, withFinished, withRemoved,
  withReopened, withRest, withRestCleared, withSetLogged, withSetRemoved, withSetUpdated, withSkipped, withSwap, withSwapUndone, workingCount,
} from './sessionLogic';

export function useSessionBarVisible(): boolean { return useStore().sessionBarVisible; }

export function TrainScreen() {
  const s = useStore();
  const program = s.programs.find(p => p.active) ?? null;
  const req = useRef(takeTrainRequest());
  const [viewDate, setViewDate] = useState(req.current?.date ?? isoDate());
  const [dayKey, setDayKey] = useState<DayKey>(req.current?.dayKey ?? dayKeyOf(viewDate));
  const [expanded, setExpanded] = useState<string | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [sheet, setSheet] = useState<{ mode: 'swap'; exerciseId: string } | { mode: 'add' } | null>(null);
  const [draft, setDraft] = useState<Session | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const advance = useRef<number | null>(null);
  const isToday = viewDate === isoDate();

  const day = program?.days[dayKey];
  const existing = findSession(s.sessions, viewDate, dayKey);

  // Draft (unsaved) session for a day with no session yet.
  useEffect(() => {
    if (existing || !program || !day) { setDraft(null); return; }
    setDraft(createSession(program, dayKey, viewDate, s.settings, isToday ? Date.now() : backfillStart(viewDate)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing?.id, program?.id, dayKey, viewDate, s.settings.deload.active]);
  useEffect(() => { setExpanded(null); }, [viewDate, dayKey]);

  const session = existing ?? draft;
  const finished = !!session?.finishedAt;
  const hist = useMemo(() => historyByExercise(s.sessions.filter(x => x.id !== session?.id)), [s.sessions, session?.id]);
  const rest = useRestTimer(existing, s.settings);
  const prog = session ? progress(session) : { done: 0, target: 0 };
  const barVisible = !!existing && !finished && (prog.done > 0 || rest.active);
  useEffect(() => { setSessionBarVisible(barVisible); return () => setSessionBarVisible(false); }, [barVisible]);
  useWakeLock(barVisible);
  useEffect(() => () => { if (advance.current) window.clearTimeout(advance.current); }, []);

  const commit = (next: Session) => {
    const first = !existing;
    const stamped = first && isToday ? { ...next, startedAt: Date.now() } : next;
    void saveSession(stamped);
    if (first) setDraft(null);
    return stamped;
  };
  const latest = (): Session | null => (session ? getState().sessions.find(x => x.id === session.id) ?? session : null);

  const scheduleAdvance = (fromId: string) => {
    if (advance.current) window.clearTimeout(advance.current);
    advance.current = window.setTimeout(() => {
      const cur = latest();
      if (!cur) return;
      const next = nextIncompleteId(cur, fromId);
      setExpanded(next);
      if (next) window.setTimeout(() => cardRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    }, 750);
  };

  const handlersFor = (exerciseId: string): CardHandlers => ({
    onLogSet: (set: SetLog) => {
      const cur = latest(); if (!cur) return;
      const se = cur.exercises.find(e => e.exerciseId === exerciseId)!;
      let next = withSetLogged(cur, exerciseId, set);
      const nowDone = isDone(next.exercises.find(e => e.exerciseId === exerciseId)!);
      // Rest timer: after every working set while the session is live; a superset A (rest 0) starts none.
      if (!finished && s.settings.timer.autoStart) next = withRest(next, exerciseId, se.snapshot.restSec, Date.now());
      const saved = commit(next);
      const idx = saved.exercises.find(e => e.exerciseId === exerciseId)!.sets.length - 1;
      toast(`Set ${workingCount(saved.exercises.find(e => e.exerciseId === exerciseId)!)} logged`, {
        action: { label: 'Undo', onClick: () => { const c = latest(); if (c) commit(withRestCleared(withSetRemoved(c, exerciseId, idx))); } }, ms: 4000,
      });
      if (nowDone && !finished) scheduleAdvance(exerciseId);
    },
    onUpdateSet: (i, set) => { const c = latest(); if (c) commit(withSetUpdated(c, exerciseId, i, set)); },
    onDeleteSet: (i) => { const c = latest(); if (c) { commit(withSetRemoved(c, exerciseId, i)); toast('Set deleted'); } },
    onToggleWarmup: (absIndex, load, reps) => {
      const c = latest(); if (!c) return;
      const se = c.exercises.find(e => e.exerciseId === exerciseId)!;
      if (absIndex !== null) commit(withSetRemoved(c, exerciseId, absIndex));
      else {
        // Insert warm-ups before any working set so ordering stays warm-up → working.
        const set: SetLog = { kind: 'warmup', load, reps, rir: null, failed: false, loggedAt: Date.now() };
        const firstWorking = se.sets.findIndex(x => x.kind === 'working');
        const sets = firstWorking === -1 ? [...se.sets, set] : [...se.sets.slice(0, firstWorking), set, ...se.sets.slice(firstWorking)];
        commit({ ...c, exercises: c.exercises.map(e => (e.exerciseId === exerciseId ? { ...e, sets } : e)) });
      }
    },
    onSkip: (skipped) => { const c = latest(); if (c) { commit(withSkipped(c, exerciseId, skipped)); if (skipped) scheduleAdvance(exerciseId); } },
    onSwap: () => setSheet({ mode: 'swap', exerciseId }),
    onUndoSwap: () => { const c = latest(); if (c) commit(withSwapUndone(c, exerciseId)); },
    onRemove: () => { const c = latest(); if (c) { commit(withRemoved(c, exerciseId)); setExpanded(null); } },
  });

  if (!program) {
    return (
      <div className="col gap-3">
        <h1 className="hdr-title">Train</h1>
        <div className="card empty">No active program.<br />Import your coach's JSON on the Programs tab and set it active.
          <div style={{ marginTop: 14 }}><button className="btn btn-primary" onClick={() => setTab('programs')}>Go to Programs</button></div></div>
      </div>
    );
  }

  const deloadAge = deloadAgeDays(s.settings.deload.since, isoDate());
  const summary = session && finished ? summarize(session, s.sessions, s.settings, Date.now()) : null;

  return (
    <>
      <div className="col gap-3">
        <div className="row" style={{ alignItems: 'baseline', gap: 10 }}>
          <h1 className="hdr-title">{day ? titleCase(day.label) : 'Rest'}</h1>
          {day && <span className="hdr-sub truncate">{day.title}</span>}
          {session?.deload && <span className="chip chip-warning" style={{ marginLeft: 'auto' }}>Deload</span>}
        </div>

        <div className="pill-row">
          {DAY_ORDER.map(d => {
            const def = program.days[d];
            const logged = s.sessions.some(x => x.date === viewDate && x.dayKey === d);
            return (
              <button key={d} className={`pill${dayKey === d ? ' active' : ''}${def ? '' : ' rest'}`} onClick={() => setDayKey(d)}>
                {def ? def.label : titleCase(d.slice(0, 3))}{!def && <span className="pill-dot" />}{logged && def && <span style={{ fontSize: 10 }}>✓</span>}
              </button>
            );
          })}
        </div>

        <div className="row" style={{ gap: 8 }}>
          <button className="btn-icon" onClick={() => { const d = shiftISO(viewDate, -1); setViewDate(d); setDayKey(dayKeyOf(d)); }} aria-label="Previous day"><Icon name="chevronLeft" size={16} /></button>
          <div className="row gap-2 flex-1" style={{ justifyContent: 'center' }}>
            <span className="small bold dim truncate">{formatDateLong(viewDate)}</span>
            {!isToday && <button className="btn-today" onClick={() => { const t = isoDate(); setViewDate(t); setDayKey(dayKeyOf(t)); }}>Today</button>}
          </div>
          <button className="btn-icon" onClick={() => { const d = shiftISO(viewDate, +1); setViewDate(d); setDayKey(dayKeyOf(d)); }} aria-label="Next day"><Icon name="chevronRight" size={16} /></button>
        </div>

        <BackupReminder />
        {s.settings.deload.active && deloadAge !== null && deloadAge >= 7 && (
          <div className="banner banner-warning">Deload has been on for {deloadAge} days. Turn it off in Settings when the week is done.</div>
        )}

        {!day ? (
          <div className="card empty"><Icon name="moon" size={28} /><br />Rest day in {program.name}.<br /><span className="tiny">Pick another day above to log an unscheduled session.</span></div>
        ) : !session ? null : (
          <div className="col gap-3">
            {summary && session && <SummaryCard session={session} summary={summary} onEditNotes={() => setFinishOpen(true)} onReopen={() => { commit(withReopened(session)); toast('Session reopened'); }} />}
            {!isToday && !existing && <div className="banner banner-accent tiny">Logging for a past date. The first set creates the session (start time 18:00 that day).</div>}

            {groupForDisplay(session.exercises.map(e => ({ ...e, superset: e.snapshot.superset }))).map((group, gi) => {
              const cards = group.map(e => {
                const idx = session.exercises.findIndex(x => x.exerciseId === e.exerciseId);
                return (
                  <div key={e.exerciseId} ref={el => { cardRefs.current[e.exerciseId] = el; }}>
                    <ExerciseCard se={session.exercises[idx]!} index={idx} history={hist.get(e.exerciseId) ?? []} settings={s.settings}
                      expanded={expanded === e.exerciseId} finished={finished} programId={session.programId}
                      onToggle={() => { if (advance.current) window.clearTimeout(advance.current); setExpanded(prev => (prev === e.exerciseId ? null : e.exerciseId)); }}
                      h={handlersFor(e.exerciseId)} />
                  </div>
                );
              });
              return group.length === 2 ? <div key={gi} className="ss-group"><span className="ss-label">Superset</span>{cards}</div> : cards;
            })}

            {!finished && <button className="btn-dashed" onClick={() => setSheet({ mode: 'add' })}><Icon name="plus" size={16} /> Add exercise</button>}
          </div>
        )}
      </div>

      {barVisible && existing && (
        <SessionBar done={prog.done} target={prog.target} startedAt={existing.startedAt} rest={rest}
          onRestAdd={sec => { const c = latest(); if (c?.restEndsAt) commit({ ...c, restEndsAt: Math.max(Date.now(), c.restEndsAt) + sec * 1000 }); }}
          onRestSkip={() => { const c = latest(); if (c) commit(withRestCleared(c)); }}
          onFinish={() => setFinishOpen(true)} />
      )}

      {session && (
        <FinishSheet open={finishOpen} session={session} onClose={() => setFinishOpen(false)}
          onFinish={(notes, watch) => {
            const c = latest() ?? session;
            const base = c.finishedAt ? { ...c, notes, ...(watch ? { watch } : {}) } : withFinished(c, Date.now(), notes, watch);
            commit(base); setFinishOpen(false); setExpanded(null);
            toast(c.finishedAt ? 'Notes saved' : 'Workout logged');
          }} />
      )}

      <SwapSheet open={!!sheet} mode={sheet?.mode ?? 'add'} onClose={() => setSheet(null)}
        replacing={sheet?.mode === 'swap' ? (() => { const e = session?.exercises.find(x => x.exerciseId === sheet.exerciseId); return e ? { name: e.snapshot.name, loadType: e.snapshot.loadType } : null; })() : null}
        onSave={def => {
          const c = latest(); if (!c) return;
          if (sheet?.mode === 'swap') { const next = withSwap(c, sheet.exerciseId, def); commit(next); setExpanded(next.exercises.find(e => e.swappedFrom?.id === c.exercises.find(x => x.exerciseId === sheet.exerciseId)?.snapshot.id)?.exerciseId ?? null); toast(`Swapped for ${def.name}`); }
          else { const next = withAdded(c, def); commit(next); setExpanded(next.exercises[next.exercises.length - 1]!.exerciseId); toast(`Added ${def.name}`); }
        }} />
    </>
  );
}
