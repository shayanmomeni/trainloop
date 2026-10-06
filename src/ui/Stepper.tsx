// Number stepper (§2.2): −/value/+ cluster, long-press repeats with a coarse
// step, tapping the value opens the numeric keypad. Ported from v1 Primitives.
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

const LONG_PRESS_MS = 300;
const REPEAT_MS = 140;

function apply(value: number, dir: number, step: number, min: number, max: number, decimals: number): number {
  const raw = value + dir * step;
  return +Math.min(max, Math.max(min, raw)).toFixed(decimals);
}

export function Stepper({ value, onChange, step = 2.5, coarseStep, min = 0, max = Number.POSITIVE_INFINITY, decimals = 2, compact = false, suffix, ariaLabel }: {
  value: number; onChange: (v: number) => void; step?: number; coarseStep?: number; min?: number; max?: number; decimals?: number; compact?: boolean; suffix?: string; ariaLabel?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const latest = useRef(value);
  useEffect(() => { latest.current = value; }, [value]);
  const pressTimer = useRef<number | null>(null);
  const repeat = useRef<number | null>(null);
  const inCoarse = useRef(false);

  const clear = () => {
    if (pressTimer.current) { window.clearTimeout(pressTimer.current); pressTimer.current = null; }
    if (repeat.current) { window.clearInterval(repeat.current); repeat.current = null; }
  };
  useEffect(() => clear, []);

  const start = (dir: number) => (e: React.PointerEvent) => {
    e.preventDefault();
    clear(); inCoarse.current = false;
    const coarse = coarseStep ?? step * 4;
    pressTimer.current = window.setTimeout(() => {
      inCoarse.current = true;
      const n = apply(latest.current, dir, coarse, min, max, decimals); latest.current = n; onChange(n);
      repeat.current = window.setInterval(() => { const m = apply(latest.current, dir, coarse, min, max, decimals); latest.current = m; onChange(m); }, REPEAT_MS);
    }, LONG_PRESS_MS);
  };
  const end = (dir: number) => () => {
    const was = inCoarse.current; clear(); inCoarse.current = false;
    if (!was) { const n = apply(latest.current, dir, step, min, max, decimals); latest.current = n; onChange(n); }
  };
  const cancel = () => { clear(); inCoarse.current = false; };

  const commit = () => {
    const n = parseFloat(draft.trim().replace(',', '.'));
    if (Number.isFinite(n)) onChange(+Math.min(max, Math.max(min, n)).toFixed(decimals));
    setEditing(false);
  };

  const shown = Number.isInteger(value) ? String(value) : String(+value.toFixed(decimals));
  const h = compact ? 44 : 56;
  const fs = compact ? 17 : 24;
  const btnW = compact ? 40 : 52;

  return (
    <div className="stepper" style={{ height: h }} role="group" aria-label={ariaLabel}>
      <button type="button" className="stepper-btn" style={{ width: btnW }} aria-label="Decrease" onPointerDown={start(-1)} onPointerUp={end(-1)} onPointerLeave={cancel} onPointerCancel={cancel}><Icon name="minus" size={18} /></button>
      {editing ? (
        <input autoFocus type="text" inputMode={decimals > 0 ? 'decimal' : 'numeric'} enterKeyHint="done" className="stepper-val editing" style={{ fontSize: fs }}
          value={draft} onFocus={e => e.target.select()} onChange={e => setDraft(e.target.value)} onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(); } else if (e.key === 'Escape') setEditing(false); }} />
      ) : (
        <button type="button" className="stepper-val" style={{ fontSize: fs }} onClick={() => { setDraft(String(value)); setEditing(true); }} aria-label={`${ariaLabel ?? 'value'} ${shown}, tap to type`}>
          {shown}{suffix && <span style={{ fontSize: 12, color: 'var(--text-faint)', marginLeft: 4, fontWeight: 600 }}>{suffix}</span>}
        </button>
      )}
      <button type="button" className="stepper-btn" style={{ width: btnW }} aria-label="Increase" onPointerDown={start(+1)} onPointerUp={end(+1)} onPointerLeave={cancel} onPointerCancel={cancel}><Icon name="plus" size={18} /></button>
    </div>
  );
}
