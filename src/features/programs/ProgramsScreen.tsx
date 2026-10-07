// Programs: import (v7 file or paste), list, set active, export, delete, detail.
import { useState } from 'react';
import { deleteProgram, getState, importProgram, setActiveProgram, setTab, useStore } from '@/data/store';
import { ImportError, programToJSON } from '@/data/import/programImport';
import type { Program } from '@/domain/types';
import { DAY_ORDER } from '@/domain/types';
import { downloadText, pickTextFile } from '@/ui/files';
import { Icon } from '@/ui/Icon';
import { Sheet, ConfirmButton } from '@/ui/Sheet';
import { toast } from '@/ui/toastBus';
import { ProgramDetail } from './ProgramDetail';

export function ProgramsScreen() {
  const s = useStore();
  // First run (ADR-25): with no program yet, the import sheet is already open.
  const [importOpen, setImportOpen] = useState(() => getState().programs.length === 0);
  const [detail, setDetail] = useState<Program | null>(null);
  const live = detail ? s.programs.find(p => p.id === detail.id) ?? null : null;

  if (live) return <ProgramDetail program={live} onBack={() => setDetail(null)} />;

  const sorted = s.programs.slice().sort((a, b) => Number(b.active) - Number(a.active) || b.importedAt - a.importedAt);

  return (
    <div className="col gap-3">
      <div className="row between">
        <h1 className="hdr-title">Programs</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setImportOpen(true)}><Icon name="upload" size={16} /> Import</button>
      </div>

      {sorted.length === 0 ? (
        <div className="card empty">
          <b style={{ color: 'var(--text)' }}>Welcome to Trainloop.</b><br />Start by importing your coach's program JSON (v7 or v8). It becomes your active program and the Train tab opens on today's day.
          <div style={{ marginTop: 14 }}><button className="btn btn-primary" onClick={() => setImportOpen(true)}>Import program JSON</button></div>
        </div>
      ) : (
        <div className="col gap-2">
          {sorted.map(p => <ProgramRow key={p.id} program={p} onOpen={() => setDetail(p)} />)}
        </div>
      )}

      <ImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}

function countExercises(p: Program): number {
  return Object.values(p.days).reduce((n, d) => n + (d?.exercises.length ?? 0), 0);
}

function ProgramRow({ program: p, onOpen }: { program: Program; onOpen: () => void }) {
  const days = DAY_ORDER.filter(d => p.days[d]);
  return (
    <button className="card card-pad col gap-2" style={{ textAlign: 'left', width: '100%', borderColor: p.active ? 'rgba(var(--accent-rgb), 0.45)' : undefined }} onClick={onOpen}>
      <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
        <span className="ex-name truncate" style={{ flex: 1, minWidth: 0 }}>{p.name}</span>
        {p.active && <span className="chip chip-accent">Active</span>}
        <span className="chip chip-neutral">v{p.formatVersion}</span>
        {p.source === 'recovered-v1' && <span className="chip chip-info">from v1</span>}
      </div>
      {p.description && <div className="small dim" style={{ lineHeight: 1.4 }}>{p.description}</div>}
      <div className="tiny faint">{days.length} training days · {countExercises(p)} exercises · {days.map(d => p.days[d]!.label).join(' · ')}</div>
    </button>
  );
}

function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [firstImport, setFirstImport] = useState(false);
  // The very first program goes straight to Train once the sheet is dismissed.
  const done = (wasFirst: boolean) => { setText(''); onClose(); if (wasFirst) setTab('train'); };

  const run = async (json: string, label: string) => {
    setBusy(true); setProblems([]); setWarnings([]);
    const wasFirst = getState().programs.length === 0;
    try {
      const r = await importProgram(json);
      toast(wasFirst ? `${r.program.name} imported and active` : `Imported ${r.program.name}`);
      setFirstImport(wasFirst);
      if (r.warnings.length) setWarnings(r.warnings);
      else done(wasFirst);
    } catch (e) {
      if (e instanceof ImportError) setProblems(e.problems);
      else setProblems([`${label}: ${(e as Error).message}`]);
    } finally { setBusy(false); }
  };

  return (
    <Sheet open={open} onClose={() => { onClose(); setProblems([]); setWarnings([]); }} title="Import program">
      <div className="col gap-3">
        <div className="tiny faint" style={{ lineHeight: 1.45 }}>
          Accepts the coach's v7 JSON unchanged (and v8). Days are lowercase weekdays, missing days are rest, <span className="mono">SS-A</span>/<span className="mono">SS-B</span> name prefixes pair supersets, <span className="mono">notes</span> or <span className="mono">note</span> both work.
        </div>
        <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void pickTextFile().then(f => f && run(f.text, f.name))}><Icon name="upload" size={18} /> Choose JSON file…</button>
        <div className="label" style={{ marginBottom: 0 }}>…or paste the JSON</div>
        <textarea className="text-input" value={text} onChange={e => setText(e.target.value)} placeholder='{"name":"5-DAY UL+DELTS v7","days":{"saturday":{…}}}' />
        {text.trim() && <button className="btn btn-dark btn-block" disabled={busy} onClick={() => void run(text, 'pasted text')}>Validate + import</button>}
        {problems.length > 0 && (
          <div className="banner banner-danger col gap-1">
            <b>Not imported — {problems.length} problem{problems.length === 1 ? '' : 's'}</b>
            {problems.map((p, i) => <div key={i} className="tiny mono">• {p}</div>)}
          </div>
        )}
        {warnings.length > 0 && (
          <div className="banner banner-warning col gap-1">
            <b>Imported with {warnings.length} warning{warnings.length === 1 ? '' : 's'}</b>
            {warnings.map((w, i) => <div key={i} className="tiny">• {w}</div>)}
            <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', marginTop: 4 }} onClick={() => { setWarnings([]); done(firstImport); }}>{firstImport ? 'OK — go to Train' : 'OK'}</button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function ProgramActions({ program: p, onDeleted }: { program: Program; onDeleted: () => void }) {
  const s = useStore();
  const usedBy = s.sessions.filter(x => x.programId === p.id).length;
  return (
    <div className="col gap-2">
      {!p.active && <button className="btn btn-primary btn-block" onClick={() => { void setActiveProgram(p.id); toast(`${p.name} is now active`); }}><Icon name="check" size={18} /> Set as active program</button>}
      <button className="btn btn-dark btn-block" onClick={() => { downloadText(`${p.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.json`, programToJSON(p)); toast('Program exported (v8)'); }}><Icon name="download" size={18} /> Export JSON</button>
      <div className="tiny faint">{usedBy} logged session{usedBy === 1 ? '' : 's'} reference this program. Sessions keep their own copy of every exercise, so deleting a program never touches history.</div>
      <ConfirmButton className="btn btn-danger btn-block" label="Delete program" confirmLabel="Tap again to delete" icon="x"
        onConfirm={() => { void deleteProgram(p.id); toast('Program deleted'); onDeleted(); }} />
    </div>
  );
}
