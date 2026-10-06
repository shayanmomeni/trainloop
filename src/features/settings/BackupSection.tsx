// Backup = download the full v2 JSON; Restore = replace everything from a file.
import { useState } from 'react';
import { backupJSON, markBackupTaken, restoreBackup, useStore } from '@/data/store';
import { downloadText, pickTextFile, stamp } from '@/ui/files';
import { Sheet } from '@/ui/Sheet';
import { Icon } from '@/ui/Icon';
import { toast } from '@/ui/toastBus';

export function BackupSection() {
  const s = useStore();
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [pending, setPending] = useState<{ name: string; text: string; sessions: number; programs: number } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [paste, setPaste] = useState('');

  const doBackup = async () => {
    downloadText(`trainloop-backup-${stamp()}.json`, backupJSON());
    await markBackupTaken();
    toast('Backup downloaded');
  };

  const inspect = (name: string, text: string) => {
    setErr('');
    try {
      const parsed = JSON.parse(text) as { sessions?: unknown[]; programs?: unknown[]; formatVersion?: unknown };
      if (parsed.formatVersion !== 2) throw new Error(parsed.formatVersion === undefined ? 'Not a Trainloop v2 backup (no formatVersion). A v1 export goes through the migration screen instead.' : `Unsupported formatVersion ${String(parsed.formatVersion)}`);
      setPending({ name, text, sessions: Array.isArray(parsed.sessions) ? parsed.sessions.length : 0, programs: Array.isArray(parsed.programs) ? parsed.programs.length : 0 });
    } catch (e) { setErr((e as Error).message); setPending(null); }
  };

  const doRestore = async () => {
    if (!pending) return;
    setBusy(true); setErr('');
    try {
      const r = await restoreBackup(pending.text);
      toast(`Restored ${r.sessions} sessions · ${r.programs} programs`);
      setRestoreOpen(false); setPending(null); setPaste('');
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  const last = s.meta?.lastBackupAt ? new Date(s.meta.lastBackupAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never';
  const stale = !s.meta?.lastBackupAt || Date.now() - s.meta.lastBackupAt > 7 * 86400000;

  return (
    <div className="card card-pad col gap-3">
      <div className="row between"><h3>Backup</h3><span className={`chip ${stale ? 'chip-warning' : 'chip-neutral'}`}>last: {last}</span></div>
      <div className="tiny faint">Everything — programs, sessions, bodyweight, settings and the carried-over v1 collections — in one JSON file. Keep a copy off the phone (Files / iCloud).</div>
      <button className="btn btn-primary btn-block" onClick={() => void doBackup()}><Icon name="download" size={18} /> Download backup (JSON)</button>
      <button className="btn btn-dark btn-block" onClick={() => { setRestoreOpen(true); setPending(null); setErr(''); }}><Icon name="upload" size={18} /> Restore from backup…</button>
      <div className="tiny faint">Sessions: {s.sessions.length} · Programs: {s.programs.length} · Bodyweight entries: {s.bodyweight.length}</div>

      <Sheet open={restoreOpen} onClose={() => setRestoreOpen(false)} title="Restore from backup">
        <div className="col gap-3">
          <div className="banner banner-warning">Restoring <b>replaces</b> all current v2 data with the file's contents. Download a backup of the current state first if you might want it back.</div>
          <button className="btn btn-dark btn-block" onClick={() => void pickTextFile().then(f => f && inspect(f.name, f.text))}><Icon name="upload" size={18} /> Choose file…</button>
          <div className="label" style={{ marginBottom: 0 }}>…or paste the JSON</div>
          <textarea className="text-input" value={paste} onChange={e => setPaste(e.target.value)} placeholder='{"formatVersion":2,"app":"trainloop",…}' />
          {paste.trim() && !pending && <button className="btn btn-ghost btn-block" onClick={() => inspect('pasted text', paste)}>Check pasted backup</button>}
          {err && <div className="banner banner-danger">✗ {err}</div>}
          {pending && (
            <div className="col gap-2">
              <div className="banner banner-accent">
                <b>{pending.name}</b><br />{pending.sessions} sessions · {pending.programs} programs. This will replace your current {s.sessions.length} sessions and {s.programs.length} programs.
              </div>
              <button className="btn btn-danger-solid btn-block" disabled={busy} onClick={() => void doRestore()}>{busy ? 'Restoring…' : 'Replace everything with this backup'}</button>
            </div>
          )}
        </div>
      </Sheet>
    </div>
  );
}
