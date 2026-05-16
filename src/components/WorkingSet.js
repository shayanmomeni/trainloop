// WarmupRow + SetRow — the two row primitives that make up an ExerciseCard body.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { Icon, NumberStepper, EffortButtons } = window.TL.components;
  const { EFFORT_LEVELS } = window.TL;

  function WarmupRow({ idx, percent, workingWeight, exercise, saved, onSave }) {
    const suggestedWeight = workingWeight > 0 ? Math.round(workingWeight * percent * 2) / 2 : 0;
    const targetReps = [8, 5, 3][idx];
    const [editing, setEditing] = useState(!saved);
    const [weight, setWeight] = useState(saved?.weight ?? suggestedWeight);
    const [reps, setReps] = useState(saved?.reps ?? targetReps);
    const [userEdited, setUserEdited] = useState(false);

    useEffect(() => {
      if (!saved && !userEdited) {
        setWeight(suggestedWeight);
        setReps(targetReps);
      }
    }, [suggestedWeight, targetReps, saved, userEdited]);

    const weightStep = exercise.loadType === 'plate' ? 1.25 : 2.5;
    const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';

    if (saved && !editing) {
      return (
        <div className="wu-row saved row between">
          <div className="row gap-3">
            <div className="wu-label" style={{ width: 36 }}>WU{idx + 1}</div>
            <div className="mono" style={{ color: 'var(--amber-text)', fontSize: 13 }}>
              {saved.weight}{weightSuffix} <span style={{ color: 'rgba(251,191,36,0.5)', margin: '0 4px' }}>×</span> {saved.reps}
            </div>
          </div>
          <div className="row gap-2">
            <Icon name="check" size={14} color="var(--amber-text)" />
            <button onClick={() => setEditing(true)} className="btn-ghost" style={{ color: 'rgba(251,191,36,0.6)' }}><Icon name="edit" size={12} /></button>
          </div>
        </div>
      );
    }

    return (
      <div className="wu-row">
        <div className="row between" style={{ marginBottom: 8 }}>
          <div className="wu-label">WU{idx + 1} <span style={{ marginLeft: 4, opacity: 0.7 }}>({Math.round(percent * 100)}%)</span></div>
          <div className="wu-target">target: ~{targetReps} reps</div>
        </div>
        <div className="grid-2" style={{ marginBottom: 8 }}>
          <div>
            <div className="label">Weight ({weightSuffix})</div>
            <NumberStepper value={weight} onChange={(v) => { setUserEdited(true); setWeight(v); }} step={weightStep} />
          </div>
          <div>
            <div className="label">Reps</div>
            <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={1} />
          </div>
        </div>
        <button onClick={() => { onSave({ weight, reps }); setEditing(false); setUserEdited(false); }} className="wu-save-btn">
          ✓ WARM-UP DONE
        </button>
      </div>
    );
  }

  function SetRow({ setIdx, set, prevWeight, prevReps, exercise, onSave }) {
    const [editing, setEditing] = useState(!set);
    const [weight, setWeight] = useState(set?.weight ?? prevWeight ?? 0);
    const [reps, setReps] = useState(set?.reps ?? prevReps ?? exercise.repsMax);
    const [effort, setEffort] = useState(set?.effort ?? null);
    const [userEdited, setUserEdited] = useState(false);

    useEffect(() => {
      if (!set && !userEdited) {
        setWeight(prevWeight ?? 0);
        setReps(prevReps ?? exercise.repsMax);
      }
    }, [prevWeight, prevReps, set, userEdited, exercise.repsMax]);

    const weightStep = exercise.loadType === 'plate' ? 1.25 : 2.5;
    const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';

    const handleSave = () => {
      if (effort == null) return;
      onSave({ weight, reps, effort });
      setEditing(false);
      setUserEdited(false);
    };

    if (set && !editing) {
      const eff = EFFORT_LEVELS.find(e => e.id === set.effort);
      const cls = `set-row eff-${eff?.cls || ''}`;
      return (
        <div className={cls}>
          <div className="row between">
            <div className="row gap-3">
              <div className="set-label">SET {setIdx + 1}</div>
              <div className="mono" style={{ color: 'var(--text)' }}>
                {exercise.loadType === 'bodyweight' ? 'BW' : `${set.weight}${weightSuffix}`}
                <span className="mute-text" style={{ margin: '0 8px' }}>×</span>
                {set.reps}<span className="mute-text" style={{ fontSize: 11, marginLeft: 4 }}>reps</span>
              </div>
            </div>
            <div className="row gap-2">
              <span className={`eff-summary ${eff?.id}`}>{eff?.label}</span>
              <button onClick={() => setEditing(true)} className="btn-ghost"><Icon name="edit" size={14} /></button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="set-row editing">
        <div className="section-eyebrow ws" style={{ marginBottom: 10 }}>WORKING SET {setIdx + 1}</div>
        <div className="col gap-3">
          {exercise.loadType !== 'bodyweight' && (
            <div>
              <div className="label">Weight ({weightSuffix})</div>
              <NumberStepper value={weight} onChange={(v) => { setUserEdited(true); setWeight(v); }} step={weightStep} big />
              {exercise.loadType === 'plate' && <div className="mute-text" style={{ fontSize: 11, marginTop: 4, marginLeft: 8 }}>= {weight * 2}kg total on machine</div>}
            </div>
          )}
          <div>
            <div className="label">Reps ({exercise.repsMin}-{exercise.repsMax} target)</div>
            <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={0} big />
          </div>
          <div>
            <div className="label">Effort (after last rep)</div>
            <EffortButtons value={effort} onChange={setEffort} />
          </div>
          <div className="row gap-2" style={{ paddingTop: 4 }}>
            <button onClick={handleSave} disabled={effort == null} className="btn btn-primary flex-1" style={{ padding: '14px' }}>
              {effort == null ? 'Pick effort to save' : 'SAVE SET'}
            </button>
            {set && <button onClick={() => setEditing(false)} className="btn btn-dark">cancel</button>}
          </div>
        </div>
      </div>
    );
  }

  window.TL.components.WarmupRow = WarmupRow;
  window.TL.components.SetRow = SetRow;
})();
