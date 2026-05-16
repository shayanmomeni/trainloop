// Horizontal day-of-week picker (SAT-SUN-MON-TUE-...). Rest days dimmed.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { PROGRAM, DAY_ORDER } = window.TL;

  function DayPicker({ day, onChange }) {
    return (
      <div className="day-picker">
        {DAY_ORDER.map(d => {
          const meta = PROGRAM[d];
          const active = day === d;
          const cls = active ? 'pill active' : meta.isRest ? 'pill rest' : 'pill';
          return (
            <button key={d} onClick={() => onChange(d)} className={cls}>{meta.code}</button>
          );
        })}
      </div>
    );
  }

  window.TL.components.DayPicker = DayPicker;
})();
