// Default load increments + target RIR (slice 5 wiring; UI lives in Settings).
import { updateSettings, useStore } from '@/data/store';
import { Stepper } from '@/ui/Stepper';

export function IncrementsSection() {
  const s = useStore();
  const inc = s.settings.increments;
  return (
    <div className="card card-pad col gap-3">
      <h3>Progression defaults</h3>
      <div className="tiny faint">Smallest load step per equipment type. Used by the suggestion engine and the warm-up ramp. A program can override these per exercise (v8 <span className="mono">increment</span>).</div>
      <div className="grid-3">
        <div><div className="label">Stack · kg</div><Stepper value={inc.stack} step={0.5} min={0.5} decimals={2} onChange={v => void updateSettings({ increments: { ...inc, stack: v } })} compact /></div>
        <div><div className="label">Plate · kg/side</div><Stepper value={inc.plate} step={0.25} min={0.25} decimals={2} onChange={v => void updateSettings({ increments: { ...inc, plate: v } })} compact /></div>
        <div><div className="label">Dumbbell · kg</div><Stepper value={inc.dumbbell} step={0.5} min={0.5} decimals={2} onChange={v => void updateSettings({ increments: { ...inc, dumbbell: v } })} compact /></div>
      </div>
      <div className="setting-row" style={{ borderTop: '1px solid var(--border)' }}>
        <div><div className="t">Target RIR</div><div className="d">Sets must hit the top of the range at or under this RIR to earn a load increase.</div></div>
        <div style={{ width: 130 }}><Stepper value={s.settings.targetRir} step={1} min={0} max={4} decimals={0} onChange={v => void updateSettings({ targetRir: v })} compact /></div>
      </div>
    </div>
  );
}
