// Effort-scale explainer modal (opened from Train tab info button).
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { Icon } = window.TL.components;
  const { EFFORT_LEVELS } = window.TL;

  function EffortInfoModal({ open, onClose }) {
    if (!open) return null;
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 14 }}>
            <h2>How effort works</h2>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 16 }}>
            After the last rep, ask: <span style={{ color: 'var(--text)', fontWeight: 700 }}>"Could I have done another clean rep?"</span>
          </div>
          <div className="col gap-3" style={{ marginBottom: 18 }}>
            {EFFORT_LEVELS.map(e => (
              <div key={e.id} className="row gap-3">
                <div className={`effort-btn effort-${e.cls} active`} style={{ width: 60, height: 56, flexShrink: 0, padding: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                  <div className="lbl">{e.label}</div>
                </div>
                <div className="flex-1">
                  <div style={{ fontWeight: 700, color: 'var(--text)', fontSize: 14 }}>{e.sub}</div>
                  <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 2 }}>
                    {e.id === 'easy' && 'Too light. Log honestly — app suggests heavier next time.'}
                    {e.id === 'good' && '✓ Target zone. Most sets should land here.'}
                    {e.id === 'limit' && 'Max for that weight. OK on last set of an exercise.'}
                    {e.id === 'failed' && 'Missed rep or form broke. Reduce next time.'}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="divider" style={{ paddingTop: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text)', letterSpacing: '0.12em', marginBottom: 10 }}>EXAMPLES (target 8-10 reps)</div>
            <div className="col gap-2" style={{ fontSize: 12 }}>
              <div className="row gap-2"><span style={{ color: 'var(--accent-text)', fontWeight: 800, width: 50 }}>GOOD</span><span>Did 10, could have done 1 more</span></div>
              <div className="row gap-2"><span style={{ color: 'var(--amber-text)', fontWeight: 800, width: 50 }}>LIMIT</span><span>Did 10, zero more possible</span></div>
              <div className="row gap-2"><span style={{ color: 'var(--amber-text)', fontWeight: 800, width: 50 }}>LIMIT</span><span>Did 8, couldn't grind a 9th</span></div>
              <div className="row gap-2"><span style={{ color: 'var(--blue-text)', fontWeight: 800, width: 50 }}>EASY</span><span>Did 10, had 3-4 more in tank</span></div>
              <div className="row gap-2"><span style={{ color: 'var(--red-text)', fontWeight: 800, width: 50 }}>FAIL</span><span>Did 6, missed rep 7 or form broke</span></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  window.TL.components.EffortInfoModal = EffortInfoModal;
})();
