// Weekly view: hard sets per muscle vs the active program's planned sets, sessions in the week.
import { useMemo, useState } from 'react';
import { openTrainOn, useStore } from '@/data/store';
import { plannedSetsPerMuscle, weekSummary } from '@/domain/analytics';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/domain/types';
import { isoDate, shiftISO, titleCase, weekStartOf } from '@/domain/dates';
import { totalWorkingSets } from '@/domain/volume';
import { Icon } from '@/ui/Icon';

export function WeekScreen() {
  const s = useStore();
  const thisWeek = weekStartOf(isoDate());
  const [weekStart, setWeekStart] = useState(thisWeek);
  const program = s.programs.find(p => p.active) ?? null;
  const ws = useMemo(() => weekSummary(s.sessions, weekStart, s.cardio), [s.sessions, s.cardio, weekStart]);
  const planned = useMemo(() => plannedSetsPerMuscle(program), [program]);
  const muscles = MUSCLE_GROUPS.filter(m => (planned[m] ?? 0) > 0 || (ws.hardPerMuscle[m] ?? 0) > 0);
  const totalPlanned = Object.values(planned).reduce((n, v) => n + (v ?? 0), 0);

  return (
    <div className="col gap-3">
      <div className="row between">
        <button className="btn-icon" onClick={() => setWeekStart(shiftISO(weekStart, -7))} aria-label="Previous week"><Icon name="chevronLeft" size={16} /></button>
        <div style={{ textAlign: 'center' }}>
          <div className="bold">{weekStart === thisWeek ? 'This week' : `Week of ${weekStart}`}</div>
          <div className="tiny faint mono">{weekStart} → {ws.weekEnd}</div>
        </div>
        <button className="btn-icon" disabled={weekStart >= thisWeek} onClick={() => setWeekStart(shiftISO(weekStart, 7))} aria-label="Next week"><Icon name="chevronRight" size={16} /></button>
      </div>

      <div className="grid-3">
        <div className="stat-card"><div className="stat-eyebrow">Sessions</div><div className="stat-val">{ws.sessions.length}</div></div>
        <div className="stat-card"><div className="stat-eyebrow">Hard sets</div><div className="stat-val" style={{ color: 'var(--accent)' }}>{ws.hardSets}</div><div className="tiny faint">of {ws.workingSets} working</div></div>
        <div className="stat-card"><div className="stat-eyebrow">Time</div><div className="stat-val">{ws.durationMin}</div><div className="tiny faint">min{ws.cardioMinutes ? ` + ${ws.cardioMinutes} cardio` : ''}</div></div>
      </div>

      <div className="card">
        <div className="card-head"><Icon name="barChart" size={16} /><span className="flex-1">Hard sets per muscle</span><span className="tiny faint">RIR ≤ 3 · plan {totalPlanned}</span></div>
        <div className="card-pad col gap-2">
          {muscles.length === 0 ? <div className="empty">No hard sets this week.</div> : muscles.map(m => <MuscleRow key={m} muscle={m} actual={ws.hardPerMuscle[m] ?? 0} target={planned[m] ?? 0} />)}
          {!program && <div className="tiny faint">Set a program active to see planned targets.</div>}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><Icon name="calendar" size={16} /><span className="flex-1">Sessions</span></div>
        {ws.sessions.length === 0 ? <div className="empty">Nothing logged this week.</div> : ws.sessions.map(x => (
          <button key={x.id} className="list-row" onClick={() => openTrainOn(x.date, x.dayKey)}>
            <div className="flex-1">
              <div className="row gap-2"><span className="bold">{x.date.slice(5)}</span><span className="dim">{titleCase(x.dayLabel)}</span>{x.deload && <span className="chip chip-warning">deload</span>}{!x.finishedAt && <span className="chip chip-accent">open</span>}</div>
              <div className="tiny faint">{totalWorkingSets(x)} sets · {x.watch?.durationMin ?? Math.round(((x.finishedAt ?? Date.now()) - x.startedAt) / 60000)} min{x.notes.pain ? ` · ⚠ ${x.notes.pain}` : ''}</div>
            </div>
            <Icon name="chevronRight" size={14} />
          </button>
        ))}
      </div>
    </div>
  );
}

function MuscleRow({ muscle, actual, target }: { muscle: MuscleGroup; actual: number; target: number }) {
  const pct = target > 0 ? actual / target : 1;
  const color = target === 0 ? 'var(--text-dim)' : pct >= 1 ? 'var(--success)' : pct >= 0.7 ? 'var(--warning)' : 'var(--danger)';
  return (
    <div className="col gap-1">
      <div className="row between"><span className="small bold">{titleCase(muscle)}</span><span className="mono small" style={{ color }}>{actual}{target ? ` / ${target}` : ''}</span></div>
      <div className="progress-track" style={{ height: 6 }}><div className="progress-fill" style={{ width: `${Math.min(100, (target ? pct : 1) * 100)}%`, background: color }} /></div>
    </div>
  );
}
