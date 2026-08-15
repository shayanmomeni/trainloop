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

  // WAR MODE v4.1 — aggressive cut phase seeded as a NEW block. It never touches
  // BUILTIN_BLOCK or its logged history. programRef 'cut_v3' points at the
  // built-in program (=== BUILTIN_PROGRAM_ID, declared below; literal here to
  // avoid the TDZ). Idempotently seeded by ensureBlocksMigrated(); being the
  // most-recently-started block that covers today, it wins getActiveBlock() for
  // 08–26 Jul 2026, after which the open-ended cut block takes over again.
  const WAR_MODE_BLOCK_ID = 'block_2026_07_08';
  const WAR_MODE_BLOCK = {
    id: WAR_MODE_BLOCK_ID,
    name: 'WAR MODE v4.1',
    phase: 'cut',
    startDate: '2026-07-08',
    endDate: '2026-07-26',
    programRef: 'cut_v3',
    goal: '76.7kg @ ~13.5%',
    notes: '',
  };

  function listBlocks(data) {
    return Object.values(data?.blocks || {});
  }

  function getActiveBlock(data, today = isoDate()) {
    const blocks = listBlocks(data);
    if (!blocks.length) return null;
    const byStartDesc = (a, b) => (b.startDate || '').localeCompare(a.startDate || '');
    // Among blocks whose [startDate, endDate?] covers today, the most recently
    // started one wins — so a fresh phase overrides an older open-ended block.
    const covering = blocks.filter(b => {
      if (!b.startDate) return false;
      if (b.startDate > today) return false;
      if (b.endDate && b.endDate < today) return false;
      return true;
    });
    if (covering.length) return covering.slice().sort(byStartDesc)[0];
    return blocks.slice().sort(byStartDesc)[0] || null;
  }

  // Idempotent cleanup: drops sessions that have no logged content. Older
  // data may have phantoms from the day-picker auto-create flow before we
  // switched to lazy creation. A session counts as "has content" if it has
  // at least one logged set OR warm-up, garmin numbers/notes, OR
  // completed=true (user explicitly finished it even with zero sets).
  function cleanupEmptySessions(data) {
    const sessions = data?.sessions || {};
    const kept = {};
    let mutated = false;
    for (const [k, s] of Object.entries(sessions)) {
      const hasSets = (s?.exercises || []).some(ex => (ex?.sets || []).some(set => set));
      const hasWarmups = (s?.exercises || []).some(ex => (ex?.warmups || []).some(w => w));
      const g = s?.garmin;
      const hasGarmin = !!(g && (g.avgHr || g.duration || g.calories || g.notes));
      const isCompleted = !!s?.completed;
      // Any added (session-scoped) exercise is user intent to keep the session,
      // even before its first set is logged — otherwise a reload between
      // "add exercise" and "log a set" would silently drop it and its sets.
      const hasExtras = (s?.extras || []).length > 0;
      if (hasSets || hasWarmups || hasGarmin || isCompleted || hasExtras) {
        kept[k] = s;
      } else {
        mutated = true;
      }
    }
    if (!mutated) return data;
    return { ...data, sessions: kept };
  }

  // Junk blocks that leaked into some persisted blobs and should never exist.
  // Removed on every load so they can't reappear. Keep this list tiny and
  // specific — it hard-deletes by id.
  const JUNK_BLOCK_IDS = ['block_2026_05_17_712'];

  // Idempotent cleanup: hard-drops any known junk block by id (e.g. the stray
  // "Bulk" block_2026_05_17_712 that seeded into a few blobs). Lives in
  // persisted data, not the source seed, so this is the only place it's purged.
  function cleanupJunkBlocks(data) {
    const blocks = data?.blocks || {};
    let mutated = false;
    const kept = {};
    for (const [id, b] of Object.entries(blocks)) {
      if (JUNK_BLOCK_IDS.includes(id)) { mutated = true; continue; }
      kept[id] = b;
    }
    if (!mutated) return data;
    return { ...data, blocks: kept };
  }

  // Idempotent cleanup: drops blocks named "Untitled block" that have no
  // sessions or rest-days referencing their id. Older data may have these
  // from before name-validation was added.
  function cleanupUntitledBlocks(data) {
    const blocks = data?.blocks || {};
    const sessions = Object.values(data?.sessions || {});
    const restDays = Object.values(data?.restDays || {});
    const referencedIds = new Set([
      ...sessions.map(s => s?.blockId).filter(Boolean),
      ...restDays.map(r => r?.blockId).filter(Boolean),
    ]);
    let mutated = false;
    const kept = {};
    for (const [id, b] of Object.entries(blocks)) {
      const isUntitled = !b?.name || b.name.trim() === '' || b.name.trim().toLowerCase() === 'untitled block';
      if (isUntitled && !referencedIds.has(id)) {
        mutated = true;
        continue; // drop
      }
      kept[id] = b;
    }
    if (!mutated) return data;
    return { ...data, blocks: kept };
  }

  // Idempotent migration: ensures at least the builtin block exists if none do,
  // seeds the WAR MODE v4.1 block, then back-fills blockId on any session/rest
  // record that lacks one.
  function ensureBlocksMigrated(data) {
    let blocks = data.blocks || {};
    if (Object.keys(blocks).length === 0) {
      blocks = { [BUILTIN_BLOCK_ID]: { ...BUILTIN_BLOCK } };
    }
    // Back-fill uses the active block computed WITHOUT WAR MODE, so any legacy
    // unlabeled record attaches to its original phase, not the new block.
    const active = getActiveBlock({ ...data, blocks }) || BUILTIN_BLOCK;

    // Seed WAR MODE v4.1 as a brand-new block ONCE per data blob (never
    // overwrites an existing, possibly user-edited copy; does not touch
    // BUILTIN_BLOCK). The seedFlags gate matters: without it, a user-deleted
    // WAR MODE block would resurrect on every load, making it undeletable.
    let seedFlags = data.seedFlags || {};
    if (!blocks[WAR_MODE_BLOCK_ID] && !seedFlags.warModeV41) {
      blocks = { ...blocks, [WAR_MODE_BLOCK_ID]: { ...WAR_MODE_BLOCK } };
    }
    if (!seedFlags.warModeV41) {
      seedFlags = { ...seedFlags, warModeV41: true };
    }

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

    if (!mutated && blocks === data.blocks && seedFlags === data.seedFlags) return data;
    return { ...data, blocks, sessions, restDays, seedFlags };
  }

  // Restore deleted blocks from a full-export backup so orphaned sessions and
  // rest-days relink automatically (they keep their original blockId; a
  // session is "unassigned" only while that id has no matching block). Only
  // recreates blocks that are BOTH missing AND referenced by a session or
  // rest-day — never overwrites an existing block, never resurrects junk or
  // unrelated deleted blocks. Throws on a malformed backup.
  function restoreBlocksFromBackup(data, backup) {
    if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
      throw new Error('Backup must be a JSON object');
    }
    const backupBlocks = backup.blocks;
    if (!backupBlocks || typeof backupBlocks !== 'object' || Array.isArray(backupBlocks) || Object.keys(backupBlocks).length === 0) {
      throw new Error('Backup has no `blocks` object');
    }
    const existing = data?.blocks || {};
    const sessions = Object.values(data?.sessions || {});
    const restDays = Object.values(data?.restDays || {});
    const referenced = new Set(
      [...sessions, ...restDays].map(x => x?.blockId).filter(Boolean)
    );
    let blocks = existing;
    const restoredIds = [];
    const stillMissing = [];
    for (const id of referenced) {
      if (existing[id] || JUNK_BLOCK_IDS.includes(id)) continue;
      const b = backupBlocks[id];
      if (b && typeof b === 'object' && !Array.isArray(b)) {
        blocks = { ...blocks, [id]: { ...b, id } };
        restoredIds.push(id);
      } else {
        stillMissing.push(id);
      }
    }
    const restoredSet = new Set(restoredIds);
    return {
      data: restoredIds.length ? { ...data, blocks } : data,
      restoredIds,
      stillMissing,
      relinkedSessions: sessions.filter(s => restoredSet.has(s?.blockId)).length,
      relinkedRestDays: restDays.filter(r => restoredSet.has(r?.blockId)).length,
    };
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

  // --- Programs --------------------------------------------------------------
  // The hardcoded program in src/data/programs.js (window.TL.PROGRAM) is the
  // "built-in" program. User-imported programs live in data.programs keyed by
  // generated id. Blocks reference a program via block.programRef.

  const BUILTIN_PROGRAM_ID = 'cut_v3';

  function builtinProgramObject() {
    return {
      id: BUILTIN_PROGRAM_ID,
      name: 'WAR MODE v4.1',
      description: 'Aggressive 6-day cut (08–26 Jul 2026). Friday rest, ≤60 min/session, ABS FIRST every session. Own 10–12 clean reps at RIR 1–2; failure only on the last isolation set.',
      builtin: true,
      days: window.TL.PROGRAM,
    };
  }

  function getProgramObjectById(data, programId) {
    if (!programId || programId === BUILTIN_PROGRAM_ID || programId === 'builtin' || programId === 'custom') {
      return builtinProgramObject();
    }
    const p = data?.programs?.[programId];
    return p || builtinProgramObject();
  }

  function getProgramDaysById(data, programId) {
    return getProgramObjectById(data, programId).days || window.TL.PROGRAM;
  }

  // A weekday the active plan doesn't define is a REST day for that plan.
  // Read program days through this helper — never fall back to the built-in
  // PROGRAM for a missing day, or another plan's workout (e.g. "Push B")
  // leaks into a 5-day plan's Train tabs.
  const REST_DAY_FALLBACK = Object.freeze({
    code: 'rest', label: 'REST', title: 'Rest day', isRest: true, exercises: Object.freeze([]),
  });

  function getProgramDay(days, dayKey) {
    return (days && days[dayKey]) || REST_DAY_FALLBACK;
  }

  function getActiveProgramDays(data) {
    const block = getActiveBlock(data);
    return getProgramDaysById(data, block?.programRef);
  }

  function listAllPrograms(data) {
    const customs = Object.values(data?.programs || {});
    return [builtinProgramObject(), ...customs];
  }

  // Count exercises across all (non-rest) days of a program.
  function programExerciseCount(program) {
    if (!program?.days) return 0;
    return Object.values(program.days).reduce((sum, d) => sum + ((d?.exercises || []).length), 0);
  }

  // Throws an Error with a human-readable message if the parsed JSON doesn't
  // look like a valid program. Returns true on success.
  function validateProgramJSON(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Must be a JSON object');
    }
    if (typeof parsed.name !== 'string' || !parsed.name.trim()) {
      throw new Error('`name` (string) is required');
    }
    if (!parsed.days || typeof parsed.days !== 'object' || Array.isArray(parsed.days)) {
      throw new Error('`days` (object) is required');
    }
    const validDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const dayKeys = Object.keys(parsed.days);
    if (dayKeys.length === 0) throw new Error('At least one day required in `days`');
    for (const dk of dayKeys) {
      if (!validDays.includes(dk)) throw new Error(`Day "${dk}" not a valid weekday`);
      const d = parsed.days[dk];
      if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error(`days.${dk}: must be an object`);
      if (!Array.isArray(d.exercises)) throw new Error(`days.${dk}.exercises must be an array`);
      if (!d.isRest && d.exercises.length === 0) {
        throw new Error(`days.${dk}: no exercises (set isRest:true if intentional)`);
      }
      const validLoads = ['stack', 'plate', 'dumbbell', 'bodyweight'];
      const validModes = ['linear', 'reps_first', 'hold', 'auto'];
      for (let j = 0; j < d.exercises.length; j++) {
        const ex = d.exercises[j];
        if (!ex || typeof ex !== 'object') throw new Error(`days.${dk}.exercises[${j}]: not an object`);
        for (const f of ['id', 'name', 'sets', 'repsMin', 'repsMax']) {
          if (ex[f] === undefined || ex[f] === null || ex[f] === '') {
            throw new Error(`days.${dk}.exercises[${j}].${f} is required`);
          }
        }
        if (typeof ex.id !== 'string') throw new Error(`days.${dk}.exercises[${j}].id must be a string`);
        if (typeof ex.name !== 'string') throw new Error(`days.${dk}.exercises[${j}].name must be a string`);
        if (ex.loadType && !validLoads.includes(ex.loadType)) {
          throw new Error(`days.${dk}.exercises[${j}].loadType "${ex.loadType}" invalid (use ${validLoads.join('/')})`);
        }
        if (ex.progressionMode && !validModes.includes(ex.progressionMode)) {
          throw new Error(`days.${dk}.exercises[${j}].progressionMode "${ex.progressionMode}" invalid (use ${validModes.join('/')})`);
        }
      }
    }
    return true;
  }

  window.TL.blocks = {
    BUILTIN_BLOCK_ID, BUILTIN_BLOCK,
    WAR_MODE_BLOCK_ID, WAR_MODE_BLOCK,
    BUILTIN_PROGRAM_ID,
    JUNK_BLOCK_IDS,
    listBlocks, getActiveBlock, ensureBlocksMigrated, cleanupJunkBlocks, cleanupUntitledBlocks, cleanupEmptySessions, summarizeBlock,
    restoreBlocksFromBackup,
    dayOfBlock, lengthOfBlock,
    REST_DAY_FALLBACK, getProgramDay,
    builtinProgramObject, getProgramObjectById, getProgramDaysById,
    getActiveProgramDays, listAllPrograms, programExerciseCount,
    validateProgramJSON,
  };
})();
