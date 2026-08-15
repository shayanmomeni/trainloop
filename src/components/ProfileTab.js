// Profile tab: identity, training blocks, daily check-in (Garmin wearable
// metrics), rest-days surface, history-cap warning, and data controls.
// All updates go through `onUpdate(updater)` from App.js.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect, useMemo, useRef } = React;
  const { Icon, NumberStepper, EditDeleteSheet, MeasurementsTab } = window.TL.components;
  const { PROGRAM } = window.TL;
  const { isoDate, titleCase } = window.TL.utils;
  const { HISTORY_CAP, HISTORY_WARN_AT, INITIAL_DATA } = window.TL.storage;
  const {
    listBlocks, getActiveBlock, summarizeBlock, dayOfBlock, lengthOfBlock,
    BUILTIN_PROGRAM_ID,
    listAllPrograms, getProgramObjectById, programExerciseCount, validateProgramJSON,
    restoreBlocksFromBackup,
  } = window.TL.blocks;

  // -- helpers ----------------------------------------------------------------

  // Look up an exercise by id across all programs (built-in + imported).
  function exerciseByIdFor(data, id) {
    for (const p of listAllPrograms(data)) {
      for (const day of Object.values(p.days || {})) {
        const ex = (day.exercises || []).find(e => e.id === id);
        if (ex) return ex;
      }
    }
    return null;
  }

  function latestMeasurement(data) {
    const entries = Object.values(data.measurements || {});
    if (!entries.length) return null;
    return entries.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  }

  function downloadJSON(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function removeSessionFromData(data, sessionKey) {
    const sessions = { ...data.sessions };
    const sess = sessions[sessionKey];
    if (!sess) return data;
    delete sessions[sessionKey];
    // Only trim history buckets this session actually wrote to (its exercise
    // ids / replacement slugs). Trimming every key by date would also wipe
    // snapshots from a different same-date session (sessions are keyed
    // date:day, so two day-templates can share a date).
    const sessionKeys = new Set(
      (sess.exercises || [])
        .map(ex => ex?.replacement?.slug ? `replacement:${ex.replacement.slug}` : ex?.id)
        .filter(Boolean)
    );
    const history = { ...data.history };
    for (const exId of sessionKeys) {
      if (!history[exId]) continue;
      const trimmed = history[exId].filter(h => h.date !== sess.date);
      if (trimmed.length === 0) delete history[exId];
      else history[exId] = trimmed;
    }
    return { ...data, sessions, history };
  }

  function findOverCapExercise(data) {
    const dismissed = new Set((data.bannerState?.historyCap?.dismissedExerciseIds) || []);
    for (const [exId, entries] of Object.entries(data.history || {})) {
      if (entries.length >= HISTORY_WARN_AT && !dismissed.has(exId)) {
        return { exId, count: entries.length, exercise: exerciseByIdFor(data, exId) };
      }
    }
    return null;
  }

  // -- identity card ----------------------------------------------------------

  function IdentityCard({ profile, activeBlock, latest, onEditProfile }) {
    const profileBits = [
      profile.age && `${profile.age} y`,
      profile.heightCm && `${profile.heightCm}cm`,
      latest?.weightKg && `${latest.weightKg}kg`,
    ].filter(Boolean).join(' · ');
    return (
      <div className="card card-pad">
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="flex-1">
            <div className="hdr-eyebrow">Profile</div>
            <div style={{ fontSize: 22, fontWeight: 900, marginTop: 4, color: 'var(--text)' }}>{profile.name || 'You'}</div>
            <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4 }}>{profileBits || 'Add age and height →'}</div>
          </div>
          <button onClick={onEditProfile} className="btn btn-dark row gap-1"
            style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800, alignItems: 'center' }}>
            <Icon name="edit" size={12} />
            EDIT
          </button>
        </div>
        {activeBlock && (() => {
          const dayN = dayOfBlock(activeBlock);
          const goalType = activeBlock.phase || 'cut';
          const goalTypeCapped = goalType.charAt(0).toUpperCase() + goalType.slice(1);
          const parts = [activeBlock.name];
          if (dayN) parts.push(`day ${dayN}`);
          parts.push(goalTypeCapped);
          return (
            <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
              <div className="hdr-eyebrow">Current phase</div>
              <div style={{ fontSize: 13, marginTop: 4, color: 'var(--dim)' }}>
                <span style={{ color: 'var(--text)', fontWeight: 700 }}>{parts.join(' · ')}</span>
              </div>
              {activeBlock.goal && (
                <div style={{ fontSize: 13, color: 'var(--mute)', marginTop: 2 }}>{activeBlock.goal}</div>
              )}
            </div>
          );
        })()}
      </div>
    );
  }

  function ProfileEditModal({ open, onClose, profile, onSave }) {
    const [name, setName] = useState(profile.name || '');
    const [age, setAge] = useState(profile.age || 0);
    const [heightCm, setHeightCm] = useState(profile.heightCm || 0);
    useEffect(() => {
      if (open) { setName(profile.name || ''); setAge(profile.age || 0); setHeightCm(profile.heightCm || 0); }
    }, [open, profile]);
    if (!open) return null;
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 14 }}>
            <h2>Edit profile</h2>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>
          <div className="col gap-3">
            <div>
              <div className="label">Name</div>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="text-input" placeholder="Shayan" />
            </div>
            <div className="grid-2">
              <div>
                <div className="label">Age (years)</div>
                <NumberStepper value={age} onChange={setAge} step={1} min={0} decimals={0} editable />
              </div>
              <div>
                <div className="label">Height (cm)</div>
                <NumberStepper value={heightCm} onChange={setHeightCm} step={1} coarseStep={10} min={0} decimals={0} editable />
              </div>
            </div>
          </div>
          <button onClick={() => { onSave({ name: name.trim() || null, age: +age || null, heightCm: +heightCm || null }); onClose(); }}
            className="btn btn-primary" style={{ width: '100%', marginTop: 16, padding: '14px' }}>Save</button>
        </div>
      </div>
    );
  }

  // -- history-cap banner -----------------------------------------------------

  function HistoryCapBanner({ entry, onDismiss, onExport }) {
    if (!entry) return null;
    const name = entry.exercise?.name || entry.exId;
    return (
      <div className="card cap-banner">
        <div className="row gap-2" style={{ alignItems: 'flex-start' }}>
          <div style={{ color: 'var(--amber-text)', marginTop: 2 }}><Icon name="alertTriangle" size={18} /></div>
          <div className="flex-1">
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--amber-text)' }}>History approaching cap</div>
            <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4, lineHeight: 1.4 }}>
              <strong style={{ color: 'var(--text)' }}>{name}</strong> has {entry.count} sessions logged (cap is {HISTORY_CAP}). Export the full JSON before the oldest entries roll off.
            </div>
            <div className="row gap-2" style={{ marginTop: 10 }}>
              <button onClick={onExport} className="btn btn-primary" style={{ padding: '8px 14px', fontSize: 12 }}>Export now</button>
              <button onClick={onDismiss} className="btn btn-dark" style={{ padding: '8px 14px', fontSize: 12 }}>Dismiss</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -- collapsible section wrapper -------------------------------------------
  // Each Profile section sits inside one of these; the inner section components
  // return content only (no outer card), so this wrapper provides the unified
  // header + chevron + collapsed/expanded body.

  function CollapsibleSection({ title, summary, expanded, onToggle, children }) {
    return (
      <div className="card">
        <button
          onClick={onToggle}
          style={{ width: '100%', padding: '14px', background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--text)' }}
        >
          <div className="row between" style={{ alignItems: 'center' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{title}</div>
              {summary && <div className="truncate" style={{ fontSize: 13, color: 'var(--mute)', marginTop: 2 }}>{summary}</div>}
            </div>
            <Icon name={expanded ? 'chevronUp' : 'chevronDown'} size={16} />
          </div>
        </button>
        {expanded && (
          <div style={{ padding: '14px', borderTop: '1px solid var(--border-soft)' }}>
            {children}
          </div>
        )}
      </div>
    );
  }

  // -- daily check-in ---------------------------------------------------------

  function DailyCheckIn({ data, onUpdate }) {
    const today = isoDate();
    // formDate decouples WHICH DAY this form is editing from today. Default is
    // today; Import-from-Claude can switch it to whatever date the JSON carries.
    const [formDate, setFormDate] = useState(today);
    const existing = data.dailyMetrics?.[formDate] || null;
    const [activeKcal, setActiveKcal] = useState(0);
    const [totalKcal, setTotalKcal] = useState(0);
    const [steps, setSteps] = useState(0);
    const [restingHr, setRestingHr] = useState(0);
    const [hrvStatus, setHrvStatus] = useState('');
    const [bodyBattery, setBodyBattery] = useState(0);
    const [sleepHours, setSleepHours] = useState(0);
    const [caloriesEaten, setCaloriesEaten] = useState(0);
    const [notes, setNotes] = useState('');
    const [savedFlash, setSavedFlash] = useState(false);

    // Import-from-Claude state
    const [importOpen, setImportOpen] = useState(false);
    const [importText, setImportText] = useState('');
    const [importErr, setImportErr] = useState('');
    // After a successful parse, `imported` stays true until the user confirms
    // SAVE — that's the visual "review" cue (small chip near the date eyebrow).
    const [imported, setImported] = useState(false);
    // Skip the existing→form sync that runs after an import (otherwise the
    // entry already on file for that date would clobber the just-parsed values).
    const justImported = useRef(false);

    // Editing formDate manually (jumping to TODAY, picking another date later)
    // clears the imported flag — user is no longer reviewing the import.
    useEffect(() => {
      if (!justImported.current) setImported(false);
    }, [formDate]);

    useEffect(() => {
      if (justImported.current) {
        justImported.current = false;
        return;
      }
      if (existing) {
        setActiveKcal(existing.activeKcal || 0);
        setTotalKcal(existing.totalKcal || 0);
        setSteps(existing.steps || 0);
        setRestingHr(existing.restingHr || 0);
        setHrvStatus(existing.hrvStatus || '');
        setBodyBattery(existing.bodyBattery || 0);
        setSleepHours(existing.sleepHours || 0);
        setCaloriesEaten(existing.caloriesEaten || 0);
        setNotes(existing.notes || '');
      } else {
        setActiveKcal(0); setTotalKcal(0); setSteps(0);
        setRestingHr(0); setHrvStatus('');
        setBodyBattery(0); setSleepHours(0);
        setCaloriesEaten(0); setNotes('');
      }
    }, [existing, formDate]);

    const save = () => {
      const entry = { date: formDate, activeKcal, totalKcal, steps, restingHr, hrvStatus, bodyBattery, sleepHours, caloriesEaten, notes };
      onUpdate(prev => ({ ...prev, dailyMetrics: { ...prev.dailyMetrics, [formDate]: entry } }));
      setSavedFlash(true);
      setImported(false);                 // confirmation complete — drop the review chip
      setTimeout(() => setSavedFlash(false), 1500);
    };

    function toNum(v) {
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    }

    function parseAndFill() {
      setImportErr('');
      try {
        const parsed = JSON.parse(importText);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('JSON must be an object');
        }
        if (typeof parsed.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(parsed.date)) {
          throw new Error('`date` is required in YYYY-MM-DD format');
        }
        // Skip the existing→form sync for the next render, then push parsed values.
        justImported.current = true;
        setFormDate(parsed.date);
        setActiveKcal(toNum(parsed.activeKcal));
        setTotalKcal(toNum(parsed.totalKcal));
        setSteps(toNum(parsed.steps));
        setRestingHr(toNum(parsed.restingHr));
        setHrvStatus(parsed.hrvStatus == null ? '' : String(parsed.hrvStatus));
        setBodyBattery(toNum(parsed.bodyBattery));
        setSleepHours(toNum(parsed.sleepHours));
        setCaloriesEaten(toNum(parsed.caloriesEaten));
        setNotes(parsed.notes == null ? '' : String(parsed.notes));
        setImported(true);                 // raise the review chip until save
        setImportOpen(false);
        setImportText('');
      } catch (e) {
        setImportErr(e.message || 'Parse failed');
      }
    }

    const recent = useMemo(() => {
      return Object.values(data.dailyMetrics || {})
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 3);
    }, [data.dailyMetrics]);

    return (
      <div className="col gap-3">
        <div className="row between" style={{ alignItems: 'center' }}>
          <div className="hdr-eyebrow row gap-2" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{formDate}</span>
            {formDate !== today && (
              <button onClick={() => setFormDate(today)} className="small-link"
                style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-text)' }}>
                ← Today
              </button>
            )}
            {imported && (
              <span style={{ fontSize: 12, color: 'var(--accent-text)', fontWeight: 800, border: '1px solid var(--accent-border)', borderRadius: 6, padding: '2px 6px', background: 'rgba(14,117,105,0.07)' }}>
                ✓ Imported from Claude · review + save
              </span>
            )}
          </div>
          <button onClick={() => setImportOpen(v => !v)} className="btn btn-dark"
            style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800 }}>
            {importOpen ? 'Close' : '+ Import from Claude'}
          </button>
        </div>

        {importOpen && (
          <div className="col gap-2" style={{ background: 'rgba(14,117,105,0.06)', border: '1px solid var(--accent-border)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--dim)' }}>
              Paste JSON: <span className="mono">{'{"date":"2026-05-17","activeKcal":650,"totalKcal":2400,"steps":8200,"restingHr":58,"hrvStatus":"balanced","bodyBattery":72,"sleepHours":7.2,"caloriesEaten":1850,"notes":""}'}</span>
            </div>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="text-input"
              style={{ minHeight: 140, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }}
              placeholder='{"date":"YYYY-MM-DD", ...}'
            />
            {importErr && <div style={{ color: 'var(--red-text)', fontSize: 12 }}>✗ {importErr}</div>}
            <div className="row gap-2">
              <button onClick={parseAndFill} className="btn btn-primary flex-1" style={{ padding: '10px' }}>
                PARSE + FILL FORM
              </button>
              <button onClick={() => { setImportOpen(false); setImportText(''); setImportErr(''); }}
                className="btn btn-dark" style={{ padding: '10px 14px' }}>Cancel</button>
            </div>
          </div>
        )}

        <div className="grid-2">
          <div>
            <div className="label">Active kcal</div>
            <NumberStepper value={activeKcal} onChange={setActiveKcal} step={10} coarseStep={100} min={0} decimals={0} editable />
          </div>
          <div>
            <div className="label">Total kcal</div>
            <NumberStepper value={totalKcal} onChange={setTotalKcal} step={10} coarseStep={100} min={0} decimals={0} editable />
          </div>
        </div>
        <div className="grid-2">
          <div>
            <div className="label">Calories eaten</div>
            <NumberStepper value={caloriesEaten} onChange={setCaloriesEaten} step={50} coarseStep={250} min={0} decimals={0} editable />
          </div>
          <div>
            <div className="label">Steps</div>
            <NumberStepper value={steps} onChange={setSteps} step={500} coarseStep={1000} min={0} decimals={0} editable />
          </div>
        </div>
        <div className="grid-2">
          <div>
            <div className="label">Resting HR</div>
            <NumberStepper value={restingHr} onChange={setRestingHr} step={1} coarseStep={5} min={0} decimals={0} editable />
          </div>
          <div>
            <div className="label">Body battery</div>
            <NumberStepper value={bodyBattery} onChange={setBodyBattery} step={1} coarseStep={10} min={0} decimals={0} editable />
          </div>
        </div>
        <div className="grid-2">
          <div>
            <div className="label">Sleep (hr)</div>
            <NumberStepper value={sleepHours} onChange={setSleepHours} step={0.25} coarseStep={1} min={0} decimals={2} editable />
          </div>
          <div>
            <div className="label">HRV status</div>
            <input type="text" value={hrvStatus} onChange={(e) => setHrvStatus(e.target.value)} className="text-input" placeholder="balanced / low / high" />
          </div>
        </div>
        <div>
          <div className="label">Notes</div>
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-input" placeholder="how do you feel?" />
        </div>
        <button onClick={save} className="btn btn-primary" style={{ width: '100%', padding: '14px' }}>
          {savedFlash ? '✓ SAVED' : (imported
            ? (formDate === today ? 'Confirm & save today' : `Confirm & save ${formDate}`)
            : (existing
                ? (formDate === today ? 'Update today' : `Update ${formDate}`)
                : (formDate === today ? 'Save today' : `Save ${formDate}`)))}
        </button>

        {recent.length > 0 && (
          <div style={{ paddingTop: 8, borderTop: '1px solid var(--border-soft)' }}>
            <div className="hdr-eyebrow" style={{ marginBottom: 8 }}>Recent</div>
            <div className="col gap-2">
              {recent.map(r => {
                const balance = (r.caloriesEaten || 0) - (r.totalKcal || 0);
                const balanceClr = balance < 0 ? 'var(--accent-text)' : balance > 0 ? 'var(--amber-text)' : 'var(--dim)';
                return (
                  <div key={r.date} className="row between mono" style={{ fontSize: 11 }}>
                    <span style={{ color: 'var(--mute)' }}>{r.date}</span>
                    <span style={{ color: 'var(--dim)' }}>{r.steps || 0} steps · {r.sleepHours || 0}hr · RHR {r.restingHr || 0}</span>
                    {balance !== 0 && <span style={{ color: balanceClr }}>{balance > 0 ? '+' : ''}{balance} kcal</span>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // -- blocks -----------------------------------------------------------------

  function BlockCard({ block, summary, isActive, onTap }) {
    const goalType = titleCase(block.phase || 'cut');
    return (
      <button onClick={() => onTap(block)} className="card card-pad block-card" style={{ textAlign: 'left', width: '100%', border: isActive ? '1px solid var(--accent-border)' : undefined }}>
        <div className="row between">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row gap-2" style={{ marginBottom: 4, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, color: 'var(--text)', fontSize: 14 }}>{block.name}</span>
              <span className="code-tag" style={{ color: 'var(--accent-text)', borderColor: 'var(--accent-border)' }}>{goalType}</span>
              {isActive && <span className="code-tag" style={{ color: 'var(--amber-text)', borderColor: 'var(--amber-border)' }}>Active</span>}
            </div>
            <div style={{ fontSize: 13, color: 'var(--mute)' }}>
              {block.startDate || '—'} → {block.endDate || 'ongoing'}
              {block.goal && ` · ${block.goal}`}
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 13, color: 'var(--dim)' }}>
            <div>{summary.sessions} sessions</div>
            <div>{summary.totalSets} sets</div>
          </div>
        </div>
      </button>
    );
  }

  function BlockEditModal({ open, onClose, initial, onSave, onEnd, onDelete, data, onUpdate }) {
    const [name, setName] = useState('');
    const [phase, setPhase] = useState('cut');
    const [startDate, setStartDate] = useState(isoDate());
    const [endDate, setEndDate] = useState('');
    const [goal, setGoal] = useState('');
    const [notes, setNotes] = useState('');
    const [programRef, setProgramRef] = useState(BUILTIN_PROGRAM_ID);
    const [deleteStep, setDeleteStep] = useState(0);
    // Progressive disclosure for the workout-plan picker — most users keep
    // the built-in. The dropdown + JSON-import path are hidden until asked for.
    const [planExpanded, setPlanExpanded] = useState(false);
    const [importingPlan, setImportingPlan] = useState(false);
    const [importText, setImportText] = useState('');
    const [importErr, setImportErr] = useState('');
    useEffect(() => {
      if (!open) return;
      const b = initial || {};
      setName(b.name || '');
      setPhase(b.phase || 'cut');
      setStartDate(b.startDate || isoDate());
      setEndDate(b.endDate || '');
      setGoal(b.goal || '');
      setNotes(b.notes || '');
      setProgramRef(b.programRef || BUILTIN_PROGRAM_ID);
      setDeleteStep(0);
      setPlanExpanded(false);
      setImportingPlan(false);
      setImportText('');
      setImportErr('');
    }, [open, initial]);
    if (!open) return null;
    const isEdit = !!initial;
    const availablePrograms = listAllPrograms(data || {});
    const currentPlan = availablePrograms.find(p => p.id === programRef) || availablePrograms[0];
    const trimmedName = name.trim();
    const canSave = trimmedName.length > 0;
    const save = () => {
      if (!canSave) return;
      const next = {
        ...(initial || {}),
        id: initial?.id || `block_${startDate.replace(/-/g, '_')}_${Math.floor(Math.random() * 1000)}`,
        name: trimmedName,
        phase, startDate, endDate: endDate || null, goal, notes,
        programRef: programRef || BUILTIN_PROGRAM_ID,
      };
      onSave(next);
      onClose();
    };
    const doImportPlan = () => {
      setImportErr('');
      try {
        const parsed = JSON.parse(importText);
        validateProgramJSON(parsed);
        const id = `prog_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const nextPlan = {
          id, name: parsed.name, description: parsed.description || '', days: parsed.days,
        };
        onUpdate?.(prev => ({ ...prev, programs: { ...(prev.programs || {}), [id]: nextPlan } }));
        setProgramRef(id);                    // auto-select the just-imported plan
        setImportingPlan(false);
        setImportText('');
      } catch (e) {
        setImportErr(e.message || 'Parse failed');
      }
    };
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 16 }}>
            <h2>{isEdit ? 'Edit phase' : 'New phase'}</h2>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>

          {/* Single-screen form, top to bottom. Whitespace separates groups. */}
          <div className="col gap-4">

            {/* 1. Name — required, autofocus */}
            <div>
              <div className="label">Name</div>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus className="text-input" placeholder="e.g. Beach Body Cut v3" style={{ minHeight: 44 }} />
              {!canSave && <div style={{ fontSize: 13, color: 'var(--mute)', marginTop: 4 }}>Required — pick a name that describes this block.</div>}
            </div>

            {/* 2. Goal type — chip row, default Cut */}
            <div>
              <div className="label">Goal type</div>
              <div className="grid-3" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {['cut', 'maintenance', 'bulk', 'recomp', 'strength', 'hypertrophy'].map(p => (
                  <button key={p} onClick={() => setPhase(p)} className={phase === p ? 'activity-btn active' : 'activity-btn'} style={{ minHeight: 44 }}>{titleCase(p)}</button>
                ))}
              </div>
            </div>

            {/* 3. Workout plan — default shows current pick; expand link reveals
                 dropdown + JSON import. Progressive disclosure. */}
            <div>
              <div className="label">Workout plan</div>
              {!planExpanded ? (
                <div className="col gap-2">
                  <div style={{ padding: '12px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 14 }}>
                    <div style={{ fontWeight: 700 }}>{currentPlan?.name}{currentPlan?.builtin ? ' (built-in)' : ''}</div>
                    {currentPlan?.description && (
                      <div style={{ fontSize: 13, color: 'var(--mute)', marginTop: 2 }}>{currentPlan.description}</div>
                    )}
                  </div>
                  <button onClick={() => setPlanExpanded(true)} className="small-link" style={{ alignSelf: 'flex-start', fontSize: 12 }}>
                    Use a different plan →
                  </button>
                </div>
              ) : (
                <div className="col gap-2">
                  <select value={programRef} onChange={(e) => setProgramRef(e.target.value)} className="select-input" style={{ minHeight: 44 }}>
                    {availablePrograms.map(p => (
                      <option key={p.id} value={p.id}>{p.name}{p.builtin ? ' (built-in)' : ''}</option>
                    ))}
                  </select>
                  {!importingPlan ? (
                    <button onClick={() => setImportingPlan(true)} className="small-link" style={{ alignSelf: 'flex-start', fontSize: 12 }}>
                      Import new plan (JSON) →
                    </button>
                  ) : (
                    <div className="col gap-2" style={{ background: 'rgba(14,117,105,0.06)', border: '1px solid var(--accent-border)', borderRadius: 10, padding: 12 }}>
                      <div style={{ fontSize: 13, color: 'var(--dim)' }}>
                        Paste plan JSON: <span className="mono">{'{"name":"...","days":{...}}'}</span>
                      </div>
                      <textarea
                        value={importText}
                        onChange={(e) => setImportText(e.target.value)}
                        className="text-input"
                        style={{ minHeight: 140, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }}
                        placeholder='{"name":"My Plan","days":{"saturday":{"exercises":[...]}}}'
                      />
                      {importErr && <div style={{ color: 'var(--red-text)', fontSize: 12 }}>✗ {importErr}</div>}
                      <div className="row gap-2">
                        <button onClick={doImportPlan} className="btn btn-primary flex-1" style={{ padding: '10px', minHeight: 44 }}>Validate + save</button>
                        <button onClick={() => { setImportingPlan(false); setImportText(''); setImportErr(''); }} className="btn btn-dark" style={{ padding: '10px 14px', minHeight: 44 }}>Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 4. Dates */}
            <div className="grid-2">
              <div>
                <div className="label">Start date</div>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="text-input" style={{ minHeight: 44 }} />
              </div>
              <div>
                <div className="label">End date</div>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="text-input" placeholder="ongoing" style={{ minHeight: 44 }} />
                {!endDate && <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 2 }}>Leave blank for ongoing</div>}
              </div>
            </div>

            {/* 5. Goal — text, with helper hint below */}
            <div>
              <div className="label">Goal</div>
              <input type="text" value={goal} onChange={(e) => setGoal(e.target.value)} className="text-input" placeholder="e.g., 75kg @ 12% BF" style={{ minHeight: 44 }} />
            </div>

            {/* 6. Notes */}
            <div>
              <div className="label">Notes <span style={{ color: 'var(--mute)', textTransform: 'none', letterSpacing: 0 }}>· optional</span></div>
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-input" style={{ minHeight: 44 }} />
            </div>
          </div>

          {/* 7. Save — disabled until name. Single primary on the screen. */}
          <button onClick={save} disabled={!canSave} className="btn btn-primary" style={{ width: '100%', marginTop: 18, padding: '14px', minHeight: 48 }}>
            {isEdit ? 'Save changes' : 'Save phase'}
          </button>
          {isEdit && !initial.endDate && (
            <button onClick={() => { onEnd(initial); onClose(); }} className="small-link" style={{ width: '100%', textAlign: 'center', marginTop: 6 }}>End this phase now</button>
          )}

          {isEdit && (
            deleteStep === 0 ? (
              <button onClick={() => setDeleteStep(1)} className="btn btn-dark"
                style={{ width: '100%', marginTop: 8, padding: '10px', color: 'var(--red-text)', borderColor: 'var(--red-border)', fontSize: 12 }}>
                Delete phase
              </button>
            ) : (
              <div className="col gap-2" style={{ background: 'rgba(217,52,43,0.07)', border: '1px solid var(--red-border)', borderRadius: 10, padding: 12, marginTop: 8 }}>
                <div style={{ fontSize: 12, color: 'var(--text)' }}>
                  Delete <strong>{initial.name}</strong>? Sessions/rest-days stay in your data but become Unassigned (you can reassign them below).
                </div>
                <div className="row gap-2">
                  <button onClick={() => setDeleteStep(0)} className="btn btn-dark flex-1" style={{ padding: '10px' }}>Cancel</button>
                  <button onClick={() => { onDelete?.(initial.id); onClose(); }} className="btn flex-1" style={{ padding: '10px', background: 'var(--red)', color: '#fff', fontWeight: 800 }}>Confirm delete</button>
                </div>
              </div>
            )
          )}
        </div>
      </div>
    );
  }

  function BlockDrillModal({ open, onClose, block: blockProp, data, onUpdate, onSessionDelete, onEditBlock }) {
    const [pickingPlan, setPickingPlan] = useState(false);
    const [pickedPlan, setPickedPlan] = useState(BUILTIN_PROGRAM_ID);
    useEffect(() => {
      if (!open || !blockProp) return;
      setPickingPlan(false);
      const live = data?.blocks?.[blockProp.id] || blockProp;
      setPickedPlan(live.programRef || BUILTIN_PROGRAM_ID);
    }, [open, blockProp?.id]);
    if (!open || !blockProp) return null;
    // blockProp is the snapshot captured when the user drilled in; always
    // render the LIVE block so edits (dates, plan, name) show immediately.
    const block = data?.blocks?.[blockProp.id] || blockProp;
    const goalType = titleCase(block.phase || 'cut');
    const currentPlan = getProgramObjectById(data, block.programRef);
    const availablePlans = listAllPrograms(data);
    const applyPlanChange = () => {
      if (pickedPlan && pickedPlan !== block.programRef) {
        onUpdate?.(prev => ({
          ...prev,
          blocks: { ...prev.blocks, [block.id]: { ...(prev.blocks?.[block.id] || block), programRef: pickedPlan } },
        }));
      }
      setPickingPlan(false);
    };
    // Only training sessions with actual content count for the list — defense
    // against any future phantoms. Rest-day records always have content
    // (the form requires at least an activity to save).
    const hasContent = (s) => {
      if ((s.exercises || []).some(ex => (ex.sets || []).some(set => set))) return true;
      if ((s.exercises || []).some(ex => (ex.warmups || []).some(w => w))) return true;
      if (s.garmin && (s.garmin.avgHr || s.garmin.duration || s.garmin.calories || s.garmin.notes)) return true;
      if (s.completed) return true;
      return false;
    };
    const trainingRows = Object.entries(data.sessions || {})
      .map(([k, v]) => ({ key: k, kind: 'training', ...v }))
      .filter(s => s.blockId === block.id && hasContent(s));
    const restRows = Object.entries(data.restDays || {})
      .map(([k, v]) => ({ key: k, kind: 'rest', ...v }))
      .filter(r => r.blockId === block.id);
    const entries = [...trainingRows, ...restRows].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const summary = summarizeBlock(data, block.id);
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 6 }}>
            <div className="row gap-2" style={{ alignItems: 'baseline', flexWrap: 'wrap', minWidth: 0, flex: 1 }}>
              <h2 style={{ fontSize: 16 }}>{block.name}</h2>
              <span className="code-tag" style={{ color: 'var(--accent-text)', borderColor: 'var(--accent-border)' }}>{goalType}</span>
            </div>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>
          <div style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 12 }}>
            {block.startDate || '—'} → {block.endDate || 'ongoing'}
            {block.goal && ` · ${block.goal}`}
          </div>

          {/* Workout plan, inline-editable. Shows up front so the user
              doesn't have to hunt the Edit-phase modal to see or change it. */}
          <div style={{ padding: '10px 12px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, marginBottom: 12 }}>
            {!pickingPlan ? (
              <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 12, color: 'var(--mute)', fontWeight: 700 }}>Workout plan</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginTop: 2 }} className="truncate">
                    {currentPlan?.name || 'built-in'}{currentPlan?.builtin ? ' (built-in)' : ''}
                  </div>
                </div>
                <button onClick={() => setPickingPlan(true)} className="small-link" style={{ fontSize: 12, color: 'var(--accent-text)', whiteSpace: 'nowrap' }}>
                  change →
                </button>
              </div>
            ) : (
              <div className="col gap-2">
                <div style={{ fontSize: 12, color: 'var(--mute)', fontWeight: 700 }}>Workout plan</div>
                <select value={pickedPlan} onChange={(e) => setPickedPlan(e.target.value)} className="select-input" style={{ minHeight: 44 }}>
                  {availablePlans.map(p => (
                    <option key={p.id} value={p.id}>{p.name}{p.builtin ? ' (built-in)' : ''}</option>
                  ))}
                </select>
                <div className="row gap-2">
                  <button
                    onClick={applyPlanChange}
                    disabled={!pickedPlan || pickedPlan === block.programRef}
                    className="btn btn-primary flex-1"
                    style={{ padding: '10px', fontSize: 12, fontWeight: 800, minHeight: 40 }}
                  >
                    Apply
                  </button>
                  <button
                    onClick={() => { setPickingPlan(false); setPickedPlan(block.programRef || BUILTIN_PROGRAM_ID); }}
                    className="btn btn-dark"
                    style={{ padding: '10px 14px', fontSize: 12, minHeight: 40 }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div className="stat-card"><div className="stat-eyebrow">Sessions</div><div className="stat-val" style={{ fontSize: 22 }}>{summary.sessions}</div></div>
            <div className="stat-card"><div className="stat-eyebrow">Rest days</div><div className="stat-val" style={{ fontSize: 22 }}>{summary.restDays}</div></div>
            <div className="stat-card"><div className="stat-eyebrow">Total sets</div><div className="stat-val" style={{ fontSize: 22 }}>{summary.totalSets}</div></div>
          </div>
          <button onClick={() => onEditBlock(block)} className="btn btn-dark" style={{ width: '100%', padding: '10px', fontSize: 12, marginBottom: 12 }}>Edit phase</button>
          <div className="hdr-eyebrow" style={{ marginBottom: 8 }}>Logged days</div>
          {entries.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--mute)', padding: 8 }}>No sessions logged in this phase yet.</div>
          ) : (
            <div className="col gap-2">
              {entries.map(e => e.kind === 'rest'
                ? <RestRow key={e.key} entry={e} />
                : <SessionRow key={e.key} session={e} onDelete={() => onSessionDelete(e.key)} />
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  function RestRow({ entry }) {
    return (
      <div className="card card-pad" style={{ padding: 12, opacity: 0.8 }}>
        <div className="row between">
          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>{entry.date}</div>
            <div style={{ fontSize: 13, color: 'var(--mute)' }}>
              {titleCase(entry.day || '')} · rest{entry.activity ? ` · ${entry.activity}` : ''}{entry.duration ? ` · ${entry.duration}min` : ''}
              {entry.homeRoutine ? ' · ✓home' : ''}
            </div>
          </div>
          <Icon name="coffee" size={16} color="var(--mute)" />
        </div>
      </div>
    );
  }

  function SessionRow({ session, onDelete }) {
    const [sheetOpen, setSheetOpen] = useState(false);
    const totalSets = (session.exercises || []).reduce((sum, ex) => sum + (ex.sets || []).filter(Boolean).length, 0);
    return (
      <>
        <button onClick={() => setSheetOpen(true)} className="card card-pad" style={{ textAlign: 'left', cursor: 'pointer', padding: 12 }}>
          <div className="row between">
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>{session.date}</div>
              <div style={{ fontSize: 13, color: 'var(--mute)' }}>{titleCase(session.day || '')} · {totalSets} sets{session.garmin?.duration ? ` · ${session.garmin.duration}min` : ''}</div>
            </div>
            <Icon name="chevronDown" size={16} />
          </div>
        </button>
        <EditDeleteSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          label={`${session.date} (${titleCase(session.day || '')})`}
          onDelete={onDelete}
        />
      </>
    );
  }

  function slugifySimple(s) {
    return String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'program';
  }

  function ProgramsSection({ data, onUpdate }) {
    const [importOpen, setImportOpen] = useState(false);
    const [importText, setImportText] = useState('');
    const [importErr, setImportErr] = useState('');
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);

    const programs = useMemo(() => listAllPrograms(data), [data?.programs]);

    const doImport = () => {
      setImportErr('');
      try {
        const parsed = JSON.parse(importText);
        validateProgramJSON(parsed);
        const id = `prog_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const next = {
          id,
          name: parsed.name,
          description: parsed.description || '',
          days: parsed.days,
        };
        onUpdate(prev => ({
          ...prev,
          programs: { ...(prev.programs || {}), [id]: next },
        }));
        setImportOpen(false);
        setImportText('');
      } catch (e) {
        setImportErr(e.message || 'Parse failed');
      }
    };

    const doExport = (program) => {
      const payload = {
        name: program.name,
        description: program.description || '',
        days: program.days,
      };
      downloadJSON(payload, `program-${slugifySimple(program.name)}.json`);
    };

    const saveEdited = (updated) => {
      onUpdate(prev => ({
        ...prev,
        programs: { ...(prev.programs || {}), [updated.id]: updated },
      }));
    };

    const doDelete = (id) => {
      onUpdate(prev => {
        const { [id]: _gone, ...rest } = (prev.programs || {});
        return { ...prev, programs: rest };
      });
      setDeleting(null);
    };

    return (
      <div className="col gap-2">
        <div className="row between">
          <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>Workout plans</span>
          <button onClick={() => setImportOpen(v => !v)} className="btn btn-dark"
            style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800 }}>
            {importOpen ? 'Close' : '+ Import plan (JSON)'}
          </button>
        </div>

        {importOpen && (
          <div className="col gap-2" style={{ background: 'rgba(14,117,105,0.06)', border: '1px solid var(--accent-border)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--dim)' }}>
              Paste a workout plan JSON. Required shape:
              <span className="mono"> {'{"name":"...","description":"...","days":{"saturday":{"code":"...","label":"...","title":"...","exercises":[{"id":"...","code":"...","name":"...","sets":4,"repsMin":6,"repsMax":10,"rest":"...","loadType":"stack|plate|dumbbell|bodyweight","bodyPart":"chest","progressionMode":"reps_first","warmup":true,"note":""}]}}}'}</span>
            </div>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="text-input"
              style={{ minHeight: 180, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }}
              placeholder='{"name":"My Plan", "days":{...}}'
            />
            {importErr && <div style={{ color: 'var(--red-text)', fontSize: 12 }}>✗ {importErr}</div>}
            <div className="row gap-2">
              <button onClick={doImport} className="btn btn-primary flex-1" style={{ padding: '10px' }}>Validate + save</button>
              <button onClick={() => { setImportOpen(false); setImportText(''); setImportErr(''); }} className="btn btn-dark" style={{ padding: '10px 14px' }}>Cancel</button>
            </div>
          </div>
        )}

        <div className="col gap-2">
          {programs.map(p => {
            const count = programExerciseCount(p);
            return (
              <div key={p.id} className="card card-pad" style={{ padding: 12 }}>
                <div className="row gap-2" style={{ marginBottom: 4, alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>{p.name}</span>
                  {p.builtin && <span className="code-tag" style={{ color: 'var(--accent-text)', borderColor: 'var(--accent-border)' }}>Built-in</span>}
                </div>
                <div style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 8 }}>
                  {count} exercise{count === 1 ? '' : 's'}{p.description ? ` · ${p.description}` : ''}
                </div>
                <div className="row gap-2">
                  {!p.builtin && (
                    <button onClick={() => setEditing(p)} className="btn btn-dark" style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800 }}>Edit</button>
                  )}
                  <button onClick={() => doExport(p)} className="btn btn-dark" style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800 }}>Export JSON</button>
                  {!p.builtin && (
                    <button onClick={() => setDeleting(p)} className="btn btn-dark"
                      style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800, color: 'var(--red-text)', borderColor: 'var(--red-border)' }}>Delete</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <ProgramEditModal open={!!editing} initial={editing} onClose={() => setEditing(null)} onSave={saveEdited} />
        <ProgramDeleteConfirm program={deleting} data={data} onUpdate={onUpdate} onCancel={() => setDeleting(null)} onConfirm={() => doDelete(deleting.id)} />
      </div>
    );
  }

  function ProgramEditModal({ open, initial, onClose, onSave }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    useEffect(() => {
      if (!open) return;
      setName(initial?.name || '');
      setDescription(initial?.description || '');
    }, [open, initial]);
    if (!open || !initial) return null;
    const save = () => {
      const trimmed = name.trim();
      if (!trimmed) return;
      onSave({ ...initial, name: trimmed, description });
      onClose();
    };
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 14 }}>
            <h2>Edit plan</h2>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>
          <div style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 12 }}>
            Re-import as new JSON to change the day/exercise schema.
          </div>
          <div className="col gap-3">
            <div>
              <div className="label">Name</div>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="text-input" />
            </div>
            <div>
              <div className="label">Description</div>
              <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="text-input" placeholder="optional" />
            </div>
          </div>
          <button onClick={save} disabled={!name.trim()} className="btn btn-primary" style={{ width: '100%', marginTop: 16, padding: '14px' }}>Save</button>
        </div>
      </div>
    );
  }

  function ProgramDeleteConfirm({ program, data, onUpdate, onCancel, onConfirm }) {
    const usedBy = useMemo(() => {
      if (!program) return [];
      return Object.values(data?.blocks || {}).filter(b => b.programRef === program.id);
    }, [data?.blocks, program?.id]);

    const availablePlans = useMemo(() => {
      if (!program) return [];
      return listAllPrograms(data).filter(p => p.id !== program.id);
    }, [data, program?.id]);

    const [reassignTo, setReassignTo] = useState('');
    useEffect(() => {
      if (program) setReassignTo(availablePlans[0]?.id || BUILTIN_PROGRAM_ID);
    }, [program?.id, availablePlans]);

    if (!program) return null;

    const doConfirm = () => {
      if (usedBy.length > 0 && reassignTo) {
        // Reassign phases first, in the same update so the delete that
        // follows doesn't observe orphaned blocks.
        onUpdate?.(prev => {
          const newBlocks = { ...(prev.blocks || {}) };
          for (const b of usedBy) {
            newBlocks[b.id] = { ...newBlocks[b.id], programRef: reassignTo };
          }
          return { ...prev, blocks: newBlocks };
        });
      }
      onConfirm();
    };

    return (
      <div className="modal-backdrop" onClick={onCancel}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <h2>Delete plan?</h2>
            <button onClick={onCancel} className="close"><Icon name="x" size={18} /></button>
          </div>
          <div style={{ fontSize: 13, color: 'var(--dim)', marginBottom: 12 }}>
            <strong style={{ color: 'var(--text)' }}>{program.name}</strong> will be removed. Existing sessions stamped with this plan stay readable; they're already self-contained.
          </div>

          {usedBy.length > 0 && (
            <div style={{ background: 'rgba(185,110,0,0.07)', border: '1px solid var(--amber-border)', borderRadius: 10, padding: 12, marginBottom: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--amber-text)', fontWeight: 800, marginBottom: 6 }}>
                ⚠ {usedBy.length} phase{usedBy.length === 1 ? '' : 's'} use{usedBy.length === 1 ? 's' : ''} this plan
              </div>
              <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.5, marginBottom: 10 }}>
                Pick a plan to reassign {usedBy.length === 1 ? 'it' : 'them'} to before deleting. The reassignment happens in the same step.
              </div>
              <ul style={{ margin: '0 0 10px 18px', padding: 0, fontSize: 12, color: 'var(--text)' }}>
                {usedBy.map(b => <li key={b.id}>{b.name}</li>)}
              </ul>
              <div className="label">Reassign to</div>
              <select value={reassignTo} onChange={(e) => setReassignTo(e.target.value)} className="select-input" style={{ minHeight: 44 }}>
                {availablePlans.map(p => (
                  <option key={p.id} value={p.id}>{p.name}{p.builtin ? ' (built-in)' : ''}</option>
                ))}
              </select>
            </div>
          )}

          <div className="row gap-2">
            <button onClick={onCancel} className="btn btn-dark flex-1" style={{ padding: '12px', minHeight: 44 }}>Cancel</button>
            <button onClick={doConfirm} className="btn flex-1" style={{ padding: '12px', background: 'var(--red)', color: '#fff', fontWeight: 800, minHeight: 44 }}>
              {usedBy.length > 0 ? 'Reassign + delete' : 'Delete plan'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  function UnassignedSessionRow({ session, blocks, onReassign, onDelete }) {
    const [picking, setPicking] = useState(false);
    const [pickedId, setPickedId] = useState(blocks[0]?.id || '');
    const totalSets = (session.exercises || []).reduce((sum, ex) => sum + (ex.sets || []).filter(Boolean).length, 0);
    return (
      <div className="card card-pad" style={{ padding: 12, borderColor: 'var(--amber-border)' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{session.date}</div>
        <div style={{ fontSize: 13, color: 'var(--mute)', marginTop: 2 }}>
          {titleCase(session.day || '')} · {totalSets} sets · was in <span className="mono" style={{ color: 'var(--dim)' }}>{session.blockId}</span>
        </div>
        <div className="row gap-2" style={{ marginTop: 8 }}>
          {!picking ? (
            <>
              <button onClick={() => setPicking(true)} disabled={blocks.length === 0}
                className="btn btn-dark" style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800 }}>
                Reassign
              </button>
              <button onClick={onDelete}
                className="btn btn-dark"
                style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800, color: 'var(--red-text)', borderColor: 'var(--red-border)' }}>
                Delete session
              </button>
            </>
          ) : (
            <>
              <select value={pickedId} onChange={(e) => setPickedId(e.target.value)} className="select-input" style={{ flex: 1 }}>
                {blocks.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <button onClick={() => { if (pickedId) { onReassign(pickedId); setPicking(false); } }}
                className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12, fontWeight: 800 }}>
                MOVE
              </button>
              <button onClick={() => setPicking(false)} className="btn btn-dark" style={{ padding: '6px 10px', fontSize: 10 }}>×</button>
            </>
          )}
        </div>
      </div>
    );
  }

  // "Reassign all from backup": recreate the deleted blocks that unassigned
  // sessions still reference, from a full-export backup's `blocks` object.
  // Sessions keep their original blockId, so once the block exists again they
  // relink automatically — no per-session picking. Accepts a backup via file
  // picker or pasted JSON.
  // `result`/`onResult` live in the parent: a fully successful restore empties
  // the unassigned list, and if the result state lived here the section (and
  // this confirmation) would unmount with it.
  function BackupRestorePanel({ data, onUpdate, result, onResult }) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const [err, setErr] = useState('');
    const fileRef = useRef(null);
    const setResult = onResult;

    const runRestore = (jsonText) => {
      setErr('');
      setResult(null);
      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        setErr('Invalid JSON — paste a full Trainloop export');
        return;
      }
      try {
        // Summarize against the current props for display; the state update
        // recomputes against `prev` so a concurrent change can't be clobbered.
        const summary = restoreBlocksFromBackup(data, parsed);
        onUpdate(prev => restoreBlocksFromBackup(prev, parsed).data);
        setResult(summary);
        setText('');
        if (summary.restoredIds.length > 0) {
          window.TL.toast?.(`Restored ${summary.restoredIds.length} block${summary.restoredIds.length === 1 ? '' : 's'} · relinked ${summary.relinkedSessions} session${summary.relinkedSessions === 1 ? '' : 's'}`);
        }
      } catch (e) {
        setErr(e.message || 'Restore failed');
      }
    };

    const onPickFile = (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => runRestore(String(reader.result || ''));
      reader.onerror = () => setErr('Could not read that file');
      reader.readAsText(f);
    };

    return (
      <div className="col gap-2">
        <button onClick={() => { setOpen(v => !v); setErr(''); setResult(null); }} className="btn btn-primary"
          style={{ padding: '10px 14px', fontSize: 12, fontWeight: 800, alignSelf: 'flex-start' }}>
          {open ? 'Close backup restore' : 'Reassign all from backup'}
        </button>

        {open && (
          <div className="col gap-2" style={{ background: 'rgba(14,117,105,0.06)', border: '1px solid var(--accent-border)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--dim)', lineHeight: 1.5 }}>
              Pick (or paste) a full Trainloop export — e.g. <span className="mono">trainloop-2026-08-15.json</span>.
              Deleted blocks these sessions belonged to are recreated from its <span className="mono">blocks</span>,
              and every unassigned session relinks by its stored block id. Nothing else in your data is touched.
            </div>
            <input ref={fileRef} type="file" accept=".json,application/json" onChange={onPickFile} style={{ display: 'none' }} />
            <button onClick={() => fileRef.current?.click()} className="btn btn-dark" style={{ padding: '10px', fontWeight: 800 }}>
              Choose backup file…
            </button>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="text-input"
              style={{ minHeight: 120, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }}
              placeholder='…or paste the backup JSON here: {"blocks":{...},"sessions":{...}}'
            />
            {text.trim() && (
              <button onClick={() => runRestore(text)} className="btn btn-primary" style={{ padding: '10px', fontWeight: 800 }}>
                Restore blocks + relink
              </button>
            )}
            {err && <div style={{ color: 'var(--red-text)', fontSize: 12 }}>✗ {err}</div>}
            {result && (
              <div style={{ fontSize: 12, color: result.restoredIds.length ? 'var(--accent-text)' : 'var(--amber-text)', lineHeight: 1.5 }}>
                {result.restoredIds.length > 0
                  ? <>✓ Restored {result.restoredIds.length} block{result.restoredIds.length === 1 ? '' : 's'} ({result.restoredIds.join(', ')}) · relinked {result.relinkedSessions} session{result.relinkedSessions === 1 ? '' : 's'}{result.relinkedRestDays ? ` + ${result.relinkedRestDays} rest day${result.relinkedRestDays === 1 ? '' : 's'}` : ''}.</>
                  : <>Nothing restored — no missing block matched this backup.</>}
                {result.stillMissing.length > 0 && (
                  <> Not in backup: <span className="mono">{result.stillMissing.join(', ')}</span> — those sessions stay unassigned.</>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Big primary card at the top of the Training section. Leads with the
  // active phase, makes the next action obvious in 2 seconds.
  function ActivePhaseCard({ data, block, onViewPhases, onNewPhase, viewingPhases, onDrillIn }) {
    const plan = getProgramObjectById(data, block.programRef);
    const dayN = dayOfBlock(block);
    const len = lengthOfBlock(block);
    const goalType = block.phase || 'cut';
    return (
      <div className="card" style={{ padding: 16, borderColor: 'var(--accent-border)', background: 'rgba(14,117,105,0.05)', }}>
        <div className="hdr-eyebrow">Active phase</div>
        <button onClick={() => onDrillIn?.(block)} style={{ width: '100%', background: 'transparent', border: 'none', textAlign: 'left', padding: 0, color: 'var(--text)', cursor: 'pointer' }}>
          <div className="row gap-2" style={{ alignItems: 'baseline', marginTop: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 22, fontWeight: 900, color: 'var(--text)' }}>{block.name}</span>
            <span className="code-tag" style={{ color: 'var(--accent-text)', borderColor: 'var(--accent-border)' }}>{goalType}</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4 }}>
            Day {dayN || 1}{len ? ` of ${len}` : ''}
          </div>
          <div style={{ fontSize: 12, color: 'var(--mute)', marginTop: 10, lineHeight: 1.5 }}>
            <span style={{ color: 'var(--dim)' }}>Plan:</span> {plan?.name || 'built-in'}
            {block.goal ? <><br/><span style={{ color: 'var(--dim)' }}>Goal:</span> {block.goal}</> : null}
          </div>
        </button>

        <div className="row gap-2" style={{ marginTop: 14 }}>
          <button
            onClick={onViewPhases}
            className="btn btn-dark"
            style={{ flex: 1, padding: '12px', fontSize: 13, fontWeight: 700, minHeight: 44 }}
          >
            {viewingPhases ? 'Hide phases' : 'View phases'}
          </button>
          <button
            onClick={onNewPhase}
            className="btn btn-primary"
            style={{ flex: 1, padding: '12px', fontSize: 13, fontWeight: 800, minHeight: 44 }}
          >
            + New phase
          </button>
        </div>
      </div>
    );
  }

  // Onboarding card shown when the user has zero phases. Single primary CTA;
  // explanatory copy answers "what is a phase?" without making the user read
  // a tooltip or jargon. Doesn't expose the plan library — that's noise for
  // a brand-new user.
  function FirstPhaseCTA({ onStart }) {
    return (
      <div className="card" style={{ padding: 24, textAlign: 'center' }}>
        <div className="hdr-eyebrow">Welcome</div>
        <div style={{ fontSize: 22, fontWeight: 800, marginTop: 8, color: 'var(--text)' }}>
          Start your first phase
        </div>
        <div style={{ fontSize: 13, color: 'var(--dim)', marginTop: 12, lineHeight: 1.55, maxWidth: 320, margin: '12px auto 0' }}>
          A phase is a multi-week training cycle with a goal type
          (cut, bulk, hypertrophy…) and a workout plan. Trainloop tracks your
          sets, weights, and progress against that plan.
        </div>
        <button onClick={onStart} className="btn btn-primary" style={{ marginTop: 20, padding: '14px 22px', fontSize: 14, fontWeight: 800, minHeight: 48 }}>
          Start your first phase →
        </button>
      </div>
    );
  }

  function BlocksSection({ data, onUpdate }) {
    const [creating, setCreating] = useState(false);
    const [editing, setEditing] = useState(null);
    const [drillingInto, setDrillingInto] = useState(null);
    const [viewingPhases, setViewingPhases] = useState(false);
    const [managingPlans, setManagingPlans] = useState(false);
    const [restoreResult, setRestoreResult] = useState(null);

    const blocks = useMemo(() => listBlocks(data).slice().sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '')), [data.blocks]);
    const active = useMemo(() => getActiveBlock(data), [data.blocks]);

    const saveBlock = (block) => {
      onUpdate(prev => ({ ...prev, blocks: { ...prev.blocks, [block.id]: block } }));
    };
    const endBlock = (block) => {
      onUpdate(prev => ({ ...prev, blocks: { ...prev.blocks, [block.id]: { ...prev.blocks[block.id], endDate: isoDate() } } }));
    };
    const deleteBlock = (blockId) => {
      onUpdate(prev => {
        const { [blockId]: _gone, ...rest } = (prev.blocks || {});
        return { ...prev, blocks: rest };
      });
    };
    const deleteSession = (sessionKey) => {
      onUpdate(prev => removeSessionFromData(prev, sessionKey));
    };
    const reassignSession = (sessionKey, newBlockId) => {
      onUpdate(prev => {
        const sess = prev.sessions[sessionKey];
        if (!sess) return prev;
        return {
          ...prev,
          sessions: { ...prev.sessions, [sessionKey]: { ...sess, blockId: newBlockId } },
        };
      });
    };

    // Detect orphans: sessions referencing a blockId that no longer exists.
    const blockIds = useMemo(() => new Set(Object.keys(data.blocks || {})), [data.blocks]);
    const orphanedSessions = useMemo(() => {
      return Object.entries(data.sessions || {})
        .filter(([_k, s]) => s.blockId && !blockIds.has(s.blockId))
        .map(([k, s]) => ({ key: k, ...s }))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }, [data.sessions, blockIds]);

    return (
      <div className="col gap-3">
        {/* Active phase card — the primary visual element. Built first so the
            user sees "where am I in training?" in 2 seconds. */}
        {active ? (
          <ActivePhaseCard
            data={data}
            block={active}
            viewingPhases={viewingPhases}
            onViewPhases={() => setViewingPhases(v => !v)}
            onNewPhase={() => setCreating(true)}
            onDrillIn={setDrillingInto}
          />
        ) : blocks.length === 0 ? (
          <FirstPhaseCTA onStart={() => setCreating(true)} />
        ) : (
          // Blocks exist but none active — show the list inline.
          <div className="col gap-2">
            <div className="row between">
              <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>Phases</span>
              <button onClick={() => setCreating(true)} className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12, minHeight: 36 }}>+ New phase</button>
            </div>
            {blocks.map(b => (
              <BlockCard key={b.id} block={b} summary={summarizeBlock(data, b.id)} isActive={active?.id === b.id} onTap={setDrillingInto} />
            ))}
          </div>
        )}

        {/* All phases list — revealed via "View phases" toggle on the active card. */}
        {viewingPhases && active && blocks.length > 0 && (
          <div className="col gap-2" style={{ paddingTop: 6 }}>
            <div className="hdr-eyebrow">All phases</div>
            {blocks.map(b => (
              <BlockCard key={b.id} block={b} summary={summarizeBlock(data, b.id)} isActive={active?.id === b.id} onTap={setDrillingInto} />
            ))}
          </div>
        )}

        {(orphanedSessions.length > 0 || restoreResult) && (
          <div className="col gap-2" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-soft)' }}>
            <div className="row between">
              <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--amber-text)' }}>Unassigned sessions</span>
              <span style={{ fontSize: 13, color: 'var(--mute)' }}>{orphanedSessions.length}</span>
            </div>
            {orphanedSessions.length > 0 && (
              <div style={{ fontSize: 13, color: 'var(--mute)' }}>
                Their block was deleted. Restore the blocks from a backup to relink them all at once, or pick a new block / delete per session below.
              </div>
            )}
            <BackupRestorePanel data={data} onUpdate={onUpdate} result={restoreResult} onResult={setRestoreResult} />
            {orphanedSessions.map(s => (
              <UnassignedSessionRow
                key={s.key}
                session={s}
                blocks={blocks}
                onReassign={(newId) => reassignSession(s.key, newId)}
                onDelete={() => deleteSession(s.key)}
              />
            ))}
          </div>
        )}

        {/* Workout plans library — hidden behind a text link. Suppressed
            entirely while the user has no phases (brand-new onboarding state). */}
        {blocks.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: 14 }}>
            {!managingPlans ? (
              <button
                onClick={() => setManagingPlans(true)}
                className="small-link"
                style={{ fontSize: 13, color: 'var(--dim)', textAlign: 'left', padding: '4px 0' }}
              >
                Manage workout plans →
              </button>
            ) : (
              <div className="col gap-3">
                <button
                  onClick={() => setManagingPlans(false)}
                  className="small-link"
                  style={{ fontSize: 13, color: 'var(--dim)', alignSelf: 'flex-start', padding: '4px 0' }}
                >
                  ← Hide workout plans
                </button>
                <ProgramsSection data={data} onUpdate={onUpdate} />
              </div>
            )}
          </div>
        )}

        <BlockEditModal open={creating} onClose={() => setCreating(false)} initial={null} onSave={saveBlock} onEnd={endBlock} onDelete={deleteBlock} data={data} onUpdate={onUpdate} />
        <BlockEditModal open={!!editing} onClose={() => setEditing(null)} initial={editing} onSave={saveBlock} onEnd={endBlock} onDelete={deleteBlock} data={data} onUpdate={onUpdate} />
        <BlockDrillModal
          open={!!drillingInto}
          onClose={() => setDrillingInto(null)}
          block={drillingInto}
          data={data}
          onUpdate={onUpdate}
          onSessionDelete={deleteSession}
          onEditBlock={(b) => { setDrillingInto(null); setEditing(b); }}
        />
      </div>
    );
  }

  // -- rest days surface ------------------------------------------------------

  function RestDaysSection({ data }) {
    const recent = useMemo(() => {
      return Object.values(data.restDays || {})
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 5);
    }, [data.restDays]);
    if (!recent.length) return null;
    return (
      <div className="col gap-2">
        {recent.map((r, i) => (
          <div key={i} className="row between mono" style={{ fontSize: 13, paddingTop: i === 0 ? 0 : 6, borderTop: i === 0 ? 'none' : '1px solid var(--border-soft)' }}>
            <span style={{ color: 'var(--mute)' }}>{r.date}</span>
            <span style={{ color: 'var(--dim)', textAlign: 'right' }}>
              {r.activity} · {r.duration || 0}min · {r.steps || 0} steps{r.homeRoutine ? ' · ✓home' : ''}
            </span>
          </div>
        ))}
      </div>
    );
  }

  // -- data controls ----------------------------------------------------------

  function DataControlsSection({ data, onUpdate }) {
    const [importing, setImporting] = useState(false);
    const [importText, setImportText] = useState('');
    const [importErr, setImportErr] = useState('');
    const [clearStep, setClearStep] = useState(0);

    const doExport = () => downloadJSON({ ...data, exportedAt: new Date().toISOString() }, `trainloop-${isoDate()}.json`);
    const doImport = () => {
      setImportErr('');
      try {
        const parsed = JSON.parse(importText);
        if (!parsed || typeof parsed !== 'object') throw new Error('Not an object');
        if (!parsed.sessions && !parsed.history && !parsed.blocks) throw new Error('Missing expected keys (sessions/history/blocks)');
        const next = { ...INITIAL_DATA, ...parsed };
        delete next.exportedAt;
        onUpdate(() => next);
        setImporting(false);
        setImportText('');
      } catch (e) {
        setImportErr(e.message || 'Invalid JSON');
      }
    };
    const doClear = () => {
      if (clearStep === 0) { setClearStep(1); return; }
      if (clearStep === 1) {
        onUpdate(() => JSON.parse(JSON.stringify(INITIAL_DATA)));
        setClearStep(0);
      }
    };

    return (
      <div className="col gap-3">
        <button onClick={doExport} className="btn btn-dark" style={{ padding: '12px' }}>Export all data (JSON)</button>
        <button onClick={() => setImporting(true)} className="btn btn-dark" style={{ padding: '12px' }}>Import data (JSON)</button>
        {clearStep === 0 ? (
          <button onClick={doClear} className="btn btn-dark" style={{ padding: '12px', color: 'var(--red-text)', borderColor: 'var(--red-border)' }}>Clear all data</button>
        ) : (
          <div className="col gap-2" style={{ background: 'rgba(217,52,43,0.07)', border: '1px solid var(--red-border)', borderRadius: 10, padding: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text)' }}>This wipes every session, history entry, measurement, and block. Are you sure?</div>
            <div className="row gap-2">
              <button onClick={() => setClearStep(0)} className="btn btn-dark flex-1" style={{ padding: '10px' }}>Cancel</button>
              <button onClick={doClear} className="btn flex-1" style={{ padding: '10px', background: 'var(--red)', color: '#fff', fontWeight: 800 }}>Wipe everything</button>
            </div>
          </div>
        )}

        {importing && (
          <div className="modal-backdrop" onClick={() => setImporting(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="row between" style={{ marginBottom: 12 }}>
                <h2>Import data</h2>
                <button onClick={() => setImporting(false)} className="close"><Icon name="x" size={18} /></button>
              </div>
              <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 10 }}>Paste a previous JSON export. This will REPLACE all current data.</div>
              <textarea value={importText} onChange={(e) => setImportText(e.target.value)} placeholder='{"sessions": {...}, ...}'
                className="text-input" style={{ minHeight: 200, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }} />
              {importErr && <div style={{ color: 'var(--red-text)', fontSize: 12, marginTop: 8 }}>✗ {importErr}</div>}
              <button onClick={doImport} className="btn btn-primary" style={{ width: '100%', marginTop: 12, padding: '12px' }}>Parse + replace</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // -- root -------------------------------------------------------------------

  function ProfileTab({ data, onUpdate }) {
    const [editingProfile, setEditingProfile] = useState(false);
    const [sections, setSections] = useState({ daily: false, measurements: false, blocks: false, rest: false, dataCtl: false });
    const toggleSection = (k) => setSections(s => ({ ...s, [k]: !s[k] }));

    const activeBlock = useMemo(() => getActiveBlock(data), [data.blocks]);
    const latest = useMemo(() => latestMeasurement(data), [data.measurements]);
    const overCap = useMemo(() => findOverCapExercise(data), [data.history, data.bannerState]);

    const saveProfile = (profile) => onUpdate(prev => ({ ...prev, profile }));
    const dismissCap = () => {
      if (!overCap) return;
      onUpdate(prev => ({
        ...prev,
        bannerState: {
          ...prev.bannerState,
          historyCap: {
            ...(prev.bannerState?.historyCap || {}),
            dismissedExerciseIds: [
              ...((prev.bannerState?.historyCap?.dismissedExerciseIds) || []),
              overCap.exId,
            ],
          },
        },
      }));
    };
    const exportFromBanner = () => downloadJSON({ ...data, exportedAt: new Date().toISOString() }, `trainloop-${isoDate()}.json`);

    // -- 1-line summaries for each collapsed section --------------------------
    const today = isoDate();
    const dailySummary = useMemo(() => {
      const all = Object.values(data.dailyMetrics || {}).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      if (all.length === 0) return 'Not logged yet';
      if (all[0].date === today) return 'Logged today';
      return `Last logged ${all[0].date}`;
    }, [data.dailyMetrics, today]);

    const trainingSummary = useMemo(() => {
      const blocksAll = listBlocks(data);
      const programs = listAllPrograms(data);
      const programPart = `${programs.length} plan${programs.length === 1 ? '' : 's'}`;
      const phasePart = blocksAll.length === 0
        ? 'no phases'
        : `${blocksAll.length} phase${blocksAll.length === 1 ? '' : 's'}${activeBlock ? ` · ${activeBlock.name}` : ''}`;
      return `${programPart} · ${phasePart}`;
    }, [data.blocks, data.programs, activeBlock]);

    const restSorted = useMemo(() => Object.values(data.restDays || {}).sort((a, b) => (b.date || '').localeCompare(a.date || '')), [data.restDays]);
    const restCount = restSorted.length;
    const restSummary = restCount === 0 ? 'No rest days logged' : `${restCount} logged · last ${restSorted[0].date}`;

    const measurementsSummary = useMemo(() => {
      const all = Object.values(data.measurements || {})
        .filter(m => m && typeof m.weightKg === 'number' && m.weightKg > 0 && typeof m.date === 'string')
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      if (all.length === 0) return 'No measurements yet';
      return `${all.length} entr${all.length === 1 ? 'y' : 'ies'} · last ${all[0].date} · ${all[0].weightKg}kg`;
    }, [data.measurements]);

    return (
      <div className="col gap-3">
        <IdentityCard profile={data.profile || {}} activeBlock={activeBlock} latest={latest} onEditProfile={() => setEditingProfile(true)} />
        <HistoryCapBanner entry={overCap} onDismiss={dismissCap} onExport={exportFromBanner} />

        <CollapsibleSection title="Daily check-in" summary={dailySummary} expanded={sections.daily} onToggle={() => toggleSection('daily')}>
          <DailyCheckIn data={data} onUpdate={onUpdate} />
        </CollapsibleSection>

        <CollapsibleSection title="Measurements" summary={measurementsSummary} expanded={sections.measurements} onToggle={() => toggleSection('measurements')}>
          {MeasurementsTab && <MeasurementsTab data={data} onUpdate={onUpdate} />}
        </CollapsibleSection>

        <CollapsibleSection title="Training" summary={trainingSummary} expanded={sections.blocks} onToggle={() => toggleSection('blocks')}>
          <BlocksSection data={data} onUpdate={onUpdate} />
        </CollapsibleSection>

        {restCount > 0 && (
          <CollapsibleSection title="Recent rest days" summary={restSummary} expanded={sections.rest} onToggle={() => toggleSection('rest')}>
            <RestDaysSection data={data} />
          </CollapsibleSection>
        )}

        <CollapsibleSection title="Data controls" summary="Export · Import · Clear" expanded={sections.dataCtl} onToggle={() => toggleSection('dataCtl')}>
          <DataControlsSection data={data} onUpdate={onUpdate} />
        </CollapsibleSection>

        <ProfileEditModal open={editingProfile} onClose={() => setEditingProfile(false)} profile={data.profile || {}} onSave={saveProfile} />
      </div>
    );
  }

  window.TL.components.ProfileTab = ProfileTab;
})();
