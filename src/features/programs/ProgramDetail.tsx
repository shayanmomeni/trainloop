import { useState } from 'react';
import type { Exercise, Program } from '@/domain/types';
import { DAY_ORDER } from '@/domain/types';
import { formatRest } from '@/domain/rest';
import { groupForDisplay } from '@/domain/supersets';
import { titleCase } from '@/domain/dates';
import { Icon } from '@/ui/Icon';
import { ProgramActions } from './ProgramsScreen';

export function ProgramDetail({ program: p, onBack }: { program: Program; onBack: () => void }) {
  const days = DAY_ORDER.filter(d => p.days[d]);
  const [dayKey, setDayKey] = useState(days[0]);
  const day = dayKey ? p.days[dayKey] : undefined;

  return (
    <div className="col gap-3">
      <div className="row gap-2">
        <button className="btn-icon" onClick={onBack} aria-label="Back"><Icon name="chevronLeft" size={18} /></button>
        <div className="flex-1">
          <h1 className="hdr-title" style={{ fontSize: 24 }}>{p.name}</h1>
          <div className="tiny faint">{p.active ? 'Active program' : 'Not active'} · v{p.formatVersion} · imported {new Date(p.importedAt).toLocaleDateString('en-GB')}</div>
        </div>
      </div>
      {p.description && <div className="card card-pad small dim" style={{ lineHeight: 1.5 }}>{p.description}</div>}

      <div className="pill-row">
        {DAY_ORDER.map(d => {
          const def = p.days[d];
          return (
            <button key={d} className={`pill${dayKey === d ? ' active' : ''}${def ? '' : ' rest'}`} onClick={() => def && setDayKey(d)} disabled={!def}>
              {def ? def.label : titleCase(d.slice(0, 3))}{!def && <span className="pill-dot" />}
            </button>
          );
        })}
      </div>

      {day && (
        <div className="col gap-2">
          <div className="row between"><h3>{day.title || titleCase(dayKey!)}</h3><span className="tiny faint">{day.exercises.length} exercises</span></div>
          {groupForDisplay(day.exercises).map((group, gi) => (
            group.length === 2 ? (
              <div key={gi} className="ss-group"><span className="ss-label">Superset</span>{group.map(ex => <ExerciseDef key={ex.id} ex={ex} />)}</div>
            ) : <ExerciseDef key={group[0]!.id} ex={group[0]!} />
          ))}
        </div>
      )}

      <ProgramActions program={p} onDeleted={onBack} />
    </div>
  );
}

function ExerciseDef({ ex }: { ex: Exercise }) {
  return (
    <div className="card card-pad col gap-1" style={{ padding: 14 }}>
      <div className="row gap-2">
        {ex.supersetRole && <span className="chip chip-accent">{ex.supersetRole}</span>}
        <span className="ex-name truncate" style={{ flex: 1 }}>{ex.name}</span>
        {ex.code && <span className="code-tag">{ex.code}</span>}
      </div>
      <div className="ex-meta">{ex.sets} × {ex.repsMin}–{ex.repsMax} · rest {formatRest(ex.restSec)} · {ex.loadType}{ex.warmup ? ' · warm-up ramp' : ''}</div>
      <div className="row gap-1" style={{ flexWrap: 'wrap' }}>
        {ex.muscles.map(m => <span key={m} className="chip chip-neutral">{m}{ex.musclesGuessed ? '?' : ''}</span>)}
        {ex.targetRir !== undefined && <span className="chip chip-info">RIR {ex.targetRir}</span>}
        {ex.increment !== undefined && <span className="chip chip-info">+{ex.increment} kg</span>}
        {ex.confirmTwice && <span className="chip chip-info">confirm ×2</span>}
      </div>
      {ex.notes && <div className="note-line" style={{ marginTop: 4 }}><Icon name="info" size={14} /><span>{ex.notes}</span></div>}
    </div>
  );
}
