// Training blocks — multi-week phases (cut / maintenance / bulk / recomp).
// One block is "active" at a time: the block whose [startDate, endDate?] covers
// today, otherwise the most recently started. Every session and rest-day record
// carries blockId so Stats/Profile can filter by block.
;(() => {
  window.TL = window.TL || {};
  const { isoDate } = window.TL.utils;

  // The block that existing v1 sessions get migrated into. Matches Shayan's
  // current Beach Body Cut v3. Editable from Profile tab.
  const BUILTIN_BLOCK_ID = 'block_2026_05_16';
  const BUILTIN_BLOCK = {
    id: BUILTIN_BLOCK_ID,
    name: 'Beach Body Cut v3',
    phase: 'cut',
    startDate: '2026-05-16',
    endDate: null,
    programRef: 'cut_v3',
    goal: '75kg @ 12% BF',
    notes: '',
  };

  function listBlocks(data) {
    return Object.values(data?.blocks || {});
  }

  function getActiveBlock(data, today = isoDate()) {
    const blocks = listBlocks(data);
    if (!blocks.length) return null;
    const covering = blocks.find(b => {
      if (!b.startDate) return false;
      if (b.startDate > today) return false;
      if (b.endDate && b.endDate < today) return false;
      return true;
    });
    if (covering) return covering;
    return blocks.slice().sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))[0] || null;
  }

  // Idempotent migration: ensures at least the builtin block exists if none do,
  // then back-fills blockId on any session/rest record that lacks one.
  function ensureBlocksMigrated(data) {
    let blocks = data.blocks || {};
    if (Object.keys(blocks).length === 0) {
      blocks = { [BUILTIN_BLOCK_ID]: { ...BUILTIN_BLOCK } };
    }
    const active = getActiveBlock({ ...data, blocks }) || BUILTIN_BLOCK;

    const sessions = { ...(data.sessions || {}) };
    const restDays = { ...(data.restDays || {}) };
    let mutated = false;

    for (const k of Object.keys(sessions)) {
      const s = sessions[k];
      if (s && !s.blockId) {
        sessions[k] = { ...s, blockId: active.id };
        mutated = true;
      }
    }
    for (const k of Object.keys(restDays)) {
      const r = restDays[k];
      if (r && !r.blockId) {
        restDays[k] = { ...r, blockId: active.id };
        mutated = true;
      }
    }

    if (!mutated && blocks === data.blocks) return data;
    return { ...data, blocks, sessions, restDays };
  }

  function summarizeBlock(data, blockId) {
    const sessions = Object.values(data.sessions || {}).filter(s => s.blockId === blockId);
    const restDays = Object.values(data.restDays || {}).filter(r => r.blockId === blockId);
    let totalSets = 0;
    for (const s of sessions) {
      for (const ex of (s.exercises || [])) {
        totalSets += (ex.sets || []).filter(Boolean).length;
      }
    }
    const dates = sessions.map(s => s.date).filter(Boolean).sort();
    return {
      blockId,
      sessions: sessions.length,
      restDays: restDays.length,
      totalSets,
      firstDate: dates[0] || null,
      lastDate: dates[dates.length - 1] || null,
    };
  }

  function dayOfBlock(block, today = isoDate()) {
    if (!block?.startDate) return null;
    const a = new Date(block.startDate);
    const b = new Date(today);
    const diff = Math.floor((b - a) / 86400000);
    return diff < 0 ? null : diff + 1;
  }

  function lengthOfBlock(block) {
    if (!block?.startDate || !block?.endDate) return null;
    const a = new Date(block.startDate);
    const b = new Date(block.endDate);
    return Math.floor((b - a) / 86400000) + 1;
  }

  window.TL.blocks = {
    BUILTIN_BLOCK_ID, BUILTIN_BLOCK,
    listBlocks, getActiveBlock, ensureBlocksMigrated, summarizeBlock,
    dayOfBlock, lengthOfBlock,
  };
})();
