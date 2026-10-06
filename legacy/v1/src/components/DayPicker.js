// Horizontal day-of-week picker (Sat-Sun-Mon-…). Selected = ink pill;
// rest days carry a blue dot (§2.5).
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { PROGRAM, DAY_ORDER } = window.TL;
  const { titleCase } = window.TL.utils;
  const { getProgramDay } = window.TL.blocks;

  function DayPicker({ day, onChange, program }) {
    const programDays = program || PROGRAM;
    return (
      <div className="day-picker">
        {DAY_ORDER.map(d => {
          // Tabs derive ONLY from the active plan; a day the plan doesn't
          // define is a rest day, never the built-in program's workout.
          const meta = getProgramDay(programDays, d);
          const active = day === d;
          const cls = active ? 'pill active' : meta?.isRest ? 'pill rest' : 'pill';
          return (
            <button key={d} onClick={() => onChange(d)} className={cls}>
              {titleCase(meta?.code || d.slice(0, 3))}
              {meta?.isRest && <span className="pill-dot" />}
            </button>
          );
        })}
      </div>
    );
  }

  window.TL.components.DayPicker = DayPicker;
})();
