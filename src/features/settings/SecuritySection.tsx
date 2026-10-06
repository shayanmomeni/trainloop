import { useState } from 'react';
import { updateSettings, useStore } from '@/data/store';
import { Sheet } from '@/ui/Sheet';
import { toast } from '@/ui/toastBus';

export function SecuritySection() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8);
  const ok = a.length >= 4 && a === b;
  return (
    <div className="card card-pad">
      <h3 style={{ marginBottom: 4 }}>Security</h3>
      <div className="setting-row">
        <div><div className="t">App lock (PIN)</div><div className="d">{s.settings.pin ? 'Asked once per launch. Device lock still applies.' : 'Off. Your phone\'s own lock is the primary protection.'}</div></div>
        {s.settings.pin
          ? <button className="btn btn-ghost btn-sm" onClick={() => { void updateSettings({ pin: null }); try { sessionStorage.removeItem('tl-unlocked'); } catch { /* ignore */ } toast('PIN removed'); }}>Remove</button>
          : <button className="btn btn-dark btn-sm" onClick={() => { setA(''); setB(''); setOpen(true); }}>Set PIN</button>}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Set a PIN">
        <div className="col gap-3">
          <div className="tiny faint">4–8 digits. There is no recovery: if you forget it, the only way back in is clearing Safari's site data for the app (which erases its data) and restoring a backup. Keep backups current.</div>
          <div><div className="label">PIN</div><input className="text-input mono" type="password" inputMode="numeric" value={a} onChange={e => setA(digits(e.target.value))} style={{ letterSpacing: '0.3em', fontSize: 20 }} /></div>
          <div><div className="label">Repeat</div><input className="text-input mono" type="password" inputMode="numeric" value={b} onChange={e => setB(digits(e.target.value))} style={{ letterSpacing: '0.3em', fontSize: 20 }} /></div>
          {b.length > 0 && a !== b && <div className="tiny" style={{ color: 'var(--danger)' }}>PINs don't match</div>}
          <button className="btn btn-primary btn-block" disabled={!ok} onClick={() => { void updateSettings({ pin: a }); try { sessionStorage.setItem('tl-unlocked', a); } catch { /* ignore */ } setOpen(false); toast('PIN set'); }}>Save PIN</button>
        </div>
      </Sheet>
    </div>
  );
}
