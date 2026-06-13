// WarmupRow + SetRow — the two row primitives that make up an ExerciseCard body.
// Chalk anatomy (§2.2–2.3): warm-ups are 44px tap-to-toggle check rows; the
// working-set entry is two stepper clusters + the effort row, where tapping
// an effort IS the save (no separate confirm). Saved rows open the
// edit/delete sheet on tap.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { NumberStepper, EffortButtons, EditDeleteSheet } = window.TL.components;
  const { EFFORT_LEVELS } = window.TL;
  const { loadIncrement } = window.TL.logic;

  function WarmupRow({ idx, percent, workingWeight, exercise, saved, onSave, onDelete }) {
    // Round to the equipment's actual increment (1.25/side plate, 2.5
    // otherwise) — a 0.5kg-rounded number isn't loadable on a stack machine.
    const inc = loadIncrement(exercise.loadType);
    const isBw = exercise.loadType === 'bodyweight';
    const hasWorking = workingWeight > 0;
    const suggestedWeight = hasWorking ? +(Math.round(workingWeight * percent / inc) * inc).toFixed(2) : 0;
    const targetReps = [8, 5, 3][idx];
    const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';
    const done = !!saved;
    const w = done ? saved.weight : suggestedWeight;
    const r = done ? saved.reps : targetReps;
    // First-time / no working weight yet: show "— × 8" rather than "0 kg × 8".
    const detail = isBw
      ? `${r} reps`
      : (!done && !hasWorking) ? `— × ${r}` : `${w} ${weightSuffix} × ${r}`;
    // Can't check off a weighted warm-up before a working weight exists.
    const actionable = done || isBw || hasWorking;
    const toggle = () => {
      if (!actionable) return;
      if (done) onDelete?.();
      else onSave({ weight: suggestedWeight, reps: targetReps });
    };
    return (
      <button type="button" onClick={toggle} disabled={!actionable}
        className={`wu-check-row${actionable ? '' : ' wu-pending'}`}>
        <span className={`wu-circ${done ? ' on' : ''}`}>{done ? '✓' : ''}</span>
        <span className="wu-name">{Math.round(percent * 100)}%</span>
        <span className="mono wu-detail">{detail}</span>
      </button>
    );
  }

  function SetRow({ setIdx, set, prevWeight, prevReps, exercise, onSave, onDelete, onWeightDraft }) {
    const [editing, setEditing] = useState(!set);
    const [weight, setWeight] = useState(set?.weight ?? prevWeight ?? 0);
    const [reps, setReps] = useState(set?.reps ?? prevReps ?? exercise.repsMax);
    const [userEdited, setUserEdited] = useState(false);
    const [sheetOpen, setSheetOpen] = useState(false);

    useEffect(() => {
      if (!set && !userEdited) {
        setWeight(prevWeight ?? 0);
        setReps(prevReps ?? exercise.repsMax);
      }
    }, [prevWeight, prevReps, set, userEdited, exercise.repsMax]);

    const isBw = exercise.loadType === 'bodyweight';
    const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';

    // Report the live weight draft (set-1 only, weighted) so warm-ups can
    // compute from it before the working set is logged.
    const changeWeight = (v) => { setUserEdited(true); setWeight(v); onWeightDraft?.(v); };

    // Effort = save (§2.3): tapping an effort logs the set immediately.
    const logWith = (effortId) => {
      const updating = !!set;
      onSave({ weight, reps, effort: effortId });
      setEditing(false);
      setUserEdited(false);
      window.TL.toast?.(`Set ${setIdx + 1} ${updating ? 'updated' : 'logged'} · ${isBw ? `${reps} reps` : `${weight} kg × ${reps}`}`);
    };

    if (set && !editing) {
      const eff = EFFORT_LEVELS.find(e => e.id === set.effort);
      return (
        <>
          <button type="button" className="set-row" onClick={() => setSheetOpen(true)} style={{ width: '100%', textAlign: 'left' }}>
            <div className="row gap-3">
              <span className="set-label">Set {setIdx + 1}</span>
              <span className="mono" style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>
                {isBw ? `${set.reps} reps` : `${set.weight} ${weightSuffix} × ${set.reps}`}
              </span>
              <span className={`eff-chip ${eff?.cls || ''}`} style={{ marginLeft: 'auto' }}>{eff?.label || set.effort}</span>
            </div>
          </button>
          <EditDeleteSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            label={`Set ${setIdx + 1} · ${exercise.name}`}
            onEdit={() => setEditing(true)}
            onDelete={onDelete}
          />
        </>
      );
    }

    return (
      <div className="set-row editing">
        <div className="row between" style={{ alignItems: 'baseline', marginBottom: 10 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Set {setIdx + 1} of {exercise.sets}</span>
          {exercise.rest ? <span style={{ fontSize: 12, color: 'var(--text-faint)' }}>rest {exercise.rest} after</span> : null}
        </div>
        <div className="col gap-3">
          <div className="row gap-3" style={{ alignItems: 'flex-end' }}>
            {!isBw && (
              <div style={{ flex: 1.25, minWidth: 0 }}>
                <div className="label">Weight · {weightSuffix}</div>
                <NumberStepper value={weight} onChange={changeWeight} step={loadIncrement(exercise.loadType)} coarseStep={5} editable />
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="label">Reps · {exercise.repsMin}–{exercise.repsMax}</div>
              <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={0} decimals={0} editable />
            </div>
          </div>
          {exercise.loadType === 'plate' && (
            <div style={{ fontSize: 13, color: 'var(--text-faint)', marginTop: -6 }}>= {weight * 2} kg total on the machine</div>
          )}
          <div>
            <div className="label">How was the last rep? Tapping logs the set.</div>
            <EffortButtons value={set?.effort ?? null} onChange={logWith} />
          </div>
          {set && (
            <button onClick={() => { setEditing(false); setUserEdited(false); }} className="small-link" style={{ alignSelf: 'flex-start' }}>Cancel</button>
          )}
        </div>
      </div>
    );
  }

  window.TL.components.WarmupRow = WarmupRow;
  window.TL.components.SetRow = SetRow;
})();
