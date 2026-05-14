import React, { useState, useEffect, useCallback } from 'react';
import { ChevronDown, ChevronUp, Check, Flame, Info, Calendar, Plus, Minus, X, TrendingUp, Coffee, BarChart3, Download, Activity, Edit2, Clipboard, ClipboardCheck, Footprints, Heart } from 'lucide-react';

// ============================================================
// PROGRAM DATA — Shayan v3 Final
// loadType: 'stack' | 'plate' | 'dumbbell' | 'bodyweight'
// ============================================================
const PROGRAM = {
  saturday: {
    code: 'SAT', label: 'PUSH', title: 'Chest Day',
    exercises: [
      { id: 'sat-1', code: '3042', name: 'Dual Incline Chest Press', sets: 4, repsMin: 6, repsMax: 10, rest: '2-3 min', loadType: 'stack', warmup: true, note: 'Top priority — upper chest. WARM UP FULLY.' },
      { id: 'sat-2', code: '3041', name: 'Dual Chest Press', sets: 3, repsMin: 8, repsMax: 12, rest: '2 min', loadType: 'stack', warmup: false, note: 'Mid chest. 1 light feeler then work.' },
      { id: 'sat-3', code: '3014', name: 'Chest Crossover', sets: 2, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', warmup: false, note: 'Stretch focus. Slow eccentric.' },
      { id: 'sat-4', code: '3050', name: 'Shoulder Lateral Raise', sets: 4, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', warmup: false, note: 'Pause 1 sec at top.' },
      { id: 'sat-5', code: 'CBL', name: 'Cable Lateral (1-arm)', sets: 2, repsMin: 15, repsMax: 20, rest: '60s', loadType: 'stack', warmup: false, note: 'Drop set on last set.' },
      { id: 'sat-6', code: '4335', name: 'Triceps Dip Dual', sets: 2, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'plate', warmup: false, note: 'Direct triceps.' },
      { id: 'sat-7', code: '3008', name: 'Abdominal Crunch', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', warmup: false, note: 'Progressive overload.' },
      { id: 'sat-8', code: 'DB', name: 'Wrist Curl', sets: 3, repsMin: 15, repsMax: 20, rest: '45s', loadType: 'dumbbell', warmup: false, note: 'Flexors. Full ROM.' },
    ]
  },
  sunday: {
    code: 'SUN', label: 'PULL', title: 'Lat Width + Rear Delts',
    exercises: [
      { id: 'sun-1', code: '3044', name: 'Dual Lat Pulldown', sets: 4, repsMin: 8, repsMax: 12, rest: '2-3 min', loadType: 'stack', warmup: true, note: 'Width priority. Neutral wide grip.' },
      { id: 'sun-2', code: '4340', name: 'High Row Dual', sets: 3, repsMin: 6, repsMax: 10, rest: '2 min', loadType: 'plate', warmup: false, note: 'Chest-supported = back safe.' },
      { id: 'sun-3', code: '3012', name: 'Pull Over Machine', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', warmup: false, note: 'Long stretch. Lats only.' },
      { id: 'sun-4', code: '3025', name: 'Butterfly Reverse', sets: 4, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', warmup: false, note: 'Rear delts. Squeeze 1 sec.' },
      { id: 'sun-5', code: '4366', name: 'Biceps Overhead', sets: 3, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'plate', warmup: false, note: 'Long head emphasis.' },
      { id: 'sun-6', code: 'BW', name: 'Hanging Leg Raise', sets: 3, repsMin: 8, repsMax: 20, rest: '60s', loadType: 'bodyweight', warmup: false, note: 'AMRAP. Lower abs.' },
      { id: 'sun-7', code: 'DB', name: 'Reverse Wrist Curl', sets: 3, repsMin: 15, repsMax: 20, rest: '45s', loadType: 'dumbbell', warmup: false, note: 'Extensors. Light.' },
    ]
  },
  monday: {
    code: 'MON', label: 'LEGS A', title: 'Quad Day',
    exercises: [
      { id: 'mon-1', code: '4159', name: 'Hackenschmidt', sets: 4, repsMin: 6, repsMax: 10, rest: '2-3 min', loadType: 'plate', warmup: true, note: 'Main quad lift. Deep range.' },
      { id: 'mon-2', code: '3001', name: 'Leg Extension', sets: 3, repsMin: 12, repsMax: 15, rest: '90s', loadType: 'stack', warmup: false, note: '1-sec squeeze at top.' },
      { id: 'mon-3', code: '3003', name: 'Seated Leg Curl', sets: 4, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', warmup: false, note: 'Slow 3-sec eccentric.' },
      { id: 'mon-4', code: '3018', name: 'Standing Calf Raise', sets: 4, repsMin: 8, repsMax: 12, rest: '60s', loadType: 'stack', warmup: false, note: 'Full stretch. 1-sec pause.' },
      { id: 'mon-5', code: 'BW', name: 'Dead Bug', sets: 3, repsMin: 8, repsMax: 8, rest: '45s', loadType: 'bodyweight', warmup: false, note: '8/side. Low back FLAT.' },
      { id: 'mon-6', code: 'BW', name: 'Hollow Body Hold', sets: 3, repsMin: 30, repsMax: 45, rest: '45s', loadType: 'bodyweight', warmup: false, note: 'Seconds. Low back flat.' },
    ]
  },
  wednesday: {
    code: 'WED', label: 'UPPER', title: 'Shoulders + Arms Specialty',
    exercises: [
      { id: 'wed-1', code: '3042', name: 'Dual Incline Chest Press', sets: 3, repsMin: 8, repsMax: 12, rest: '2-3 min', loadType: 'stack', warmup: true, note: 'Upper chest hit #2.' },
      { id: 'wed-2', code: '3041', name: 'Dual Chest Press', sets: 3, repsMin: 10, repsMax: 12, rest: '2 min', loadType: 'stack', warmup: false, note: 'Mid chest hit #2.' },
      { id: 'wed-3', code: 'DB', name: 'Dumbbell Lateral Raise', sets: 3, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'dumbbell', warmup: false, note: 'Slight forward lean.' },
      { id: 'wed-4', code: 'CBL', name: 'Cable Lateral (drop set)', sets: 1, repsMin: 15, repsMax: 20, rest: '0s', loadType: 'stack', warmup: false, note: '1 set + drop to 60%.' },
      { id: 'wed-5', code: 'CBL', name: 'Cable Face Pull', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', warmup: false, note: 'Rope, high. Rear delts.' },
      { id: 'wed-6', code: '4355', name: 'Biceps Curl Dual', sets: 3, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'plate', warmup: false, note: 'Strict reps.' },
      { id: 'wed-7', code: 'DB', name: 'Hammer Curl', sets: 2, repsMin: 10, repsMax: 12, rest: '60s', loadType: 'dumbbell', warmup: false, note: 'Brachialis = arm thickness.' },
      { id: 'wed-8', code: '3011', name: 'Triceps Extension', sets: 3, repsMin: 10, repsMax: 12, rest: '60-90s', loadType: 'stack', warmup: false, note: 'Full ROM.' },
      { id: 'wed-9', code: 'BW', name: 'Hanging Leg Raise', sets: 2, repsMin: 8, repsMax: 20, rest: '60s', loadType: 'bodyweight', warmup: false, note: 'AMRAP.' },
    ]
  },
  thursday: {
    code: 'THU', label: 'LEGS B', title: 'Glutes + Hams',
    exercises: [
      { id: 'thu-1', code: '4023', name: '45° Linear Leg Press', sets: 4, repsMin: 10, repsMax: 12, rest: '2-3 min', loadType: 'plate', warmup: true, note: 'Feet close, deep. Glute emphasis.' },
      { id: 'thu-2', code: '4352', name: 'Booty Booster', sets: 4, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'plate', warmup: false, note: 'Squeeze top hard.' },
      { id: 'thu-3', code: '3028', name: 'Abduction Machine', sets: 3, repsMin: 12, repsMax: 15, rest: '60-90s', loadType: 'stack', warmup: false, note: 'LEAN FORWARD 30°.' },
      { id: 'thu-4', code: '3002', name: 'Lying Leg Curl', sets: 3, repsMin: 10, repsMax: 12, rest: '90s', loadType: 'stack', warmup: false, note: 'Hamstring hit #2.' },
      { id: 'thu-5', code: '3027', name: 'Seated Calf Press', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack', warmup: false, note: 'Slow 3-sec stretch.' },
      { id: 'thu-6', code: 'BW', name: 'Hanging Leg Raise', sets: 3, repsMin: 8, repsMax: 20, rest: '60s', loadType: 'bodyweight', warmup: false, note: 'AMRAP.' },
    ]
  },
  tuesday: { code: 'TUE', label: 'REST', title: 'Rest Day', isRest: true, exercises: [] },
  friday: { code: 'FRI', label: 'REST', title: 'Rest Day', isRest: true, exercises: [] },
};

const DAY_ORDER = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

const EFFORT_LEVELS = [
  { id: 'easy', label: 'EASY', sub: '3+ in tank', bg: 'bg-blue-500', bgDim: 'bg-blue-500/15', border: 'border-blue-400', text: 'text-blue-300' },
  { id: 'good', label: 'GOOD', sub: '1-2 in tank', bg: 'bg-lime-500', bgDim: 'bg-lime-500/15', border: 'border-lime-400', text: 'text-lime-300' },
  { id: 'limit', label: 'LIMIT', sub: '0 in tank', bg: 'bg-amber-500', bgDim: 'bg-amber-500/15', border: 'border-amber-400', text: 'text-amber-300' },
  { id: 'failed', label: 'FAIL', sub: 'broke form', bg: 'bg-red-500', bgDim: 'bg-red-500/15', border: 'border-red-400', text: 'text-red-300' },
];

// ============================================================
// STORAGE HELPERS
// ============================================================
async function storageGet(key) {
  try { const r = await window.storage.get(key); return r ? JSON.parse(r.value) : null; }
  catch { return null; }
}
async function storageSet(key, value) {
  try { await window.storage.set(key, JSON.stringify(value)); return true; }
  catch (e) { console.error('Storage failed:', e); return false; }
}
async function storageList(prefix) {
  try { const r = await window.storage.list(prefix); return r?.keys || []; }
  catch { return []; }
}

const isoDate = (d = new Date()) => d.toISOString().split('T')[0];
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

function suggestNext(history, exercise) {
  if (!history || !history.length) return { action: 'start', message: 'First time — start light and feel it out', weight: null };
  const last = history[history.length - 1];
  if (!last.sets || !last.sets.length) return { action: 'start', message: 'First time', weight: null };
  const all = last.sets.every(s => s && s.reps >= exercise.repsMax && (s.effort === 'good' || s.effort === 'limit'));
  const anyFail = last.sets.some(s => s && s.effort === 'failed');
  const allEasy = last.sets.every(s => s && s.effort === 'easy');
  const firstSet = last.sets[0];
  const lastWeight = firstSet?.weight ?? 0;
  if (anyFail) return { action: 'hold', weight: lastWeight, message: `Same weight (${formatWeight(firstSet, exercise.loadType)}). Focus on clean reps.` };
  if (all || allEasy) {
    const inc = exercise.loadType === 'plate' ? 1.25 : 2.5;
    const next = +(lastWeight + inc).toFixed(2);
    const unit = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';
    return { action: 'progress', weight: next, message: `Try ${next}${unit} — you hit top range cleanly` };
  }
  return { action: 'hold', weight: lastWeight, message: `Same weight (${formatWeight(firstSet, exercise.loadType)}). Push for ${exercise.repsMax} reps every set.` };
}

// ============================================================
// PRIMITIVES
// ============================================================
function NumberStepper({ value, onChange, step = 2.5, min = 0, big = false }) {
  const dec = () => onChange(Math.max(min, +(value - step).toFixed(2)));
  const inc = () => onChange(+(value + step).toFixed(2));
  return (
    <div className="flex items-center gap-2">
      <button onClick={dec} className="w-10 h-10 rounded-lg bg-neutral-800 hover:bg-neutral-700 active:scale-95 transition flex items-center justify-center text-neutral-300">
        <Minus size={18} />
      </button>
      <div className={`bg-neutral-800/60 rounded-lg px-4 py-2 min-w-[90px] text-center font-mono ${big ? 'text-2xl' : 'text-lg'} text-white tabular-nums`}>{value}</div>
      <button onClick={inc} className="w-10 h-10 rounded-lg bg-neutral-800 hover:bg-neutral-700 active:scale-95 transition flex items-center justify-center text-neutral-300">
        <Plus size={18} />
      </button>
    </div>
  );
}

function EffortButtons({ value, onChange }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {EFFORT_LEVELS.map(e => {
        const active = value === e.id;
        return (
          <button key={e.id} onClick={() => onChange(e.id)}
            className={`py-3 rounded-lg border-2 transition active:scale-95 ${active ? `${e.bg} ${e.border} text-white shadow-lg` : `${e.bgDim} border-transparent ${e.text} hover:border-neutral-600`}`}>
            <div className="text-xs font-bold tracking-wider">{e.label}</div>
            <div className="text-[10px] opacity-75 mt-0.5">{e.sub}</div>
          </button>
        );
      })}
    </div>
  );
}

// ============================================================
// WARM-UP ROW
// ============================================================
function WarmupRow({ idx, percent, workingWeight, exercise, saved, onSave }) {
  const suggestedWeight = workingWeight > 0 ? Math.round(workingWeight * percent * 2) / 2 : 0;
  const targetReps = [8, 5, 3][idx];
  const [editing, setEditing] = useState(!saved);
  const [weight, setWeight] = useState(saved?.weight ?? suggestedWeight);
  const [reps, setReps] = useState(saved?.reps ?? targetReps);
  const [userEdited, setUserEdited] = useState(false);

  useEffect(() => {
    if (!saved && !userEdited) {
      setWeight(suggestedWeight);
      setReps(targetReps);
    }
  }, [suggestedWeight, targetReps, saved, userEdited]);

  const weightStep = exercise.loadType === 'plate' ? 1.25 : 2.5;
  const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';

  if (saved && !editing) {
    return (
      <div className="rounded-lg p-2.5 border border-amber-800/40 bg-amber-950/20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="text-[10px] font-bold text-amber-500 w-10">WU{idx + 1}</div>
          <div className="font-mono text-amber-100/80 text-sm">{saved.weight}{weightSuffix} <span className="text-amber-500/60 mx-1">×</span> {saved.reps}</div>
        </div>
        <div className="flex items-center gap-2">
          <Check size={14} className="text-amber-400" />
          <button onClick={() => setEditing(true)} className="text-amber-500/60 hover:text-amber-300 p-1"><Edit2 size={12} /></button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg p-3 border border-amber-700/40 bg-amber-950/20">
      <div className="flex items-center justify-between mb-2">
        <div className="text-[10px] font-bold text-amber-400">WU{idx + 1} <span className="text-amber-500/60 ml-1">({Math.round(percent * 100)}%)</span></div>
        <div className="text-[10px] text-amber-500/60">target: ~{targetReps} reps</div>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-2">
        <div>
          <div className="text-[10px] text-amber-500/60 mb-1">WEIGHT ({weightSuffix})</div>
          <NumberStepper value={weight} onChange={(v) => { setUserEdited(true); setWeight(v); }} step={weightStep} />
        </div>
        <div>
          <div className="text-[10px] text-amber-500/60 mb-1">REPS</div>
          <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={1} />
        </div>
      </div>
      <button onClick={() => { onSave({ weight, reps }); setEditing(false); setUserEdited(false); }}
        className="w-full py-2 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white font-bold text-xs tracking-wider transition active:scale-95">
        ✓ WARM-UP DONE
      </button>
    </div>
  );
}

// ============================================================
// WORKING SET ROW
// ============================================================
function SetRow({ setIdx, set, prevWeight, prevReps, exercise, onSave }) {
  const [editing, setEditing] = useState(!set);
  const [weight, setWeight] = useState(set?.weight ?? prevWeight ?? 0);
  const [reps, setReps] = useState(set?.reps ?? prevReps ?? exercise.repsMax);
  const [effort, setEffort] = useState(set?.effort ?? null);
  const [userEdited, setUserEdited] = useState(false);

  useEffect(() => {
    if (!set && !userEdited) {
      setWeight(prevWeight ?? 0);
      setReps(prevReps ?? exercise.repsMax);
    }
  }, [prevWeight, prevReps, set, userEdited, exercise.repsMax]);

  const weightStep = exercise.loadType === 'plate' ? 1.25 : 2.5;
  const weightSuffix = exercise.loadType === 'plate' ? 'kg/side' : exercise.loadType === 'dumbbell' ? 'kg/hand' : 'kg';

  const handleSave = () => {
    if (effort == null) return;
    onSave({ weight, reps, effort });
    setEditing(false);
    setUserEdited(false);
  };

  if (set && !editing) {
    const eff = EFFORT_LEVELS.find(e => e.id === set.effort);
    return (
      <div className={`rounded-lg p-3 border ${eff?.bgDim || 'bg-neutral-900'} ${eff?.border || 'border-neutral-700'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-xs font-bold text-neutral-500 w-12">SET {setIdx + 1}</div>
            <div className="font-mono text-white">
              {exercise.loadType === 'bodyweight' ? 'BW' : `${set.weight}${weightSuffix}`}
              <span className="text-neutral-500 mx-2">×</span>
              {set.reps}<span className="text-neutral-500 text-xs ml-1">reps</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-bold tracking-wider ${eff?.text}`}>{eff?.label}</span>
            <button onClick={() => setEditing(true)} className="text-neutral-500 hover:text-neutral-300 p-1"><Edit2 size={14} /></button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg p-3 border border-lime-700/50 bg-neutral-900/50">
      <div className="text-xs font-bold text-lime-400 mb-3 tracking-wider">WORKING SET {setIdx + 1}</div>
      <div className="space-y-3">
        {exercise.loadType !== 'bodyweight' && (
          <div>
            <div className="text-[11px] text-neutral-500 mb-1 tracking-wider">WEIGHT ({weightSuffix})</div>
            <NumberStepper value={weight} onChange={(v) => { setUserEdited(true); setWeight(v); }} step={weightStep} big />
            {exercise.loadType === 'plate' && <div className="text-[11px] text-neutral-500 mt-1 ml-2">= {weight * 2}kg total on machine</div>}
          </div>
        )}
        <div>
          <div className="text-[11px] text-neutral-500 mb-1 tracking-wider">REPS ({exercise.repsMin}-{exercise.repsMax} target)</div>
          <NumberStepper value={reps} onChange={(v) => { setUserEdited(true); setReps(v); }} step={1} min={0} big />
        </div>
        <div>
          <div className="text-[11px] text-neutral-500 mb-1 tracking-wider">EFFORT (after last rep)</div>
          <EffortButtons value={effort} onChange={setEffort} />
        </div>
        <div className="flex gap-2 pt-1">
          <button onClick={handleSave} disabled={effort == null}
            className="flex-1 py-3 rounded-lg bg-lime-500 hover:bg-lime-400 disabled:bg-neutral-800 disabled:text-neutral-600 text-black font-bold tracking-wider transition active:scale-95">
            {effort == null ? 'Pick effort to save' : 'SAVE SET'}
          </button>
          {set && <button onClick={() => setEditing(false)} className="px-4 py-3 rounded-lg bg-neutral-800 text-neutral-400 hover:bg-neutral-700">cancel</button>}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// EXERCISE CARD
// ============================================================
function ExerciseCard({ exercise, idx, sessionData, history, onSetSave, onWarmupSave }) {
  const [expanded, setExpanded] = useState(false);
  const completed = (sessionData?.sets || []).filter(s => s).length;
  const totalSets = exercise.sets;
  const isDone = completed >= totalSets;
  const suggestion = suggestNext(history, exercise);
  const last = history && history.length ? history[history.length - 1] : null;
  const firstSavedWeight = sessionData?.sets?.find(s => s)?.weight;
  const firstSavedReps = sessionData?.sets?.find(s => s)?.reps;
  const seedWeight = firstSavedWeight ?? suggestion?.weight ?? 0;
  const seedReps = firstSavedReps ?? exercise.repsMax;
  const warmups = sessionData?.warmups || [null, null, null];

  return (
    <div className={`rounded-xl border ${isDone ? 'border-lime-700/60 bg-lime-950/10' : 'border-neutral-800 bg-neutral-900/40'} overflow-hidden`}>
      <button onClick={() => setExpanded(!expanded)} className="w-full text-left p-4 hover:bg-neutral-900/60 transition">
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-mono text-sm font-bold flex-shrink-0 ${isDone ? 'bg-lime-500/20 text-lime-300' : 'bg-neutral-800 text-neutral-400'}`}>
            {isDone ? <Check size={20} /> : idx + 1}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono text-neutral-500 bg-neutral-800 px-1.5 py-0.5 rounded">{exercise.code}</span>
              <span className="text-white font-semibold truncate">{exercise.name}</span>
            </div>
            <div className="text-xs text-neutral-400 flex items-center gap-3 flex-wrap">
              <span><span className="text-neutral-500">Target:</span> {exercise.sets}×{exercise.repsMin}-{exercise.repsMax}</span>
              <span><span className="text-neutral-500">Rest:</span> {exercise.rest}</span>
              {exercise.warmup && <span className="text-amber-400 font-semibold">⚡ Warm-up</span>}
            </div>
            <div className="text-xs text-neutral-500 mt-1"><span className="text-lime-400 font-mono">{completed}/{totalSets}</span> sets logged</div>
          </div>
          <div className="text-neutral-500">{expanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}</div>
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-neutral-800/60 space-y-3 pt-3">
          {exercise.note && (
            <div className="text-xs text-neutral-400 italic flex gap-2 items-start">
              <Info size={12} className="flex-shrink-0 mt-0.5" />
              <span>{exercise.note}</span>
            </div>
          )}

          {last ? (
            <div className="bg-neutral-800/40 rounded-lg p-3 border border-neutral-700/50">
              <div className="text-[10px] text-neutral-500 tracking-widest mb-1">LAST SESSION ({last.date})</div>
              <div className="font-mono text-sm text-neutral-200">
                {formatWeight(last.sets[0], exercise.loadType)} × {last.sets.map(s => s?.reps ?? '—').join(', ')} reps
              </div>
              <div className="text-xs text-neutral-400 mt-1.5 flex items-center gap-1.5">
                <TrendingUp size={12} className="text-lime-400" />
                <span className="text-lime-400">{suggestion.message}</span>
              </div>
            </div>
          ) : (
            <div className="bg-neutral-800/40 rounded-lg p-3 border border-neutral-700/50 text-xs text-neutral-400">
              <span className="text-neutral-500">FIRST TIME — </span>start light, feel it, log what you do
            </div>
          )}

          {exercise.warmup && (
            <>
              <div className="text-[10px] text-amber-400 font-bold tracking-widest flex items-center gap-1.5">
                <Flame size={12} /> WARM-UPS (do these before working sets)
              </div>
              <div className="space-y-2">
                {[0.5, 0.7, 0.85].map((pct, i) => (
                  <WarmupRow key={i} idx={i} percent={pct} workingWeight={seedWeight} exercise={exercise} saved={warmups[i]} onSave={(d) => onWarmupSave(i, d)} />
                ))}
              </div>
              <div className="text-[10px] text-lime-400 font-bold tracking-widest mt-3 flex items-center gap-1.5">
                <Activity size={12} /> WORKING SETS
              </div>
            </>
          )}

          <div className="space-y-2">
            {Array.from({ length: totalSets }).map((_, i) => (
              <SetRow key={i} setIdx={i} set={sessionData?.sets?.[i]}
                prevWeight={i === 0 ? seedWeight : sessionData?.sets?.[i - 1]?.weight ?? seedWeight}
                prevReps={i === 0 ? seedReps : sessionData?.sets?.[i - 1]?.reps ?? seedReps}
                exercise={exercise} onSave={(data) => onSetSave(i, data)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// REST DAY
// ============================================================
function RestDayScreen({ restLog, onSaveRest }) {
  const [activity, setActivity] = useState(restLog?.activity || 'walking');
  const [duration, setDuration] = useState(restLog?.duration || 0);
  const [distance, setDistance] = useState(restLog?.distance || 0);
  const [steps, setSteps] = useState(restLog?.steps || 0);
  const [avgHr, setAvgHr] = useState(restLog?.avgHr || 0);
  const [calories, setCalories] = useState(restLog?.calories || 0);
  const [homeRoutine, setHomeRoutine] = useState(restLog?.homeRoutine || false);
  const [notes, setNotes] = useState(restLog?.notes || '');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (restLog) {
      setActivity(restLog.activity || 'walking');
      setDuration(restLog.duration || 0);
      setDistance(restLog.distance || 0);
      setSteps(restLog.steps || 0);
      setAvgHr(restLog.avgHr || 0);
      setCalories(restLog.calories || 0);
      setHomeRoutine(restLog.homeRoutine || false);
      setNotes(restLog.notes || '');
    }
  }, [restLog]);

  const handleSave = async () => {
    await onSaveRest({ activity, duration, distance, steps, avgHr, calories, homeRoutine, notes });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="text-center py-6">
        <Coffee size={48} className="mx-auto text-neutral-700 mb-3" />
        <div className="text-2xl font-bold text-white mb-1">REST DAY</div>
        <div className="text-neutral-400 text-sm max-w-xs mx-auto">No gym. Walking + 12-min home routine. Couch stretch + dead bug for APT.</div>
      </div>

      <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-white font-semibold">12-min Home Routine</div>
            <div className="text-xs text-neutral-400 mt-0.5">Couch stretch, glute bridge, dead bug, pigeon, cat-cow</div>
          </div>
          <button onClick={() => setHomeRoutine(!homeRoutine)}
            className={`w-12 h-12 rounded-lg border-2 flex items-center justify-center transition ${homeRoutine ? 'bg-lime-500 border-lime-400 text-black' : 'bg-neutral-800 border-neutral-700 text-neutral-500'}`}>
            <Check size={24} />
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4 space-y-3">
        <div className="text-white font-semibold flex items-center gap-2"><Footprints size={18} /> Cardio / Walk Log</div>
        <div>
          <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">ACTIVITY</div>
          <div className="grid grid-cols-4 gap-2">
            {['walking', 'jogging', 'cycling', 'other'].map(a => (
              <button key={a} onClick={() => setActivity(a)}
                className={`py-2 rounded-lg text-xs font-bold tracking-wider transition ${activity === a ? 'bg-white text-black' : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'}`}>
                {a.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">DURATION (min)</div>
            <NumberStepper value={duration} onChange={setDuration} step={5} min={0} />
          </div>
          <div>
            <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">DISTANCE (km)</div>
            <NumberStepper value={distance} onChange={setDistance} step={0.5} min={0} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">STEPS</div>
            <input type="number" value={steps || ''} onChange={(e) => setSteps(+e.target.value || 0)}
              className="w-full bg-neutral-800/60 rounded-lg px-3 py-2 text-white font-mono text-sm border border-neutral-700 focus:border-neutral-500 focus:outline-none" placeholder="0" />
          </div>
          <div>
            <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">AVG HR</div>
            <input type="number" value={avgHr || ''} onChange={(e) => setAvgHr(+e.target.value || 0)}
              className="w-full bg-neutral-800/60 rounded-lg px-3 py-2 text-white font-mono text-sm border border-neutral-700 focus:border-neutral-500 focus:outline-none" placeholder="0" />
          </div>
          <div>
            <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">KCAL</div>
            <input type="number" value={calories || ''} onChange={(e) => setCalories(+e.target.value || 0)}
              className="w-full bg-neutral-800/60 rounded-lg px-3 py-2 text-white font-mono text-sm border border-neutral-700 focus:border-neutral-500 focus:outline-none" placeholder="0" />
          </div>
        </div>
        <div>
          <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">NOTES (optional)</div>
          <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-neutral-800/60 rounded-lg px-3 py-2 text-white text-sm border border-neutral-700 focus:border-neutral-500 focus:outline-none" placeholder="Felt good / windy / etc" />
        </div>
        <button onClick={handleSave}
          className="w-full py-3 rounded-lg bg-lime-500 hover:bg-lime-400 text-black font-bold tracking-wider transition active:scale-95">
          {saved ? '✓ SAVED' : 'SAVE REST DAY LOG'}
        </button>
      </div>
    </div>
  );
}

// ============================================================
// GARMIN MODAL
// ============================================================
function GarminModal({ open, onClose, garminData, onSave }) {
  const [duration, setDuration] = useState(0);
  const [avgHr, setAvgHr] = useState(0);
  const [maxHr, setMaxHr] = useState(0);
  const [calories, setCalories] = useState(0);
  const [recoveryHr, setRecoveryHr] = useState(0);

  useEffect(() => {
    if (open && garminData) {
      setDuration(garminData.duration || 0);
      setAvgHr(garminData.avgHr || 0);
      setMaxHr(garminData.maxHr || 0);
      setCalories(garminData.calories || 0);
      setRecoveryHr(garminData.recoveryHr || 0);
    }
  }, [open, garminData]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-end sm:items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-md w-full p-5 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2"><Heart size={20} className="text-red-400" /><h2 className="text-lg font-bold">Garmin Data</h2></div>
          <button onClick={onClose} className="text-neutral-400"><X size={20} /></button>
        </div>
        <div className="text-xs text-neutral-400 mb-4">Log key numbers from your watch for trend analysis.</div>
        <div className="space-y-3">
          <div>
            <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">DURATION (min)</div>
            <NumberStepper value={duration} onChange={setDuration} step={1} min={0} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">AVG HR</div>
              <NumberStepper value={avgHr} onChange={setAvgHr} step={1} min={0} />
            </div>
            <div>
              <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">MAX HR</div>
              <NumberStepper value={maxHr} onChange={setMaxHr} step={1} min={0} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">CALORIES</div>
              <NumberStepper value={calories} onChange={setCalories} step={10} min={0} />
            </div>
            <div>
              <div className="text-[10px] text-neutral-500 tracking-wider mb-1.5">RECOVERY (hr)</div>
              <NumberStepper value={recoveryHr} onChange={setRecoveryHr} step={1} min={0} />
            </div>
          </div>
        </div>
        <button onClick={() => { onSave({ duration, avgHr, maxHr, calories, recoveryHr }); onClose(); }}
          className="w-full mt-5 py-3 rounded-lg bg-lime-500 hover:bg-lime-400 text-black font-bold tracking-wider transition active:scale-95">SAVE GARMIN DATA</button>
        <button onClick={onClose} className="w-full mt-2 py-2 text-neutral-400 hover:text-neutral-200 text-sm">Skip for now</button>
      </div>
    </div>
  );
}

// ============================================================
// STATS TAB
// ============================================================
function StatsTab() {
  const [data, setData] = useState({ sessions: [], histories: {} });
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const allKeys = await storageList('history:');
    const histories = {};
    for (const k of allKeys) {
      const v = await storageGet(k);
      histories[k.replace('history:', '')] = v || [];
    }
    const sessionKeys = await storageList('session:');
    const sessions = [];
    for (const k of sessionKeys) {
      const v = await storageGet(k);
      if (v) sessions.push(v);
    }
    sessions.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    setData({ sessions, histories });
    setLoading(false);
  }

  if (loading) return <div className="text-center py-12 text-neutral-500">Loading stats...</div>;

  const allExercises = Object.values(PROGRAM).flatMap(d => d.exercises || []);
  const progressionList = allExercises
    .map(ex => ({ exercise: ex, history: data.histories[ex.id] || [] }))
    .filter(p => p.history.length > 0)
    .sort((a, b) => b.history[b.history.length - 1].date.localeCompare(a.history[a.history.length - 1].date));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
          <div className="text-[10px] text-neutral-500 tracking-widest">SESSIONS LOGGED</div>
          <div className="text-3xl font-bold text-white mt-1">{data.sessions.length}</div>
        </div>
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
          <div className="text-[10px] text-neutral-500 tracking-widest">EXERCISES TRACKED</div>
          <div className="text-3xl font-bold text-white mt-1">{progressionList.length}</div>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-800 text-sm font-bold text-white flex items-center gap-2"><BarChart3 size={16} /> Per-Exercise Progression</div>
        {progressionList.length === 0 ? (
          <div className="p-6 text-center text-neutral-500 text-sm">Log some sessions first to see progress.</div>
        ) : (
          <div className="divide-y divide-neutral-800">
            {progressionList.map(({ exercise, history }) => {
              const last5 = history.slice(-5);
              return (
                <div key={exercise.id} className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-mono text-neutral-500 bg-neutral-800 px-1.5 py-0.5 rounded">{exercise.code}</span>
                    <span className="text-white text-sm font-semibold">{exercise.name}</span>
                  </div>
                  <div className="space-y-1.5">
                    {last5.map((h, i) => {
                      const firstSet = h.sets[0];
                      const reps = h.sets.map(s => s?.reps ?? '—').join(',');
                      const efforts = h.sets.map(s => s?.effort?.[0]?.toUpperCase() ?? '—').join('');
                      return (
                        <div key={i} className="flex items-center justify-between text-xs font-mono gap-2">
                          <span className="text-neutral-500 flex-shrink-0">{h.date}</span>
                          <span className="text-neutral-300 truncate flex-1 text-right">{formatWeight(firstSet, exercise.loadType)} × {reps}</span>
                          <span className="text-neutral-500 flex-shrink-0">[{efforts}]</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// EXPORT TAB
// ============================================================
function ExportTab() {
  const [exportText, setExportText] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  async function generateJsonExport() {
    setLoading(true);
    const sessionKeys = await storageList('session:');
    const historyKeys = await storageList('history:');
    const restKeys = await storageList('rest:');
    const data = { sessions: {}, histories: {}, restDays: {}, exportedAt: new Date().toISOString() };
    for (const k of sessionKeys) data.sessions[k] = await storageGet(k);
    for (const k of historyKeys) data.histories[k] = await storageGet(k);
    for (const k of restKeys) data.restDays[k] = await storageGet(k);
    setExportText(JSON.stringify(data, null, 2));
    setLoading(false);
  }

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) { console.error('Clipboard failed:', e); }
  }

  async function generateTextSummary() {
    setLoading(true);
    const sessionKeys = await storageList('session:');
    const restKeys = await storageList('rest:');
    const sessions = [];
    for (const k of sessionKeys) {
      const v = await storageGet(k);
      if (v) sessions.push(v);
    }
    const rests = [];
    for (const k of restKeys) {
      const v = await storageGet(k);
      if (v) rests.push({ key: k, ...v });
    }
    sessions.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    let txt = `SHAYAN — WEEKLY EXPORT (${new Date().toLocaleDateString()})\n${'='.repeat(50)}\n\n`;
    for (const s of sessions) {
      if (!s.exercises) continue;
      txt += `${s.date} (${s.day?.toUpperCase()})\n`;
      const program = PROGRAM[s.day];
      s.exercises.forEach((ex, i) => {
        const def = program?.exercises?.[i];
        if (!def) return;
        const completedSets = (ex.sets || []).filter(set => set);
        if (completedSets.length === 0) return;
        txt += `  ${def.code} ${def.name}: `;
        completedSets.forEach((set, si) => {
          if (si > 0) txt += ', ';
          const w = formatWeight(set, def.loadType);
          txt += `${w}×${set.reps}(${set.effort?.[0]?.toUpperCase() || '?'})`;
        });
        txt += '\n';
        // warmups
        const warmups = (ex.warmups || []).filter(w => w);
        if (warmups.length > 0) {
          txt += `    warm-ups: ${warmups.map(w => `${w.weight}×${w.reps}`).join(', ')}\n`;
        }
      });
      if (s.garmin) {
        txt += `  GARMIN: ${s.garmin.duration}min · avg HR ${s.garmin.avgHr} · max ${s.garmin.maxHr} · ${s.garmin.calories} kcal · recovery ${s.garmin.recoveryHr}hr\n`;
      }
      txt += '\n';
    }
    if (rests.length) {
      txt += `\nREST DAYS:\n${'-'.repeat(50)}\n`;
      rests.forEach(r => {
        const date = r.key.split(':')[1];
        txt += `${date}: ${r.activity}, ${r.duration}min, ${r.steps} steps, avg HR ${r.avgHr}, ${r.calories} kcal · home routine: ${r.homeRoutine ? 'YES' : 'no'}${r.notes ? ` · ${r.notes}` : ''}\n`;
      });
    }
    setExportText(txt);
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
        <div className="text-white font-semibold mb-1">Export for Claude analysis</div>
        <div className="text-xs text-neutral-400 mb-3">Paste the result in our chat — I'll review progression, flag plateaus, suggest tweaks.</div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={generateTextSummary} disabled={loading}
            className="py-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-sm tracking-wider transition active:scale-95">TEXT SUMMARY</button>
          <button onClick={generateJsonExport} disabled={loading}
            className="py-3 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white font-bold text-sm tracking-wider transition active:scale-95">FULL JSON</button>
        </div>
      </div>

      {exportText && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between">
            <span className="text-sm font-bold text-white">Generated export</span>
            <button onClick={copyToClipboard}
              className="px-3 py-1.5 rounded-lg bg-lime-500 hover:bg-lime-400 text-black font-bold text-xs tracking-wider transition active:scale-95 flex items-center gap-1.5">
              {copied ? <><ClipboardCheck size={14} /> COPIED</> : <><Clipboard size={14} /> COPY</>}
            </button>
          </div>
          <pre className="p-4 text-xs text-neutral-300 font-mono whitespace-pre-wrap max-h-96 overflow-y-auto">{exportText}</pre>
        </div>
      )}
    </div>
  );
}

// ============================================================
// SESSION BOTTOM BAR
// ============================================================
function SessionBottomBar({ session, programDay, onMarkComplete }) {
  if (!session || !programDay || programDay.isRest) return null;
  const totalSets = session.exercises.reduce((sum, ex) => sum + (ex.sets?.filter(s => s).length || 0), 0);
  const targetSets = programDay.exercises.reduce((sum, ex) => sum + ex.sets, 0);
  const duration = session.startTime ? Math.floor((Date.now() - session.startTime) / 60000) : 0;
  const pct = targetSets > 0 ? Math.round((totalSets / targetSets) * 100) : 0;
  const allDone = totalSets === targetSets && targetSets > 0;

  return (
    <div className="fixed bottom-14 left-0 right-0 bg-neutral-950/95 backdrop-blur border-t border-neutral-800 px-4 py-2.5 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="flex gap-3 text-xs">
          <div>
            <div className="text-[9px] text-neutral-500 tracking-widest">SETS</div>
            <div className="font-mono text-white text-base">{totalSets}<span className="text-neutral-600">/{targetSets}</span></div>
          </div>
          <div>
            <div className="text-[9px] text-neutral-500 tracking-widest">TIME</div>
            <div className="font-mono text-white text-base">{duration}<span className="text-neutral-600 text-xs">min</span></div>
          </div>
        </div>
        <div className="flex-1">
          <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
            <div className="h-full bg-lime-500 transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
        {allDone ? (
          <button onClick={onMarkComplete} className="px-3 py-1.5 rounded-lg bg-lime-500 text-black font-bold text-xs tracking-wider hover:bg-lime-400 active:scale-95 transition">ADD GARMIN</button>
        ) : (
          <div className="text-lime-400 font-mono font-bold text-sm">{pct}%</div>
        )}
      </div>
    </div>
  );
}

function DayPicker({ day, onChange }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-1 px-1">
      {DAY_ORDER.map(d => {
        const meta = PROGRAM[d];
        const active = day === d;
        return (
          <button key={d} onClick={() => onChange(d)}
            className={`flex-shrink-0 px-3 py-2 rounded-lg text-xs font-bold tracking-wider transition ${active ? 'bg-white text-black' : meta.isRest ? 'bg-neutral-900 text-neutral-600 border border-neutral-800' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}>
            {meta.code}
          </button>
        );
      })}
    </div>
  );
}

function EffortInfoModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/80 flex items-end sm:items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl max-w-md w-full p-5 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">How effort works</h2>
          <button onClick={onClose} className="text-neutral-400"><X size={20} /></button>
        </div>
        <div className="text-xs text-neutral-400 mb-4">After the last rep, ask: <span className="text-white font-semibold">"Could I have done another clean rep?"</span></div>
        <div className="space-y-3 mb-5">
          {EFFORT_LEVELS.map(e => (
            <div key={e.id} className="flex gap-3">
              <div className={`w-14 h-14 rounded-lg ${e.bg} flex flex-col items-center justify-center flex-shrink-0`}>
                <div className="text-white text-xs font-bold">{e.label}</div>
              </div>
              <div className="flex-1">
                <div className="font-semibold text-white text-sm">{e.sub}</div>
                <div className="text-xs text-neutral-400 mt-0.5">
                  {e.id === 'easy' && 'Too light. Log honestly — app suggests heavier next time.'}
                  {e.id === 'good' && '✓ Target zone. Most sets should land here.'}
                  {e.id === 'limit' && 'Max for that weight. OK on last set of an exercise.'}
                  {e.id === 'failed' && 'Missed rep or form broke. Reduce next time.'}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-neutral-800 pt-4">
          <div className="text-xs font-bold text-white tracking-wider mb-3">EXAMPLES (target 8-10 reps)</div>
          <div className="space-y-2 text-xs">
            <div className="flex gap-2"><span className="text-lime-400 font-bold w-12">GOOD</span><span className="text-neutral-300">Did 10, could have done 1 more</span></div>
            <div className="flex gap-2"><span className="text-amber-400 font-bold w-12">LIMIT</span><span className="text-neutral-300">Did 10, zero more possible</span></div>
            <div className="flex gap-2"><span className="text-amber-400 font-bold w-12">LIMIT</span><span className="text-neutral-300">Did 8, couldn't grind a 9th</span></div>
            <div className="flex gap-2"><span className="text-blue-400 font-bold w-12">EASY</span><span className="text-neutral-300">Did 10, had 3-4 more in tank</span></div>
            <div className="flex gap-2"><span className="text-red-400 font-bold w-12">FAIL</span><span className="text-neutral-300">Did 6, missed rep 7 or form broke</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// MAIN APP
// ============================================================
export default function WorkoutTracker() {
  const [tab, setTab] = useState('train');
  const [day, setDay] = useState(getCurrentDay());
  const [session, setSession] = useState(null);
  const [restLog, setRestLog] = useState(null);
  const [histories, setHistories] = useState({});
  const [loading, setLoading] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  const [showGarmin, setShowGarmin] = useState(false);

  const programDay = PROGRAM[day];
  const sessionKey = `session:${isoDate()}:${day}`;
  const restKey = `rest:${isoDate()}:${day}`;

  useEffect(() => { if (tab === 'train') loadDayData(); }, [day, tab]);

  async function loadDayData() {
    setLoading(true);
    if (programDay.isRest) {
      const rl = await storageGet(restKey);
      setRestLog(rl);
    } else {
      const existing = await storageGet(sessionKey);
      let s = existing;
      if (!s) {
        s = {
          date: isoDate(),
          day,
          startTime: Date.now(),
          exercises: programDay.exercises.map(ex => ({ id: ex.id, loadType: ex.loadType, warmups: [null, null, null], sets: Array(ex.sets).fill(null) })),
          garmin: null,
        };
        await storageSet(sessionKey, s);
      } else {
        s.exercises = s.exercises.map(ex => ({ ...ex, warmups: ex.warmups || [null, null, null] }));
      }
      setSession(s);

      const hists = {};
      for (const ex of programDay.exercises) {
        const h = await storageGet(`history:${ex.id}`);
        hists[ex.id] = h || [];
      }
      setHistories(hists);
    }
    setLoading(false);
  }

  const handleSetSave = useCallback(async (exIdx, setIdx, setData) => {
    const newSession = { ...session, exercises: session.exercises.map((ex, i) => i === exIdx ? { ...ex, sets: ex.sets.map((s, si) => si === setIdx ? setData : s) } : ex) };
    setSession(newSession);
    await storageSet(sessionKey, newSession);

    const exId = programDay.exercises[exIdx].id;
    const allFilled = newSession.exercises[exIdx].sets.every(s => s);
    if (allFilled) {
      const existing = histories[exId] || [];
      const today = isoDate();
      const filtered = existing.filter(h => h.date !== today);
      const updated = [...filtered, { date: today, loadType: programDay.exercises[exIdx].loadType, sets: newSession.exercises[exIdx].sets }].slice(-10);
      await storageSet(`history:${exId}`, updated);
      setHistories({ ...histories, [exId]: updated });
    }
  }, [session, histories, programDay, sessionKey]);

  const handleWarmupSave = useCallback(async (exIdx, warmupIdx, data) => {
    const newSession = { ...session, exercises: session.exercises.map((ex, i) => i === exIdx ? { ...ex, warmups: ex.warmups.map((w, wi) => wi === warmupIdx ? data : w) } : ex) };
    setSession(newSession);
    await storageSet(sessionKey, newSession);
  }, [session, sessionKey]);

  const handleGarminSave = useCallback(async (data) => {
    const newSession = { ...session, garmin: data };
    setSession(newSession);
    await storageSet(sessionKey, newSession);
  }, [session, sessionKey]);

  const handleRestSave = useCallback(async (data) => {
    await storageSet(restKey, data);
    setRestLog(data);
  }, [restKey]);

  return (
    <div className="min-h-screen bg-neutral-950 text-white pb-32">
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[10px] font-mono text-neutral-500 tracking-widest">SHAYAN · BEACH BODY CUT v3</div>
            {tab === 'train' ? (
              <div className="flex items-baseline gap-3 mt-1">
                <h1 className="text-3xl font-black tracking-tight text-white">{programDay.label}</h1>
                {!programDay.isRest && <span className="text-neutral-500 text-sm">{programDay.title}</span>}
              </div>
            ) : (
              <h1 className="text-3xl font-black tracking-tight text-white mt-1">{tab.toUpperCase()}</h1>
            )}
          </div>
          {tab === 'train' && (
            <button onClick={() => setShowInfo(true)} className="w-10 h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 flex items-center justify-center text-neutral-400">
              <Info size={18} />
            </button>
          )}
        </div>

        {tab === 'train' && (
          <>
            <DayPicker day={day} onChange={setDay} />
            <div className="text-xs text-neutral-500 mt-3 mb-4 flex items-center gap-1.5">
              <Calendar size={12} />{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </div>

            {loading ? <div className="text-center py-12 text-neutral-500">Loading...</div> : programDay.isRest ? (
              <RestDayScreen restLog={restLog} onSaveRest={handleRestSave} />
            ) : (
              <div className="space-y-3">
                {programDay.exercises.map((ex, i) => (
                  <ExerciseCard key={ex.id} exercise={ex} idx={i}
                    sessionData={session?.exercises[i]} history={histories[ex.id] || []}
                    onSetSave={(setIdx, data) => handleSetSave(i, setIdx, data)}
                    onWarmupSave={(wi, data) => handleWarmupSave(i, wi, data)} />
                ))}
                {session?.garmin && (
                  <div className="rounded-xl border border-red-700/40 bg-red-950/20 p-4">
                    <div className="flex items-center gap-2 text-red-300 text-sm font-bold mb-2"><Heart size={16} /> Garmin logged</div>
                    <div className="text-xs text-neutral-300 font-mono">{session.garmin.duration}min · avg HR {session.garmin.avgHr} · max {session.garmin.maxHr} · {session.garmin.calories} kcal · recovery {session.garmin.recoveryHr}hr</div>
                    <button onClick={() => setShowGarmin(true)} className="text-xs text-neutral-400 hover:text-white mt-2">edit</button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'stats' && <StatsTab />}
        {tab === 'export' && <ExportTab />}
      </div>

      {tab === 'train' && !programDay.isRest && !loading && (
        <SessionBottomBar session={session} programDay={programDay} onMarkComplete={() => setShowGarmin(true)} />
      )}

      <div className="fixed bottom-0 left-0 right-0 bg-neutral-950 border-t border-neutral-800 z-40">
        <div className="max-w-2xl mx-auto grid grid-cols-3">
          {[{ id: 'train', label: 'Train', icon: Activity }, { id: 'stats', label: 'Stats', icon: BarChart3 }, { id: 'export', label: 'Export', icon: Download }].map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`py-3 flex flex-col items-center gap-1 transition ${active ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'}`}>
                <Icon size={20} />
                <span className="text-[10px] font-bold tracking-wider">{t.label.toUpperCase()}</span>
              </button>
            );
          })}
        </div>
      </div>

      <EffortInfoModal open={showInfo} onClose={() => setShowInfo(false)} />
      <GarminModal open={showGarmin} onClose={() => setShowGarmin(false)} garminData={session?.garmin} onSave={handleGarminSave} />
    </div>
  );
}
