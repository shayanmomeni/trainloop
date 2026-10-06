// Storage layer: IndexedDB primary, localStorage + sessionStorage mirrors.
// All persistence goes through loadAll() / saveAll().
// Schema lives in INITIAL_DATA below; new top-level collections must be
// added there AND in mergeWithInitial() so legacy blobs upgrade cleanly.
;(() => {
  window.TL = window.TL || {};

  const STORAGE_KEY = 'trainloop-data';
  const AUTH_KEY = 'trainloop-auth';
  const PASSWORD = 'shyn';

  // History cap: max sessions kept per exercise. When any exercise reaches
  // HISTORY_WARN_AT (80%), Profile tab shows a "export now" banner.
  const HISTORY_CAP = 50;
  const HISTORY_WARN_AT = 40;

  const INITIAL_DATA = {
    version: 2,
    profile: {},       // { name, age, heightCm }
    sessions: {},      // key: "YYYY-MM-DD:<day>" → session object
    restDays: {},      // key: "YYYY-MM-DD:<day>" → rest log object
    history: {},       // key: exercise.id → array of past sessions (capped at HISTORY_CAP)
    dailyMetrics: {},  // key: "YYYY-MM-DD" → { activeKcal, totalKcal, steps, restingHr, hrvStatus, bodyBattery, sleepHours, caloriesEaten, notes }
    blocks: {},        // key: block.id → block object (see lib/blocks.js)
    programs: {},      // key: program.id → imported workout plan (see lib/blocks.js)
    measurements: {},  // key: "YYYY-MM-DD" → measurement object (Phase 2.3)
    homeRoutine: {},   // key: "YYYY-MM-DD" → { items: { <exercise.id>: timestamp|null } }
    bannerState: {},   // { historyCap: { dismissedExerciseIds: [...] } }
    seedFlags: {},     // one-shot migration/seed markers (e.g. warModeV41) so re-seeds don't resurrect user-deleted blocks
  };

  function mergeWithInitial(d) {
    return {
      version:       d.version || 1,
      profile:       d.profile       || {},
      sessions:      d.sessions      || {},
      restDays:      d.restDays      || {},
      history:       d.history       || {},
      dailyMetrics:  d.dailyMetrics  || {},
      blocks:        d.blocks        || {},
      programs:      d.programs      || {},
      measurements:  d.measurements  || {},
      homeRoutine:   d.homeRoutine   || {},
      bannerState:   d.bannerState   || {},
      seedFlags:     d.seedFlags     || {},
    };
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no idb'));
      const req = indexedDB.open('trainloop-db', 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbGet(key) {
    try {
      const db = await openDB();
      return new Promise((resolve) => {
        const tx = db.transaction('kv', 'readonly');
        const req = tx.objectStore('kv').get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });
    } catch { return null; }
  }

  async function idbSet(key, value) {
    try {
      const db = await openDB();
      return new Promise((resolve) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch { return false; }
  }

  // Load the FRESHEST mirror, not just "IndexedDB first". Every saveAll
  // stamps savedAt into all three mirrors; if one write silently fails
  // (quota, private mode), that mirror goes stale and must not win on the
  // next load — that's how an edited phase end-date "reverts" after reload.
  // Legacy blobs without savedAt all rank 0, so the old idb-first order holds.
  async function loadAll() {
    const candidates = [];
    const idb = await idbGet(STORAGE_KEY);
    if (idb && typeof idb === 'object') candidates.push(idb);
    try {
      const ls = localStorage.getItem(STORAGE_KEY);
      if (ls) candidates.push(JSON.parse(ls));
    } catch {}
    try {
      const ss = sessionStorage.getItem(STORAGE_KEY);
      if (ss) candidates.push(JSON.parse(ss));
    } catch {}
    if (!candidates.length) return JSON.parse(JSON.stringify(INITIAL_DATA));
    const freshest = candidates.reduce((a, b) => ((b?.savedAt || 0) > (a?.savedAt || 0) ? b : a));
    return mergeWithInitial(freshest);
  }

  async function saveAll(data) {
    const stamped = { ...data, savedAt: Date.now() };
    const str = JSON.stringify(stamped);
    await idbSet(STORAGE_KEY, stamped);
    try { localStorage.setItem(STORAGE_KEY, str); } catch {}
    try { sessionStorage.setItem(STORAGE_KEY, str); } catch {}
  }

  window.TL.storage = {
    STORAGE_KEY, AUTH_KEY, PASSWORD,
    HISTORY_CAP, HISTORY_WARN_AT,
    INITIAL_DATA,
    loadAll, saveAll, mergeWithInitial,
    idbGet, idbSet,
  };
})();
