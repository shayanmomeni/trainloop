// Per-exercise progression overrides, edited from the card's "why" sheet.
import { useEffect, useState } from 'react';
import { updateExerciseOverrides, useStore } from '@/data/store';
import type { ExerciseSnapshot } from '@/domain/types';
import { Stepper } from '@/ui/Stepper';
import { toast } from '@/ui/toastBus';

export function OverridesPanel({ programId, snapshot }: { programId: string; snapshot: ExerciseSnapshot }) {
  const s = useStore();
  const defaultInc = snapshot.loadType === 'bodyweight' ? 0 : s.settings.increments[snapshot.loadType];
  const [inc, setInc] = useState(snapshot.increment ?? defaultInc);
  const [rir, setRir] = useState(snapshot.targetRir ?? s.settings.targetRir);
  const [twice, setTwice] = useState(!!snapshot.confirmTwice);
  useEffect(() => { setInc(snapshot.increment ?? defaultInc); setRir(snapshot.targetRir ?? s.settings.targetRir); setTwice(!!snapshot.confirmTwice); }, [snapshot, defaultInc, s.settings.targetRir]);

  const inProgram = s.programs.find(p => p.id === programId)?.days && Object.values(s.programs.find(p => p.id === programId)!.days).some(d => d?.exercises.some(e => e.id === snapshot.id));
  if (!inProgram) return <div className="tiny faint">Custom exercise — overrides apply to program exercises only.</div>;

  const save = async () => {
    await updateExerciseOverrides(programId, snapshot.id, {
      increment: snapshot.loadType === 'bodyweight' ? null : (inc === defaultInc ? null : inc),
      targetRir: rir === s.settings.targetRir ? null : rir,
      confirmTwice: twice,
    });
    toast('Saved for this exercise');
  };

  return (
    <div className="col gap-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 4 }}>
      <div className="eyebrow">This exercise only</div>
      <div className="grid-2">
        {snapshot.loadType !== 'bodyweight' && <div><div className="label">Increment · kg</div><Stepper value={inc} onChange={setInc} step={0.25} min={0.25} decimals={2} compact /></div>}
        <div><div className="label">Target RIR</div><Stepper value={rir} onChange={setRir} step={1} min={0} max={4} decimals={0} compact /></div>
      </div>
      <div className="setting-row" style={{ borderTop: 'none', padding: '4px 0' }}>
        <div><div className="t" style={{ fontSize: 14 }}>Confirm twice</div><div className="d">Load goes up only after two qualifying sessions in a row.</div></div>
        <button className={`toggle${twice ? ' on' : ''}`} onClick={() => setTwice(v => !v)} role="switch" aria-checked={twice} aria-label="Confirm twice" />
      </div>
      <button className="btn btn-dark btn-sm" onClick={() => void save()}>Save for this exercise</button>
    </div>
  );
}
