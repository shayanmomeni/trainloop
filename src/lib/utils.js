// Small helpers: dates, formatting.
;(() => {
  window.TL = window.TL || {};

  const isoDate = (d = new Date()) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const getCurrentDay = () => DOW[new Date().getDay()];
  const dayOfWeek = (d) => DOW[d.getDay()];

  // Parse "YYYY-MM-DD" as LOCAL midnight (not UTC, which would shift the
  // weekday for users east/west of GMT).
  function parseISODate(s) {
    const [y, m, d] = String(s).split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  // Shift an ISO date string by `days` (signed). Returns ISO string.
  function shiftISO(s, days) {
    const d = parseISODate(s);
    d.setDate(d.getDate() + days);
    return isoDate(d);
  }

  // Display-only: "LEGS A" / "thursday" → "Legs A" / "Thursday". The Chalk
  // redesign removes all-caps app-wide (machine codes excepted).
  function titleCase(s) {
    return String(s ?? '')
      .toLowerCase()
      .replace(/(^|[\s_-])(\S)/g, (m, sep, ch) => (sep === '_' || sep === '-' ? ' ' : sep) + ch.toUpperCase());
  }

  function formatWeight(set, loadType) {
    if (!set || set.weight == null) return '—';
    const w = set.weight;
    if (loadType === 'plate') return `${w}kg/side`;
    if (loadType === 'dumbbell') return `${w}kg/hand`;
    if (loadType === 'bodyweight') return 'BW';
    return `${w}kg`;
  }

  window.TL.utils = { isoDate, getCurrentDay, dayOfWeek, parseISODate, shiftISO, formatWeight, titleCase };
})();
