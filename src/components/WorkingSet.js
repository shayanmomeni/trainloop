// WarmupRow + SetRow — the two row primitives that make up an ExerciseCard body.
// Long-press on a saved/collapsed row opens an EditDeleteSheet with Edit + Delete
// actions; tapping the inline edit pencil remains a one-tap shortcut to Edit.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { Icon, NumberStepper, EffortButtons, useLongPress, EditDeleteSheet } = window.TL.components;
  const { EFFORT_LEVELS } = window.TL;

  // Prevent the long-press timer from firing when the user is tapping an inner
  // control (edit pencil, etc).
  const stopPress = { onPointerDown: (e) => e.stopPropagation() };

  function WarmupRow({ idx, percent, workingWeight, exercise, saved, onSave, onDelete, locked }) {
    const suggestedWeight = workingWeight > 0 ? Math.round(workingWeight * percent * 2) / 2 : 0;
    const targetReps = [8, 5, 3][idx];
    const [editing, setEditing] = useState(!saved);
    const [weight, setWeight] = useState(saved?.weight ?? suggestedWeight);
    const [reps, setReps] = useState(saved?.reps ?? targetReps);
    const [userEdited, setUserEdited] = useState(false);
    const [sheetOpen, setSheetOpen] = useState(false);
    const longPress = useLongPress(() => setSheetOpen(true));

    useEffect(() => {
      if (!saved && !userEdited) {
        setWeight(suggestedWeight);
        setReps(targetReps);
      }
    }, [suggestedWeight, targetReps, saved, userEdited]);

    const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';

    if (locked && saved) {
      return (
        <div className="wu-row saved row between">
          <div className="row gap-3">
            <div className="wu-label" style={{ width: 36 }}>WU{idx + 1}</div>
            <div className="mono" style={{ color: 'var(--amber-text)', fontSize: 13 }}>
              {saved.weight}{weightSuffix} <span style={{ color: 'rgba(251,191,36,0.5)', margin: '0 4px' }}>×</span> {saved.reps}
            </div>
          </div>
          <Icon name="check" size={14} color="var(--amber-text)" />
        </div>
      );
    }

    if (saved && !editing) {
      return (
        <>
          <div className="wu-row saved row between long-pressable" {...longPress.bind}>
            <div className="row gap-3">
              <div className="wu-label" style={{ width: 36 }}>WU{idx + 1}</div>
              <div className="mono" style={{ color: 'var(--amber-text)', fontSize: 13 }}>
                {saved.weight}{weightSuffix} <span style={{ color: 'rgba(251,191,36,0.5)', margin: '0 4px' }}>×</span> {saved.reps}
              </div>
            </div>
            <div className="row gap-2">
              <Icon name="check" size={14} color="var(--amber-text)" />
              <button onClick={() => setEditing(true)} {...stopPress} className="btn-ghost" style={{ color: 'rgba(251,191,36,0.6)' }}><Icon name="edit" size={12} /></button>
            </div>
          </div>
          <EditDeleteSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            label={`Warm-up ${idx + 1}`}
            onEdit={() => setEditing(true)}
            onDelete={onDelete}
          />
        </>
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
            <NumberStepper value={weight} onChange={(v) => { setUserEdited(true); setWeight(v); }} step={1.25} coarseStep={5} editable />
          </div>
          <div>
            <div className="label">Reps</div>
            <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={1} decimals={0} editable />
          </div>
        </div>
        <button onClick={() => { onSave({ weight, reps }); setEditing(false); setUserEdited(false); }} className="wu-save-btn">
          ✓ WARM-UP DONE
        </button>
      </div>
    );
  }

  function SetRow({ setIdx, set, prevWeight, prevReps, exercise, onSave, onDelete, locked }) {
    const [editing, setEditing] = useState(!set);
    const [weight, setWeight] = useState(set?.weight ?? prevWeight ?? 0);
    const [reps, setReps] = useState(set?.reps ?? prevReps ?? exercise.repsMax);
    const [effort, setEffort] = useState(set?.effort ?? null);
    const [userEdited, setUserEdited] = useState(false);
    const [sheetOpen, setSheetOpen] = useState(false);
    const longPress = useLongPress(() => setSheetOpen(true));

    useEffect(() => {
      if (!set && !userEdited) {
        setWeight(prevWeight ?? 0);
        setReps(prevReps ?? exercise.repsMax);
      }
    }, [prevWeight, prevReps, set, userEdited, exercise.repsMax]);

    const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';

    // Locked branch — show static, no edit / no long-press / no sheet.
    if (locked) {
      if (!set) return null;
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
            <span className={`eff-summary ${eff?.id}`}>{eff?.label}</span>
          </div>
        </div>
      );
    }

    const handleSave = () => {
      if (effort == null) return;
      onSave({ weight, reps, effort });
      setEditing(false);
      setUserEdited(false);
    };

    if (set && !editing) {
      const eff = EFFORT_LEVELS.find(e => e.id === set.effort);
      const cls = `set-row long-pressable eff-${eff?.cls || ''}`;
      return (
        <>
          <div className={cls} {...longPress.bind}>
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
                <button onClick={() => setEditing(true)} {...stopPress} className="btn-ghost"><Icon name="edit" size={14} /></button>
              </div>
            </div>
          </div>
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
        <div className="section-eyebrow ws" style={{ marginBottom: 10 }}>WORKING SET {setIdx + 1}</div>
        <div className="col gap-3">
          {exercise.loadType === 'bodyweight' ? (
            <div>
              <div className="label">Reps ({exercise.repsMin}-{exercise.repsMax} target)</div>
              <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={0} decimals={0} editable />
            </div>
          ) : (
            <>
              <div className="grid-2">
                <div>
                  <div className="label">Weight ({weightSuffix})</div>
                  <NumberStepper value={weight} onChange={(v) => { setUserEdited(true); setWeight(v); }} step={1.25} coarseStep={5} editable />
                </div>
                <div>
                  <div className="label">Reps ({exercise.repsMin}-{exercise.repsMax})</div>
                  <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={0} decimals={0} editable />
                </div>
              </div>
              {exercise.loadType === 'plate' && (
                <div className="mute-text" style={{ fontSize: 10, marginTop: -4 }}>= {weight * 2}kg total on machine</div>
              )}
            </>
          )}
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
