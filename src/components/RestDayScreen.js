// Rest day screen: 12-min home-routine toggle + cardio/walk log.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { titleCase } = window.TL.utils;
  const { Icon, NumberStepper } = window.TL.components;

  function RestDayScreen({ restLog, onSaveRest }) {
    const [activity, setActivity] = useState(restLog?.activity || 'walking');
    const [duration, setDuration] = useState(restLog?.duration || 0);
    const [distance, setDistance] = useState(restLog?.distance || 0);
    const [steps, setSteps] = useState(restLog?.steps || 0);
    const [avgHr, setAvgHr] = useState(restLog?.avgHr || 0);
    const [calories, setCalories] = useState(restLog?.calories || 0);
    const [homeRoutine, setHomeRoutine] = useState(restLog?.homeRoutine || false);
    const [notes, setNotes] = useState(restLog?.notes || '');
    const [saved, setSaved] = useState(false);

    useEffect(() => {
      if (restLog) {
        setActivity(restLog.activity || 'walking');
        setDuration(restLog.duration || 0);
        setDistance(restLog.distance || 0);
        setSteps(restLog.steps || 0);
        setAvgHr(restLog.avgHr || 0);
        setCalories(restLog.calories || 0);
        setHomeRoutine(restLog.homeRoutine || false);
        setNotes(restLog.notes || '');
      }
    }, [restLog]);

    const handleSave = async () => {
      await onSaveRest({ activity, duration, distance, steps, avgHr, calories, homeRoutine, notes });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    };

    return (
      <div className="col gap-3">
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <div style={{ display: 'inline-flex', color: 'var(--mute)', marginBottom: 10 }}>
            <Icon name="coffee" size={42} />
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text)', marginBottom: 4 }}>Rest day</div>
          <div style={{ color: 'var(--dim)', fontSize: 13, maxWidth: 280, margin: '0 auto' }}>
            No gym. Walking + 12-min home routine. Couch stretch + dead bug for APT.
          </div>
        </div>

        <div className="card card-pad">
          <div className="row between">
            <div>
              <div style={{ fontWeight: 700, color: 'var(--text)' }}>12-min Home Routine</div>
              <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 2 }}>Couch stretch, glute bridge, dead bug, pigeon, cat-cow</div>
            </div>
            <button onClick={() => setHomeRoutine(!homeRoutine)} className={homeRoutine ? 'toggle-box on' : 'toggle-box'}>
              <Icon name="check" size={22} />
            </button>
          </div>
        </div>

        <div className="card card-pad col gap-3">
          <div style={{ fontWeight: 700, color: 'var(--text)' }} className="row gap-2">
            <Icon name="footprints" size={16} /> Cardio / Walk Log
          </div>
          <div>
            <div className="label">Activity</div>
            <div className="grid-4">
              {['walking', 'jogging', 'cycling', 'other'].map(a => (
                <button key={a} onClick={() => setActivity(a)} className={activity === a ? 'activity-btn active' : 'activity-btn'}>
                  {titleCase(a)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid-2">
            <div>
              <div className="label">Duration (min)</div>
              <NumberStepper value={duration} onChange={setDuration} step={5} min={0} />
            </div>
            <div>
              <div className="label">Distance (km)</div>
              <NumberStepper value={distance} onChange={setDistance} step={0.5} min={0} />
            </div>
          </div>
          <div className="grid-3">
            <div>
              <div className="label">Steps</div>
              <input type="number" value={steps || ''} onChange={(e) => setSteps(+e.target.value || 0)} className="num-input" placeholder="0" />
            </div>
            <div>
              <div className="label">Avg HR</div>
              <input type="number" value={avgHr || ''} onChange={(e) => setAvgHr(+e.target.value || 0)} className="num-input" placeholder="0" />
            </div>
            <div>
              <div className="label">Kcal</div>
              <input type="number" value={calories || ''} onChange={(e) => setCalories(+e.target.value || 0)} className="num-input" placeholder="0" />
            </div>
          </div>
          <div>
            <div className="label">Notes (optional)</div>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-input" placeholder="Felt good / windy / etc" />
          </div>
          <button onClick={handleSave} className="btn btn-primary" style={{ width: '100%', padding: '14px' }}>
            {saved ? '✓ Saved' : 'Save rest day log'}
          </button>
        </div>
      </div>
    );
  }

  window.TL.components.RestDayScreen = RestDayScreen;
})();
