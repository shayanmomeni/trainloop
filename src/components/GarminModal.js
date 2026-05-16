// Garmin entry modal (opened from SessionBottomBar when all sets are done).
// NOTE: Phase 2.5 will replace this with a richer EndSessionModal that
// auto-fills duration from session.startTime and adds notes + zone-4 + recovery.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { Icon, NumberStepper } = window.TL.components;

  function GarminModal({ open, onClose, garminData, onSave }) {
    const [duration, setDuration] = useState(0);
    const [avgHr, setAvgHr] = useState(0);
    const [maxHr, setMaxHr] = useState(0);
    const [calories, setCalories] = useState(0);
    const [recoveryHr, setRecoveryHr] = useState(0);

    useEffect(() => {
      if (open && garminData) {
        setDuration(garminData.duration || 0);
        setAvgHr(garminData.avgHr || 0);
        setMaxHr(garminData.maxHr || 0);
        setCalories(garminData.calories || 0);
        setRecoveryHr(garminData.recoveryHr || 0);
      } else if (open && !garminData) {
        setDuration(0); setAvgHr(0); setMaxHr(0); setCalories(0); setRecoveryHr(0);
      }
    }, [open, garminData]);

    if (!open) return null;

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 14 }}>
            <div className="row gap-2"><Icon name="heart" size={18} color="var(--red-text)" /><h2>Garmin Data</h2></div>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 14 }}>Log key numbers from your watch for trend analysis.</div>
          <div className="col gap-3">
            <div>
              <div className="label">Duration (min)</div>
              <NumberStepper value={duration} onChange={setDuration} step={1} min={0} />
            </div>
            <div className="grid-2">
              <div>
                <div className="label">Avg HR</div>
                <NumberStepper value={avgHr} onChange={setAvgHr} step={1} min={0} />
              </div>
              <div>
                <div className="label">Max HR</div>
                <NumberStepper value={maxHr} onChange={setMaxHr} step={1} min={0} />
              </div>
            </div>
            <div className="grid-2">
              <div>
                <div className="label">Calories</div>
                <NumberStepper value={calories} onChange={setCalories} step={10} min={0} />
              </div>
              <div>
                <div className="label">Recovery (hr)</div>
                <NumberStepper value={recoveryHr} onChange={setRecoveryHr} step={1} min={0} />
              </div>
            </div>
          </div>
          <button onClick={() => { onSave({ duration, avgHr, maxHr, calories, recoveryHr }); onClose(); }} className="btn btn-primary" style={{ width: '100%', marginTop: 18, padding: '14px' }}>
            SAVE GARMIN DATA
          </button>
          <button onClick={onClose} className="small-link" style={{ width: '100%', textAlign: 'center', marginTop: 6 }}>Skip for now</button>
        </div>
      </div>
    );
  }

  window.TL.components.GarminModal = GarminModal;
})();
