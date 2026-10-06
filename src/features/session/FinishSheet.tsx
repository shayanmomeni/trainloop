import { useEffect, useState } from 'react';
import type { Session, SessionNotes, WatchData } from '@/domain/types';
import { formatLoad } from '@/domain/progression';
import { Sheet } from '@/ui/Sheet';
import { Stepper } from '@/ui/Stepper';
import { Icon } from '@/ui/Icon';
import { durationMin, type Summary } from './sessionLogic';

export function FinishSheet({ open, session, onClose, onFinish }: {
  open: boolean; session: Session; onClose: () => void; onFinish: (notes: SessionNotes, watch: WatchData | undefined, durationMinutes: number) => void;
}) {
  const [text, setText] = useState('');
  const [pain, setPain] = useState('');
  const [sleep, setSleep] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [dur, setDur] = useState(0);
  const [watchOpen, setWatchOpen] = useState(false);
  const [avgHr, setAvgHr] = useState(0);
  const [maxHr, setMaxHr] = useState(0);
  const [kcal, setKcal] = useState(0);

  useEffect(() => {
    if (!open) return;
    setText(session.notes.text); setPain(session.notes.pain);
    setSleep(session.notes.sleep ?? 0); setEnergy(session.notes.energy ?? 0);
    setDur(session.watch?.durationMin ?? durationMin(session, Date.now()));
    setAvgHr(session.watch?.avgHr ?? 0); setMaxHr(session.watch?.maxHr ?? 0); setKcal(session.watch?.calories ?? 0);
    setWatchOpen(!!session.watch);
  }, [open, session]);

  const submit = () => {
    const watch: WatchData = { durationMin: dur, ...(avgHr ? { avgHr } : {}), ...(maxHr ? { maxHr } : {}), ...(kcal ? { calories: kcal } : {}) };
    onFinish({ text: text.trim(), pain: pain.trim(), sleep: sleep || null, energy: energy || null }, watch, dur);
  };

  return (
    <Sheet open={open} onClose={onClose} title={session.finishedAt ? 'Edit session notes' : 'Finish workout'}>
      <div className="col gap-3">
        <div className="grid-2">
          <div><div className="label">Duration · min</div><Stepper value={dur} onChange={setDur} step={1} coarseStep={5} min={0} decimals={0} compact /></div>
          <div><div className="label">Energy · 1–10</div><Stepper value={energy} onChange={setEnergy} step={1} min={0} max={10} decimals={0} compact /></div>
        </div>
        <div><div className="label">Sleep last night · hours</div><Stepper value={sleep} onChange={setSleep} step={0.5} min={0} max={14} decimals={1} compact /></div>
        <div><div className="label">Pain / niggles (empty = none)</div><input className="text-input" value={pain} onChange={e => setPain(e.target.value)} placeholder="e.g. lower back tight on leg press" /></div>
        <div><div className="label">Notes for the coach</div><input className="text-input" value={text} onChange={e => setText(e.target.value)} placeholder="felt strong / rushed / gym crowded…" /></div>
        <button className="small-link" style={{ alignSelf: 'flex-start' }} onClick={() => setWatchOpen(v => !v)}>{watchOpen ? '− Watch data' : '+ Watch data (optional)'}</button>
        {watchOpen && (
          <div className="grid-3">
            <div><div className="label">Avg HR</div><Stepper value={avgHr} onChange={setAvgHr} step={1} coarseStep={10} min={0} decimals={0} compact /></div>
            <div><div className="label">Max HR</div><Stepper value={maxHr} onChange={setMaxHr} step={1} coarseStep={10} min={0} decimals={0} compact /></div>
            <div><div className="label">kcal</div><Stepper value={kcal} onChange={setKcal} step={10} coarseStep={50} min={0} decimals={0} compact /></div>
          </div>
        )}
        <button className="btn btn-primary btn-block" onClick={submit}><Icon name="check" size={18} /> {session.finishedAt ? 'Save notes' : 'Finish workout'}</button>
      </div>
    </Sheet>
  );
}

export function SummaryCard({ session, summary, onEditNotes, onReopen }: { session: Session; summary: Summary; onEditNotes: () => void; onReopen: () => void }) {
  return (
    <div className="card card-pad col gap-2" style={{ borderColor: 'rgba(var(--accent-rgb), 0.45)' }}>
      <div className="row gap-2"><Icon name="check" size={18} color="var(--accent)" /><h3>Workout logged</h3><span className="tiny faint" style={{ marginLeft: 'auto' }}>{session.watch?.durationMin ?? summary.durationMin} min</span></div>
      <div className="grid-3">
        <div className="stat-card"><div className="stat-eyebrow">Sets</div><div className="stat-val">{summary.totalSets}</div></div>
        <div className="stat-card"><div className="stat-eyebrow">PRs</div><div className="stat-val" style={{ color: summary.prs.length ? 'var(--success)' : undefined }}>{summary.prs.length}</div></div>
        <div className="stat-card"><div className="stat-eyebrow">Progressed</div><div className="stat-val" style={{ color: summary.progressed.length ? 'var(--accent)' : undefined }}>{summary.progressed.length}</div></div>
      </div>
      {summary.prs.length > 0 && <div className="small"><b style={{ color: 'var(--success)' }}>PRs:</b> {summary.prs.map(p => `${p.name} (${p.kind === 'reps' ? `${p.set.reps} reps` : p.kind === 'load' ? `${p.set.load} kg` : 'est. 1RM'})`).join(' · ')}</div>}
      {summary.progressed.length > 0 && (
        <div className="small col gap-1">
          <b style={{ color: 'var(--accent)' }}>Next time, go up:</b>
          {summary.progressed.map(p => <div key={p.name}>↑ {p.name}{p.nextLoad != null && p.nextLoad > 0 ? ` → ${formatLoad(p.nextLoad, 'stack').replace(' kg', ' kg')}` : ''}</div>)}
        </div>
      )}
      {(summary.skipped.length > 0 || summary.swapped.length > 0 || summary.added.length > 0) && (
        <div className="tiny faint">
          {summary.skipped.length > 0 && <>Skipped: {summary.skipped.join(', ')}. </>}
          {summary.swapped.map(s => `${s.from} → ${s.to}`).join(', ')}{summary.swapped.length > 0 && '. '}
          {summary.added.length > 0 && <>Added: {summary.added.join(', ')}.</>}
        </div>
      )}
      {(session.notes.text || session.notes.pain) && <div className="tiny dim" style={{ fontStyle: 'italic' }}>{session.notes.pain && <>⚠ {session.notes.pain} · </>}{session.notes.text}</div>}
      <div className="row gap-2">
        <button className="btn btn-ghost btn-sm" onClick={onEditNotes}><Icon name="edit" size={14} /> Notes</button>
        <button className="btn btn-ghost btn-sm" onClick={onReopen}><Icon name="undo" size={14} /> Reopen</button>
      </div>
    </div>
  );
}
