// Optional PIN lock (ADR-17): off by default. Asked once per app launch
// (sessionStorage flag), so a reload mid-session doesn't re-prompt.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/data/store';

const UNLOCK_KEY = 'tl-unlocked';

export function isUnlocked(pin: string | null): boolean {
  if (!pin) return true;
  try { return sessionStorage.getItem(UNLOCK_KEY) === pin; } catch { return false; }
}

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const s = useStore();
  const [value, setValue] = useState('');
  const [err, setErr] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = window.setTimeout(() => ref.current?.focus(), 60); return () => window.clearTimeout(t); }, []);

  const submit = () => {
    if (value === s.settings.pin) {
      try { sessionStorage.setItem(UNLOCK_KEY, value); } catch { /* ignore */ }
      onUnlock();
    } else { setErr(true); setValue(''); window.setTimeout(() => setErr(false), 1200); }
  };

  return (
    <div className="gate">
      <form className="card card-pad col gap-3" style={{ width: '100%', maxWidth: 360 }} onSubmit={e => { e.preventDefault(); submit(); }}>
        <div style={{ textAlign: 'center' }}>
          <div className="eyebrow">Trainloop</div>
          <h2 style={{ fontSize: 28 }}>Enter PIN</h2>
        </div>
        <input ref={ref} className="text-input mono" type="password" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={value}
          onChange={e => setValue(e.target.value.replace(/\D/g, '').slice(0, 8))} style={{ textAlign: 'center', fontSize: 24, letterSpacing: '0.4em', minHeight: 56 }} aria-label="PIN" />
        <div className="tiny" style={{ color: 'var(--danger)', textAlign: 'center', minHeight: 16 }}>{err ? 'Wrong PIN' : ''}</div>
        <button type="submit" className="btn btn-primary btn-block" disabled={value.length < 4}>Unlock</button>
      </form>
    </div>
  );
}
