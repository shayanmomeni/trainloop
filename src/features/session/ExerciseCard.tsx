import { useMemo, useState } from 'react';
import type { ExerciseHistoryEntry, SessionExercise, SetLog, Settings } from '@/domain/types';
import { formatLoad, suggestNext, targetRirFor, topLoad } from '@/domain/progression';
import { incrementFor, warmupPlan } from '@/domain/warmup';
import { formatRest } from '@/domain/rest';
import { workingSets } from '@/domain/volume';
import { Icon } from '@/ui/Icon';
import { ActionSheet, Sheet } from '@/ui/Sheet';
import { EntryBlock, SavedSetRow, WarmupRows, fmtSet, rirLabel } from './SetEntry';
import { isDone, workingCount } from './sessionLogic';
import { OverridesPanel } from './OverridesPanel';

export interface CardHandlers {
  onLogSet: (set: SetLog) => void;
  onUpdateSet: (index: number, set: SetLog) => void;
  onDeleteSet: (index: number) => void;
  /** absIndex = index into se.sets of the logged warm-up to remove, or null to add one with the planned load/reps. */
  onToggleWarmup: (absIndex: number | null, plannedLoad: number, plannedReps: number) => void;
  onSkip: (skipped: boolean) => void;
  onSwap: () => void;
  onUndoSwap: () => void;
  onRemove: () => void;
}

