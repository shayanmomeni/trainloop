import { useEffect, useState } from 'react';
import { deleteV1, openMigration, resetApp, updateSettings, useStore, v1RawJSON } from '@/data/store';
import { readV1Blob } from '@/data/repo';
import type { ThemeChoice } from '@/domain/types';
import { downloadText, stamp } from '@/ui/files';
import { Sheet } from '@/ui/Sheet';
import { TypedConfirm } from '@/ui/TypedConfirm';
import { toast } from '@/ui/toastBus';
import { BackupSection } from './BackupSection';
import { IncrementsSection } from './IncrementsSection';
import { TrainingSection } from './TrainingSection';
import { FEATURES } from '@/app/firstRun';
import { SecuritySection } from './SecuritySection';

export function SettingsScreen() {
  const s = useStore();
  const [v1, setV1] = useState<{ from: string; bytes: number } | null>(null);
  const [danger, setDanger] = useState<null | 'reset' | 'deleteV1'>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { void readV1Blob().then(b => setV1(b ? { from: b.from, bytes: b.bytes } : null)); }, [s.meta, s.v1]);

  return (
    <div className="col gap-3">
      <h1 className="hdr-title">Settings</h1>

      <div className="card card-pad">
        <div className="setting-row">
          <div><div className="t">Theme</div><div className="d">Dark (Slate) is the default. Light (Chalk) for bright halls.</div></div>
          <div className="seg" role="radiogroup" aria-label="Theme">
            {(['slate', 'chalk', 'system'] as ThemeChoice[]).map(t => (
              <button key={t} className={s.settings.theme === t ? 'active' : ''} onClick={() => void updateSettings({ theme: t })} role="radio" aria-checked={s.settings.theme === t}>
                {t === 'slate' ? 'Dark' : t === 'chalk' ? 'Light' : 'Auto'}
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <div><div className="t">Units</div><div className="d">Kilograms everywhere. Plate loads are per side, dumbbells per hand.</div></div>
          <span className="chip chip-neutral">kg</span>
        </div>
      </div>

      <TrainingSection />

      <IncrementsSection />

      <BackupSection />

      <SecuritySection />

      {v1 && (
        <div className="card card-pad col gap-2">
          <h3>v1 data</h3>
          <div className="tiny faint">
            The old v1 app's data is still stored on this phone ({(v1.bytes / 1024).toFixed(0)} KB in {v1.from}).
            {FEATURES.v1Migration
              ? (s.meta?.migratedFromV1At ? ` Migrated on ${new Date(s.meta.migratedFromV1At).toLocaleDateString('en-GB')}.` : ' Not migrated yet.')
              : ' v2 does not read it. You can download it as a file or delete it below.'}
          </div>
          <div className="row gap-2">
            <button className="btn btn-dark btn-sm" onClick={() => void v1RawJSON().then(raw => { if (raw) { downloadText(`trainloop-v1-backup-${stamp()}.json`, raw); toast('v1 backup downloaded'); } })}>Download v1 backup</button>
            {FEATURES.v1Migration && <button className="btn btn-ghost btn-sm" onClick={() => void openMigration()}>Open migration</button>}
          </div>
        </div>
      )}

      <div className="card card-pad col gap-2" style={{ borderColor: 'rgba(var(--danger-rgb), 0.4)' }}>
        <h3 style={{ color: 'var(--danger)' }}>Danger zone</h3>
        <div className="tiny faint">Both actions ask you to type a word. Neither can be undone. Download a backup first.</div>
        {v1 && <button className="btn btn-danger btn-block" onClick={() => setDanger('deleteV1')}>Delete v1 data from this phone</button>}
        <button className="btn btn-danger btn-block" onClick={() => setDanger('reset')}>Reset app (erase all v2 data)</button>
      </div>

      <div className="tiny faint" style={{ textAlign: 'center', padding: '8px 0' }}>Trainloop v2 · build {__BUILD_STAMP__}</div>

      <Sheet open={danger === 'reset'} onClose={() => setDanger(null)} title="Reset app">
        <TypedConfirm word="RESET" label="Erase all v2 data" busy={busy}
          description={`Deletes ${s.sessions.length} sessions, ${s.programs.length} programs, ${s.bodyweight.length} bodyweight entries and your settings. v1 data (if any) is not touched.`}
          onConfirm={async () => { setBusy(true); try { await resetApp(); toast('App reset'); setDanger(null); } finally { setBusy(false); } }} />
      </Sheet>
      <Sheet open={danger === 'deleteV1'} onClose={() => setDanger(null)} title="Delete v1 data">
        <TypedConfirm word="DELETE" label="Delete v1 data" busy={busy}
          description="Removes the old v1 blob from IndexedDB, localStorage and sessionStorage on this phone. Your v2 data is not affected. Make sure the v1 backup is downloaded first."
          onConfirm={async () => { setBusy(true); try { await deleteV1(); toast('v1 data deleted'); setDanger(null); } finally { setBusy(false); } }} />
      </Sheet>
    </div>
  );
}
