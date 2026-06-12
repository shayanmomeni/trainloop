// Horizontal day-of-week picker (SAT-SUN-MON-TUE-...). Rest days dimmed.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { PROGRAM, DAY_ORDER } = window.TL;
  const { titleCase } = window.TL.utils;

  function DayPicker({ day, onChange, program }) {
    const programDays = program || PROGRAM;
    return (
      <div className="day-picker">
        {DAY_ORDER.map(d => {
          const meta = programDays[d] || PROGRAM[d];
          const active = day === d;
          const cls = active ? 'pill active' : meta?.isRest ? 'pill rest' : 'pill';
          return (
            <button key={d} onClick={() => onChange(d)} className={cls}>{titleCase(meta?.code || d.slice(0, 3))}</button>
          );
        })}
      </div>
    );
  }

  window.TL.components.DayPicker = DayPicker;
})();