export function ExerciseCard({ se, index, history, settings, expanded, finished, programId, onToggle, h }: {
  se: SessionExercise; index: number; history: ExerciseHistoryEntry[]; settings: Settings; expanded: boolean; finished: boolean; programId: string; onToggle: () => void; h: CardHandlers;
}) {
  const snap = se.snapshot;
  const [showWhy, setShowWhy] = useState(false);
  const [editIdx, setEditIdx] = useState<number | null>(null);   // absolute index into se.sets
  const [sheetIdx, setSheetIdx] = useState<number | null>(null);
  const [draftLoad, setDraftLoad] = useState<number | null>(null);
  const [addingExtra, setAddingExtra] = useState(false);

  const working = workingSets(se.sets);
  const done = isDone(se);
  const count = workingCount(se);
  const targetRir = targetRirFor(snap, settings);
  const increment = incrementFor(snap, settings);
  const suggestion = useMemo(() => suggestNext(history, snap, settings), [history, snap, settings]);
  const last = history.length ? history[history.length - 1]! : null;

  // Anchor on the first working set with a real load; a 0 kg entry must not pin warm-ups to "—".
  const firstLoad = working.find(s => s.load > 0)?.load;
  const seedLoad = firstLoad ?? suggestion.load ?? (last ? topLoad(last) : 0);
  const prevSet = working[working.length - 1];
  const nextLoad = prevSet?.load ?? seedLoad;
  const nextReps = prevSet?.reps ?? suggestion.targetReps ?? snap.repsMin;
  const wuWorking = firstLoad ?? draftLoad ?? suggestion.load ?? (last ? topLoad(last) : 0);
  const plan = warmupPlan(snap, wuWorking, settings);
  // Match each planned step to a logged warm-up by load+reps (first unclaimed), so rows can be toggled in any order.
  const wuMatch: (number | null)[] = (() => {
    const claimed = new Set<number>();
    return plan.map(p => {
      const abs = se.sets.findIndex((x, k) => x.kind === 'warmup' && !claimed.has(k) && x.load === p.load && x.reps === p.reps);
      if (abs >= 0) claimed.add(abs);
      return abs >= 0 ? abs : null;
    });
  })();
  const wuLogged = wuMatch.map(abs => (abs === null ? undefined : se.sets[abs]));

  const meta = expanded
    ? `${count}/${snap.sets} sets logged`
    : se.status === 'skipped' ? 'skipped'
      : done ? `${count} sets done${working.length ? ` · top ${fmtSet(working.reduce((b, s) => (s.load > b.load || (s.load === b.load && s.reps > b.reps) ? s : b)), snap.loadType)}` : ''}`
        : `${count}/${snap.sets} sets · ${snap.sets} × ${snap.repsMin}–${snap.repsMax} · rest ${formatRest(snap.restSec)}`;

  const sheetSet = sheetIdx !== null ? se.sets[sheetIdx] : null;
  const showEntry = !finished || addingExtra || editIdx !== null;
  const entryVisible = showEntry && se.status !== 'skipped' && (editIdx !== null || !done || addingExtra);

  return (
    <div className={`card${done && !expanded ? ' card-done' : ''}${expanded ? ' card-expanded' : ''}`}>
      <div className="ex-head" role="button" tabIndex={0} onClick={onToggle} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }}>
        <div className="row gap-3">
          <div className={`ex-num${expanded ? ' open' : done ? ' done' : ''}`}>{done && !expanded ? <Icon name={se.status === 'skipped' ? 'skip' : 'check'} size={18} /> : index + 1}</div>
          <div className="flex-1">
            <div className="row gap-2">
              {snap.supersetRole && <span className="chip chip-accent">{snap.supersetRole}</span>}
              <span className={`ex-name truncate${done && !expanded ? ' done' : ''}`} style={{ fontSize: expanded ? 17 : 16 }}>{snap.name}</span>
              {snap.code && <span className="code-tag">{snap.code}</span>}
              {se.swappedFrom && <span className="chip chip-info">Swap</span>}
              {se.addedInSession && <span className="chip chip-info">Added</span>}
            </div>
            {se.swappedFrom && expanded && <div className="tiny faint" style={{ marginTop: 2 }}>replaces {se.swappedFrom.name}</div>}
            <div className="ex-meta" style={{ marginTop: 3 }}>{meta}</div>
          </div>
          <span className="faint"><Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={16} /></span>
        </div>
      </div>

      {expanded && (
        <div className="ex-body col gap-3">
          {snap.notes && <div className="note-line"><Icon name="info" size={14} /><span>{snap.notes}</span></div>}

          <div className="last-box">
            {last ? (
              <>
                <div className="eyebrow">Last · {last.date}{last.deload ? ' · deload' : ''}</div>
                <div className="mono" style={{ fontSize: 13, marginTop: 2 }}>
                  {last.sets.map((s, i) => <span key={i}>{i > 0 && ' · '}{fmtSet(s, snap.loadType)} <span className="faint">@{s.failed ? '✗' : s.rir}</span></span>)}
                </div>
              </>
            ) : <div className="eyebrow">First time on this exercise</div>}
            <div className="suggestion">
              <Icon name="trendUp" size={13} />
              <span style={{ flex: 1 }}>{suggestion.message}</span>
              <button className="btn-icon" style={{ width: 44, height: 44, border: 'none', margin: '-10px -8px -10px 0' }} onClick={() => setShowWhy(true)} aria-label="Why this suggestion"><Icon name="info" size={16} /></button>
            </div>
          </div>

          {snap.warmup && snap.loadType !== 'bodyweight' && (
            <>
              <div className="section-eyebrow"><Icon name="flame" size={12} /> Warm-up</div>
              <WarmupRows plan={plan} logged={wuLogged} loadType={snap.loadType} needsLoad={!(wuWorking > 0)}
                onToggle={i => h.onToggleWarmup(wuMatch[i] ?? null, plan[i]?.load ?? 0, plan[i]?.reps ?? 0)} />
              {!(wuWorking > 0) && <div className="tiny faint" style={{ marginTop: -4 }}>Set the working load below first — warm-ups fill in from it.</div>}
              <div className="section-eyebrow" style={{ marginTop: 4 }}><Icon name="activity" size={12} /> Working sets</div>
            </>
          )}

          <div className="ws-list">
            {se.sets.map((set, absIdx) => {
              if (set.kind !== 'working') return null;
              const n = working.indexOf(set);
              return (
                <div className="ws-item" key={absIdx}>
                  {editIdx === absIdx ? (
                    <EntryBlock setNumber={n + 1} total={snap.sets} snapshot={snap} initialLoad={set.load} initialReps={set.reps} targetRir={targetRir} increment={increment}
                      existing={set} onSave={s => { h.onUpdateSet(absIdx, s); setEditIdx(null); }} onCancel={() => setEditIdx(null)} />
                  ) : (
                    <SavedSetRow index={n} set={set} loadType={snap.loadType} onTap={() => setSheetIdx(absIdx)} />
                  )}
                </div>
              );
            })}
            {entryVisible && editIdx === null && (
              <div className="ws-item">
                <EntryBlock setNumber={count + 1} total={snap.sets} snapshot={snap} initialLoad={nextLoad} initialReps={nextReps} targetRir={targetRir} increment={increment}
                  onDraftLoad={firstLoad === undefined ? setDraftLoad : undefined}
                  hint={count === 0 && suggestion.action === 'progress' && suggestion.load != null ? `Suggested: ${formatLoad(suggestion.load, snap.loadType)}` : undefined}
                  onSave={s => { h.onLogSet(s); setAddingExtra(false); }} onCancel={addingExtra ? () => setAddingExtra(false) : undefined} />
              </div>
            )}
          </div>

          <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
            {done && !addingExtra && se.status !== 'skipped' && editIdx === null && <button className="btn btn-ghost btn-sm" onClick={() => setAddingExtra(true)}><Icon name="plus" size={14} /> Extra set</button>}
            {!finished && se.status !== 'skipped' && count === 0 && <button className="btn btn-ghost btn-sm" onClick={() => h.onSkip(true)}><Icon name="skip" size={14} /> Skip</button>}
            {se.status === 'skipped' && <button className="btn btn-ghost btn-sm" onClick={() => h.onSkip(false)}><Icon name="undo" size={14} /> Unskip</button>}
            {!finished && !se.addedInSession && !se.swappedFrom && <button className="btn btn-ghost btn-sm" onClick={h.onSwap}><Icon name="swap" size={14} /> Swap</button>}
            {se.swappedFrom && !finished && <button className="btn btn-ghost btn-sm" onClick={h.onUndoSwap}><Icon name="undo" size={14} /> Undo swap</button>}
            {se.addedInSession && count === 0 && <button className="btn btn-ghost btn-sm" onClick={h.onRemove}><Icon name="x" size={14} /> Remove</button>}
          </div>
        </div>
      )}

      <Sheet open={showWhy} onClose={() => setShowWhy(false)} title="Why this suggestion">
        <div className="col gap-2">
          <div className="row gap-2"><span className="chip chip-accent">{suggestion.action}</span><span className="chip chip-neutral">target RIR {targetRir}</span><span className="chip chip-neutral">+{increment} {snap.loadType === 'bodyweight' ? 'reps' : 'kg'}</span></div>
          <div className="small" style={{ lineHeight: 1.6 }}>{suggestion.reasoning}</div>
          <div className="tiny faint">Rule: all working sets at {snap.repsMax} reps with RIR ≤ {targetRir} → load +{increment}. A failed set → −7.5 %. Deload sessions don't count.</div>
          <OverridesPanel programId={programId} snapshot={snap} />
        </div>
      </Sheet>

      <ActionSheet open={sheetIdx !== null} onClose={() => setSheetIdx(null)}
        label={sheetSet ? `Set ${working.indexOf(sheetSet) + 1} · ${fmtSet(sheetSet, snap.loadType)} · ${rirLabel(sheetSet)}` : ''}
        onEdit={() => { setEditIdx(sheetIdx); }}
        onDelete={() => { if (sheetIdx !== null) h.onDeleteSet(sheetIdx); }} />
    </div>
  );
}
