// Set-entry primitives: warm-up check rows, saved set rows, the entry block
// (load + reps steppers, RIR row = save), and the RIR chip.
import { useEffect, useState } from 'react';
import type { ExerciseSnapshot, SetLog } from '@/domain/types';
import type { WarmupPlan } from '@/domain/warmup';
import { loadUnit } from '@/domain/progression';
import { Stepper } from '@/ui/Stepper';
import { haptic } from '@/ui/toastBus';

export const RIR_OPTIONS: { rir: number; failed: boolean; label: string; sub: string; cls: string }[] = [
  { rir: 4, failed: false, label: '4+', sub: 'easy', cls: 'info' },
  { rir: 3, failed: false, label: '3', sub: 'in tank', cls: 'info' },
  { rir: 2, failed: false, label: '2', sub: 'target', cls: 'success' },
  { rir: 1, failed: false, label: '1', sub: 'hard', cls: 'success' },
  { rir: 0, failed: false, label: '0', sub: 'limit', cls: 'warning' },
  { rir: 0, failed: true, label: '✗', sub: 'failed', cls: 'danger' },
];

export function rirClass(set: Pick<SetLog, 'rir' | 'failed'>): string {
  if (set.failed) return 'danger';
  if (set.rir == null) return 'info';
  if (set.rir >= 3) return 'info';
  if (set.rir >= 1) return 'success';
  return 'warning';
}

export function rirLabel(set: Pick<SetLog, 'rir' | 'failed'>): string {
  if (set.failed) return 'fail';
  if (set.rir == null) return '';
  return `RIR ${set.rir >= 4 ? '4+' : set.rir}`;
}

export function fmtSet(set: SetLog, loadType: ExerciseSnapshot['loadType']): string {
  return loadType === 'bodyweight' ? `${set.reps} reps` : `${set.load} ${loadUnit(loadType)} × ${set.reps}`;
}

export function RirRow({ value, onPick }: { value: Pick<SetLog, 'rir' | 'failed'> | null; onPick: (rir: number, failed: boolean) => void }) {
  return (
    <div className="rir-grid" role="group" aria-label="Reps in reserve — tapping logs the set">
      {RIR_OPTIONS.map(o => {
        const active = !!value && value.failed === o.failed && (o.failed || value.rir === o.rir || (o.rir === 4 && (value.rir ?? 0) >= 4));
        return (
          <button key={o.label} type="button" className={`rir-btn rir-${o.cls}${active ? ' active' : ''}`} onClick={() => onPick(o.rir, o.failed)} aria-label={`${o.label} ${o.sub}`}>
            <span className="v">{o.label}</span><span className="k">{o.sub}</span>
          </button>
        );
      })}
    </div>
  );
}

export function WarmupRows({ plan, logged, loadType, needsLoad, onToggle }: {
  plan: WarmupPlan[]; logged: (SetLog | undefined)[]; loadType: ExerciseSnapshot['loadType']; needsLoad: boolean; onToggle: (i: number) => void;
}) {
  const unit = loadUnit(loadType);
  return (
    <div className="col gap-1">
      {plan.map((p, i) => {
        const done = logged[i];
        const detail = loadType === 'bodyweight' ? `${done?.reps ?? p.reps} reps`
          : needsLoad && !done ? `— × ${p.reps}` : `${done?.load ?? p.load} ${unit} × ${done?.reps ?? p.reps}`;
        const actionable = !!done || loadType === 'bodyweight' || !needsLoad;
        return (
          <button key={i} type="button" className={`wu-row${actionable ? '' : ' wu-pending'}`} disabled={!actionable} onClick={() => onToggle(i)}>
            <span className={`wu-circ${done ? ' on' : ''}`}>{done ? '✓' : ''}</span>
            <span className="wu-name">{Math.round(p.pct * 100)}%</span>
            <span className="mono wu-detail">{detail}</span>
          </button>
        );
      })}
    </div>
  );
}

export function SavedSetRow({ index, set, loadType, onTap }: { index: number; set: SetLog; loadType: ExerciseSnapshot['loadType']; onTap: () => void }) {
  return (
    <button type="button" className="set-row" onClick={onTap}>
      <div className="row gap-3">
        <span className="set-label">Set {index + 1}</span>
        <span className="mono" style={{ fontSize: 16, fontWeight: 600 }}>{fmtSet(set, loadType)}</span>
        <span className={`rir-chip ${rirClass(set)}`} style={{ marginLeft: 'auto' }}>{rirLabel(set)}</span>
      </div>
    </button>
  );
}

export function EntryBlock({ setNumber, total, snapshot, initialLoad, initialReps, targetRir, increment, existing, onSave, onCancel, onDraftLoad, hint }: {
  setNumber: number; total: number; snapshot: ExerciseSnapshot; initialLoad: number; initialReps: number; targetRir: number; increment: number;
  existing?: SetLog | null; onSave: (set: SetLog) => void; onCancel?: () => void; onDraftLoad?: (load: number) => void; hint?: string;
}) {
  const isBw = snapshot.loadType === 'bodyweight';
  const [load, setLoad] = useState(existing?.load ?? initialLoad);
  const [reps, setReps] = useState(existing?.reps ?? initialReps);
  const [touched, setTouched] = useState(false);
  // Re-seed from the previous set / suggestion until the user touches a stepper.
  useEffect(() => { if (!touched && !existing) { setLoad(initialLoad); setReps(initialReps); } }, [initialLoad, initialReps, touched, existing]);

  const changeLoad = (v: number) => { setTouched(true); setLoad(v); onDraftLoad?.(v); };
  const save = (rir: number, failed: boolean) => {
    haptic(15);
    onSave({ kind: 'working', load: isBw ? 0 : load, reps, rir, failed, loggedAt: existing?.loggedAt ?? Date.now() });
    setTouched(false);
  };
  const extra = setNumber > total;

  return (
    <div className="set-row editing col gap-3">
      <div className="row between" style={{ alignItems: 'baseline' }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>{existing ? `Edit set ${setNumber}` : extra ? `Extra set ${setNumber}` : `Set ${setNumber} of ${total}`}</span>
        <span className="tiny faint">target {snapshot.repsMin}–{snapshot.repsMax} @ RIR {targetRir}</span>
      </div>
      {hint && <div className="tiny" style={{ color: 'var(--accent)', marginTop: -6 }}>{hint}</div>}
      <div className="row gap-3" style={{ alignItems: 'flex-end' }}>
        {!isBw && (
          <div style={{ flex: 1.3, minWidth: 0 }}>
            <div className="label">Load · {loadUnit(snapshot.loadType)}</div>
            <Stepper value={load} onChange={changeLoad} step={increment} coarseStep={increment * 4} min={0} decimals={2} ariaLabel="Load" />
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="label">Reps</div>
          <Stepper value={reps} onChange={v => { setTouched(true); setReps(v); }} step={1} coarseStep={5} min={0} max={99} decimals={0} ariaLabel="Reps" />
        </div>
      </div>
      {snapshot.loadType === 'plate' && load > 0 && <div className="tiny faint" style={{ marginTop: -6 }}>= {+(load * 2).toFixed(2)} kg on the machine</div>}
      <div>
        <div className="label">Reps in reserve — tapping logs the set</div>
        <RirRow value={existing ?? null} onPick={save} />
      </div>
      {onCancel && <button className="small-link" style={{ alignSelf: 'flex-start' }} onClick={onCancel}>Cancel</button>}
    </div>
  );
}
