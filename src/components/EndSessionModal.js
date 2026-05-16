// End-of-workout summary modal (opens when the last set of a session is logged,
// or when the user taps the Garmin-pill "edit" link). Replaces v1's GarminModal:
// adds notes, zone-4 percentage, and auto-fills duration from session.startTime.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { Icon, NumberStepper } = window.TL.components;

  function EndSessionModal({ open, onClose, garminData, sessionStartTime, dateLabel, onSave }) {
    const [duration, setDuration] = useState(0);
    const [avgHr, setAvgHr] = useState(0);
    const [maxHr, setMaxHr] = useState(0);
    const [calories, setCalories] = useState(0);
    const [zone4Pct, setZone4Pct] = useState(0);
    const [recoveryHr, setRecoveryHr] = useState(0);
    const [notes, setNotes] = useState('');

    useEffect(() => {
      if (!open) return;
      if (garminData) {
        setDuration(garminData.duration || 0);
        setAvgHr(garminData.avgHr || 0);
        setMaxHr(garminData.maxHr || 0);
        setCalories(garminData.calories || 0);
        setZone4Pct(garminData.zone4Pct || 0);
        setRecoveryHr(garminData.recoveryHr || 0);
        setNotes(garminData.notes || '');
      } else {
        const auto = sessionStartTime
          ? Math.max(1, Math.round((Date.now() - sessionStartTime) / 60000))
          : 0;
        setDuration(auto);
        setAvgHr(0); setMaxHr(0); setCalories(0); setZone4Pct(0); setRecoveryHr(0);
        setNotes('');
      }
    }, [open, garminData, sessionStartTime]);

    if (!open) return null;

    const save = () => {
      onSave({ duration, avgHr, maxHr, calories, zone4Pct, recoveryHr, notes });
      onClose();
    };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 4 }}>
            <div className="row gap-2"><Icon name="heart" size={18} color="var(--red-text)" /><h2>Workout summary</h2></div>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>
          {dateLabel && <div style={{ fontSize: 11, color: 'var(--mute)', letterSpacing: '0.12em', marginBottom: 12 }}>{dateLabel.toUpperCase()}</div>}

          <div className="col gap-3">
            <div>
              <div className="label">Duration (min) <span style={{ color: 'var(--mute)', textTransform: 'none', letterSpacing: 0 }}>· auto from start</span></div>
              <NumberStepper value={duration} onChange={setDuration} step={1} coarseStep={5} min={0} decimals={0} editable />
            </div>
            <div className="grid-2">
              <div>
                <div className="label">Avg HR (bpm)</div>
                <NumberStepper value={avgHr} onChange={setAvgHr} step={1} coarseStep={10} min={0} decimals={0} editable />
              </div>
              <div>
                <div className="label">Max HR (bpm)</div>
                <NumberStepper value={maxHr} onChange={setMaxHr} step={1} coarseStep={10} min={0} decimals={0} editable />
              </div>
            </div>
            <div className="grid-2">
              <div>
                <div className="label">Calories (kcal)</div>
                <NumberStepper value={calories} onChange={setCalories} step={10} coarseStep={50} min={0} decimals={0} editable />
              </div>
              <div>
                <div className="label">Zone 4+ (%) <span style={{ color: 'var(--mute)', textTransform: 'none', letterSpacing: 0 }}>· optional</span></div>
                <NumberStepper value={zone4Pct} onChange={setZone4Pct} step={1} coarseStep={10} min={0} decimals={0} editable />
              </div>
            </div>
            <div>
              <div className="label">Recovery (hr) <span style={{ color: 'var(--mute)', textTransform: 'none', letterSpacing: 0 }}>· optional</span></div>
              <NumberStepper value={recoveryHr} onChange={setRecoveryHr} step={1} coarseStep={6} min={0} decimals={0} editable />
            </div>
            <div>
              <div className="label">Notes (optional)</div>
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-input" placeholder="Felt strong / left shoulder twingey / 32min for 16 sets / etc" />
            </div>
          </div>

          <button onClick={save} className="btn btn-primary" style={{ width: '100%', marginTop: 18, padding: '14px' }}>
            SAVE WORKOUT
          </button>
          <button onClick={onClose} className="small-link" style={{ width: '100%', textAlign: 'center', marginTop: 6 }}>Skip Garmin data</button>
        </div>
      </div>
    );
  }

  window.TL.components.EndSessionModal = EndSessionModal;
})();
