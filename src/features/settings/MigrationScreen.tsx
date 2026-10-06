// v1 → v2 migration screen (ADR-03, ADR-11).
// Order is fixed: 1) download the raw v1 backup, 2) read the dry-run counts,
// 3) tap Apply. The app never applies on its own; "Start fresh" leaves v1
// data untouched and can be migrated later from Settings.
import { useEffect, useState } from 'react';
import { applyMigration, runMigrationDryRun, skipMigration, useStore, v1RawJSON } from '@/data/store';
import { downloadText, stamp } from '@/ui/files';
import { Icon } from '@/ui/Icon';
import { toast } from '@/ui/toastBus';

export function MigrationScreen() {
  const s = useStore();
  const [backedUp, setBackedUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => { if (!s.migrationPlan) void runMigrationDryRun(); }, [s.migrationPlan]);

  const downloadV1 = async () => {
    const raw = await v1RawJSON();
    if (!raw) { setErr('No v1 data could be read.'); return; }
    downloadText(`trainloop-v1-backup-${stamp()}.json`, raw);
    setBackedUp(true);
    toast('v1 backup downloaded');
  };

  const apply = async () => {
    setBusy(true); setErr('');
    try { await applyMigration(); toast('Migrated to v2'); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  const r = s.migrationPlan?.report ?? null;
  const warn = r?.warnings ?? [];

  return (
    <div className="app"><div className="container col gap-3" style={{ paddingTop: 24 }}>
      <div className="eyebrow">Trainloop v2</div>
      <h1 className="hdr-title">Your v1 data is here</h1>
      <div className="dim small" style={{ lineHeight: 1.5 }}>
        Found in {s.v1?.from ?? '…'} ({s.v1 ? (s.v1.bytes / 1024).toFixed(0) : '?'} KB). v2 stores sessions in a new, safer shape. Nothing is written until you tap Apply, and the v1 data stays on the phone afterwards until you delete it from Settings.
      </div>

      <div className="card card-pad col gap-2">
        <div className="row gap-2"><span className="ex-num">1</span><h3>Download the v1 backup</h3></div>
        <div className="tiny faint">The raw v1 blob, exactly as stored. Save it to Files or iCloud.</div>
        <button className="btn btn-primary btn-block" onClick={() => void downloadV1()}><Icon name="download" size={18} /> {backedUp ? 'Download again' : 'Download v1 backup'}</button>
        {backedUp && <div className="tiny" style={{ color: 'var(--success)' }}>✓ Downloaded</div>}
      </div>

      <div className="card card-pad col gap-2">
        <div className="row gap-2"><span className="ex-num">2</span><h3>Dry run</h3></div>
        {!r ? <div className="faint small">Computing…</div> : (
          <>
            <div className="grid-2">
              <Stat k="Sessions" v={`${r.v1.sessionsWithContent} → ${r.v2.sessions}`} sub={`${r.v1.sessionsEmpty} empty dropped`} />
              <Stat k="Working sets" v={`${r.v1.workingSets} → ${r.v2.workingSets}`} sub={r.checks.setsMatch ? 'match ✓' : 'MISMATCH'} bad={!r.checks.setsMatch} />
              <Stat k="Warm-up sets" v={`${r.v1.warmupSets} → ${r.v2.warmupSets}`} />
              <Stat k="Custom exercises" v={String(r.v2.customExercises)} sub={`${r.v1.replacements} swaps · ${r.v1.extras} added`} />
              <Stat k="Bodyweight" v={`${r.v1.measurementsWithWeight} → ${r.v2.bodyweight}`} sub={`${r.v1.photos} photos kept in legacy`} />
              <Stat k="History buckets" v={`${r.checks.historyBucketsMatched}/${r.v1.historyBuckets}`} sub="matched to sessions" bad={r.checks.historyBucketsUnmatched.length > 0} />
            </div>
            <div className="divider" style={{ margin: '4px 0' }} />
            <div className="label">Programs</div>
            {r.v2.programs.map(p => (
              <div key={p.id} className="row between small"><span>{p.name}</span><span className="mono dim">{p.sessions} sessions</span></div>
            ))}
            <div className="tiny faint">Sessions before 8 Jul 2026 link to Beach Body Cut v3, later ones to WAR MODE v4.1 (ADR-03).</div>
            {warn.length > 0 && (
              <div className="banner banner-warning col gap-1">
                <b>{warn.length} warning{warn.length === 1 ? '' : 's'}</b>
                {(showAll ? warn : warn.slice(0, 5)).map((w, i) => <div key={i} className="tiny">• {w}</div>)}
                {warn.length > 5 && <button className="small-link link-accent" onClick={() => setShowAll(v => !v)}>{showAll ? 'Show fewer' : `Show all ${warn.length}`}</button>}
              </div>
            )}
            <details><summary className="small-link">Full dry-run text</summary><pre className="report">{s.migrationReportText}</pre></details>
          </>
        )}
      </div>

      <div className="card card-pad col gap-2">
        <div className="row gap-2"><span className="ex-num">3</span><h3>Apply</h3></div>
        {!backedUp && <div className="tiny faint">Download the backup first (step 1). <button className="small-link link-accent" onClick={() => setBackedUp(true)}>I already have one</button></div>}
        {err && <div className="banner banner-danger">✗ {err}</div>}
        <button className="btn btn-primary btn-block" disabled={!backedUp || !r || busy} onClick={() => void apply()}>{busy ? 'Migrating…' : 'Apply migration'}</button>
        <button className="btn btn-ghost btn-block" onClick={() => void skipMigration()}>Start fresh instead (keeps v1 data in place)</button>
      </div>
    </div></div>
  );
}

function Stat({ k, v, sub, bad }: { k: string; v: string; sub?: string; bad?: boolean }) {
  return (
    <div className="stat-card">
      <div className="stat-eyebrow">{k}</div>
      <div className="stat-val" style={{ fontSize: 18, color: bad ? 'var(--danger)' : undefined }}>{v}</div>
      {sub && <div className="tiny faint">{sub}</div>}
    </div>
  );
}
