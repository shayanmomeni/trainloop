// NumberStepper + EffortButtons — reused everywhere.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { Icon } = window.TL.components;
  const { EFFORT_LEVELS } = window.TL;

  function NumberStepper({ value, onChange, step = 2.5, min = 0, big = false }) {
    const dec = () => onChange(Math.max(min, +(value - step).toFixed(2)));
    const inc = () => onChange(+(value + step).toFixed(2));
    return (
      <div className="stepper">
        <button onClick={dec} className="stepper-btn"><Icon name="minus" size={18} /></button>
        <div className={big ? 'stepper-val big' : 'stepper-val'}>{value}</div>
        <button onClick={inc} className="stepper-btn"><Icon name="plus" size={18} /></button>
      </div>
    );
  }

  function EffortButtons({ value, onChange }) {
    return (
      <div className="effort-grid">
        {EFFORT_LEVELS.map(e => {
          const active = value === e.id;
          const cls = `effort-btn effort-${e.cls}${active ? ' active' : ''}`;
          return (
            <button key={e.id} onClick={() => onChange(e.id)} className={cls}>
              <div className="lbl">{e.label}</div>
              <div className="sub">{e.sub}</div>
            </button>
          );
        })}
      </div>
    );
  }

  window.TL.components.NumberStepper = NumberStepper;
  window.TL.components.EffortButtons = EffortButtons;
})();
