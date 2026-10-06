// One sheet for both "swap this exercise" and "add an exercise" (ADR: one-off,
// never edits the program).
import { useEffect, useState } from 'react';
import type { LoadType, MuscleGroup } from '@/domain/types';
import { LOAD_TYPES, MUSCLE_GROUPS } from '@/domain/types';
import { guessMuscles } from '@/domain/muscles';
import { Sheet } from '@/ui/Sheet';
import { Stepper } from '@/ui/Stepper';
import type { CustomDef } from './sessionLogic';

export function SwapSheet({ open, mode, replacing, onClose, onSave }: {
  open: boolean; mode: 'swap' | 'add'; replacing?: { name: string; loadType: LoadType } | null; onClose: () => void; onSave: (def: CustomDef) => void;
}) {
  const [name, setName] = useState('');
  const [loadType, setLoadType] = useState<LoadType>('stack');
  const [muscles, setMuscles] = useState<MuscleGroup[]>([]);
  const [sets, setSets] = useState(3);
  const [repsMin, setRepsMin] = useState(8);
  const [repsMax, setRepsMax] = useState(12);
  const [restSec, setRestSec] = useState(90);
  const [touchedMuscles, setTouchedMuscles] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(''); setLoadType(replacing?.loadType ?? 'stack'); setMuscles([]); setTouchedMuscles(false);
    setSets(3); setRepsMin(8); setRepsMax(12); setRestSec(90);
  }, [open, replacing]);

  const guessed = guessMuscles(name);
  const shownMuscles = touchedMuscles ? muscles : (name.trim() ? guessed : []);
  const toggleMuscle = (m: MuscleGroup) => {
    setTouchedMuscles(true);
    const base = touchedMuscles ? muscles : shownMuscles;
    setMuscles(base.includes(m) ? base.filter(x => x !== m) : [...base, m]);
  };

  const save = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), loadType, muscles: shownMuscles, ...(mode === 'add' ? { sets, repsMin, repsMax: Math.max(repsMin, repsMax), restSec } : {}) });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={mode === 'swap' ? 'Swap exercise' : 'Add exercise'}>
      <div className="col gap-3">
        <div className="tiny faint">{mode === 'swap' ? `One-off replacement for ${replacing?.name ?? 'this exercise'} — same sets, reps and rest. The program is not changed; the report lists it as a swap.` : "Adds an exercise to today's session only. The program is not changed."}</div>
        <div><div className="label">Name</div><input className="text-input" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Smith Incline Press" /></div>
        <div>
          <div className="label">Load type</div>
          <div className="seg" style={{ width: '100%' }}>
            {LOAD_TYPES.map(lt => <button key={lt} className={loadType === lt ? 'active' : ''} style={{ flex: 1 }} onClick={() => setLoadType(lt)}>{lt}</button>)}
          </div>
        </div>
        <div>
          <div className="label">Muscles {!touchedMuscles && name.trim() && <span className="faint">(guessed — tap to change)</span>}</div>
          <div className="row gap-1" style={{ flexWrap: 'wrap' }}>
            {MUSCLE_GROUPS.map(m => <button key={m} className={`pill${shownMuscles.includes(m) ? ' active' : ''}`} style={{ height: 36, padding: '0 12px', fontSize: 12 }} onClick={() => toggleMuscle(m)}>{m}</button>)}
          </div>
        </div>
        {mode === 'add' && (
          <div className="grid-2">
            <div><div className="label">Sets</div><Stepper value={sets} onChange={setSets} step={1} min={1} max={10} decimals={0} compact /></div>
            <div><div className="label">Rest · s</div><Stepper value={restSec} onChange={setRestSec} step={15} coarseStep={60} min={0} max={600} decimals={0} compact /></div>
            <div><div className="label">Reps min</div><Stepper value={repsMin} onChange={setRepsMin} step={1} min={1} max={50} decimals={0} compact /></div>
            <div><div className="label">Reps max</div><Stepper value={repsMax} onChange={setRepsMax} step={1} min={1} max={50} decimals={0} compact /></div>
          </div>
        )}
        <button className="btn btn-primary btn-block" disabled={!name.trim()} onClick={save}>{mode === 'swap' ? 'Swap for this' : 'Add to session'}</button>
      </div>
    </Sheet>
  );
}
