// Small helpers: dates, formatting.
;(() => {
  window.TL = window.TL || {};

  const isoDate = (d = new Date()) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const getCurrentDay = () => {
    const map = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return map[new Date().getDay()];
  };

  function formatWeight(set, loadType) {
    if (!set || set.weight == null) return '—';
    const w = set.weight;
    if (loadType === 'plate') return `${w}kg/side`;
    if (loadType === 'dumbbell') return `${w}kg/hand`;
    if (loadType === 'bodyweight') return 'BW';
    return `${w}kg`;
  }

  window.TL.utils = { isoDate, getCurrentDay, formatWeight };
})();
