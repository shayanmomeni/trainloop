// Per-exercise history: list → detail with best-set / e1RM / volume chart and session rows.
import { useMemo, useState } from 'react';
import { useStore } from '@/data/store';
import { bestSetSeries, e1rmSeries, exerciseIndex, volumeSeries, type ExerciseIndexEntry } from '@/domain/analytics';
import { formatLoad } from '@/domain/progression';
import { Icon } from '@/ui/Icon';
import { LineChart } from '@/ui/LineChart';
import { fmtSet, rirClass, rirLabel } from '@/features/session/SetEntry';

export function ExercisesScreen() {
  const s = useStore();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const index = useMemo(() => exerciseIndex(s.sessions), [s.sessions]);
  const open = openId ? index.find(e => e.exerciseId === openId) ?? null : null;
  if (open) return <ExerciseDetail entry={open} onBack={() => setOpenId(null)} />;

  const q = query.trim().toLowerCase();
  const rows = q ? index.filter(e => e.name.toLowerCase().includes(q) || e.code.toLowerCase().includes(q) || e.muscles.some(m => m.includes(q))) : index;

  if (index.length === 0) return <div className="card empty">No logged sets yet. History fills in after your first session.</div>;
  return (
    <div className="col gap-2">
      <input className="text-input" placeholder="Search exercise, code or muscle" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="card">
        {rows.map(e => (
          <button key={e.exerciseId} className="list-row" onClick={() => setOpenId(e.exerciseId)}>
            <div className="flex-1">
              <div className="row gap-2"><span className="bold truncate">{e.name}</span>{e.code && <span className="code-tag">{e.code}</span>}</div>
              <div className="tiny faint">{e.sessions} session{e.sessions === 1 ? '' : 's'} · last {e.lastDate} · {e.muscles.join(', ')}</div>
            </div>
            <div className="mono small dim" style={{ textAlign: 'right' }}>{e.bestEver ? fmtSet(e.bestEver, e.loadType) : '—'}</div>
            <Icon name="chevronRight" size={14} />
          </button>
        ))}
        {rows.length === 0 && <div className="empty">Nothing matches "{query}".</div>}
      </div>
    </div>
  );
}

function ExerciseDetail({ entry, onBack }: { entry: ExerciseIndexEntry; onBack: () => void }) {
  const [mode, setMode] = useState<'best' | 'e1rm' | 'volume'>('best');
  const bw = entry.loadType === 'bodyweight';
  const series = mode === 'best' ? bestSetSeries(entry.entries) : mode === 'e1rm' ? e1rmSeries(entry.entries) : volumeSeries(entry.entries);
  const last = entry.entries[entry.entries.length - 1]!;
  const unit = mode === 'volume' ? (bw ? ' reps' : ' kg') : bw ? ' reps' : ' kg';
  return (
    <div className="col gap-3">
      <div className="row gap-2">
        <button className="btn-icon" onClick={onBack} aria-label="Back"><Icon name="chevronLeft" size={18} /></button>
        <div className="flex-1">
          <div className="row gap-2"><h2 className="truncate" style={{ fontSize: 20 }}>{entry.name}</h2>{entry.code && <span className="code-tag">{entry.code}</span>}</div>
          <div className="tiny faint">{entry.muscles.join(', ')} · {entry.loadType}</div>
        </div>
      </div>
      <div className="grid-3">
        <div className="stat-card"><div className="stat-eyebrow">Best ever</div><div className="stat-val" style={{ fontSize: 17 }}>{entry.bestEver ? fmtSet(entry.bestEver, entry.loadType) : '—'}</div></div>
        <div className="stat-card"><div className="stat-eyebrow">Last</div><div className="stat-val" style={{ fontSize: 17 }}>{bw ? `${Math.max(...last.sets.map(x => x.reps))} reps` : formatLoad(Math.max(...last.sets.map(x => x.load)), entry.loadType)}</div><div className="tiny faint">{last.date}</div></div>
        <div className="stat-card"><div className="stat-eyebrow">Sessions</div><div className="stat-val" style={{ fontSize: 17 }}>{entry.sessions}</div></div>
      </div>
      <div className="card">
        <div className="card-head">
          <span className="flex-1">{mode === 'best' ? 'Best set' : mode === 'e1rm' ? 'Estimated 1RM' : 'Volume load'}</span>
          <div className="seg">
            <button className={mode === 'best' ? 'active' : ''} onClick={() => setMode('best')}>Best</button>
            {!bw && <button className={mode === 'e1rm' ? 'active' : ''} onClick={() => setMode('e1rm')}>e1RM</button>}
            <button className={mode === 'volume' ? 'active' : ''} onClick={() => setMode('volume')}>Volume</button>
          </div>
        </div>
        <div style={{ padding: 8 }}><LineChart data={series} unit={unit} decimals={mode === 'volume' || bw ? 0 : 1} height={140} /></div>
      </div>
      <div className="card">
        {entry.entries.slice().reverse().map(e => (
          <div key={e.sessionId} className="list-row" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 4 }}>
            <div className="row gap-2" style={{ width: '100%' }}><span className="small bold">{e.date}</span>{e.deload && <span className="chip chip-warning">deload</span>}<span className="tiny faint" style={{ marginLeft: 'auto' }}>{e.sets.length} sets</span></div>
            <div className="row gap-1" style={{ flexWrap: 'wrap' }}>
              {e.sets.map((x, i) => <span key={i} className="mono tiny" style={{ padding: '3px 7px', borderRadius: 7, background: 'rgba(var(--ink-rgb), 0.06)' }}>{fmtSet(x, e.snapshot.loadType)} <span className={`rir-chip ${rirClass(x)}`} style={{ padding: '0 5px', fontSize: 10 }}>{rirLabel(x).replace('RIR ', '@')}</span></span>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
