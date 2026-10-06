// Body: bodyweight log (7-day average, chart, list), weekly check-in, rest-day cardio.
import { useEffect, useMemo, useState } from 'react';
import { deleteBodyweight, deleteCardio, saveBodyweight, saveCardio, saveCheckIn, useStore } from '@/data/store';
import type { BodyweightLog, CardioLog, CardioType, HrvStatus, WeeklyCheckIn } from '@/domain/types';
import { CARDIO_TYPES, HRV_STATUSES, SCHEMA_VERSION } from '@/domain/types';
import { formatDateLong, isoDate, shiftISO, weekStartOf } from '@/domain/dates';
import { bodyweightStats, cardioInWeek, cardioMinutes, emptyCheckIn } from '@/domain/checkin';
import { LineChart } from '@/ui/LineChart';
import { Stepper } from '@/ui/Stepper';
import { ActionSheet, Sheet } from '@/ui/Sheet';
import { Icon } from '@/ui/Icon';
import { toast } from '@/ui/toastBus';

export function BodyScreen() {
  return (
    <div className="col gap-3">
      <BodyweightCard />
      <CheckInCard />
      <CardioCard />
    </div>
  );
}

// --- bodyweight ---------------------------------------------------------------

function BodyweightCard() {
  const s = useStore();
  const today = isoDate();
  const stats = useMemo(() => bodyweightStats(s.bodyweight, today), [s.bodyweight, today]);
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState(stats.latest?.weightKg ?? 80);
  const [editing, setEditing] = useState<BodyweightLog | null>(null);
  const [sheetFor, setSheetFor] = useState<BodyweightLog | null>(null);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { if (stats.latest && weight === 80) setWeight(stats.latest.weightKg); /* seed once */ }, [stats.latest]); // eslint-disable-line react-hooks/exhaustive-deps

  const series = useMemo(() => s.bodyweight.filter(b => b.date >= shiftISO(today, -90)).map(b => ({ x: b.date, y: b.weightKg })), [s.bodyweight, today]);
  const existingForDate = s.bodyweight.find(b => b.date === date);

  const save = async () => {
    if (!(weight > 0)) return;
    await saveBodyweight({ ...(existingForDate ?? {}), date, schemaVersion: SCHEMA_VERSION, weightKg: +weight.toFixed(1) });
    toast(existingForDate ? `Updated ${date}` : `Logged ${weight.toFixed(1)} kg`);
  };
  const list = s.bodyweight.slice().reverse();

  return (
    <div className="card card-pad col gap-3">
      <div className="row between"><h3>Bodyweight</h3><span className="tiny faint">{s.bodyweight.length} entries</span></div>
      <div className="grid-3">
        <div className="stat-card"><div className="stat-eyebrow">Latest</div><div className="stat-val" style={{ fontSize: 20 }}>{stats.latest ? stats.latest.weightKg.toFixed(1) : '—'}</div><div className="tiny faint">{stats.latest?.date.slice(5) ?? ''}</div></div>
        <div className="stat-card"><div className="stat-eyebrow">7-day avg</div><div className="stat-val" style={{ fontSize: 20, color: 'var(--accent)' }}>{stats.avg7?.toFixed(1) ?? '—'}</div><div className="tiny faint">kg</div></div>
        <div className="stat-card"><div className="stat-eyebrow">vs prev 7</div><div className="stat-val" style={{ fontSize: 20, color: stats.delta == null ? undefined : stats.delta < 0 ? 'var(--success)' : stats.delta > 0 ? 'var(--warning)' : undefined }}>{stats.delta == null ? '—' : `${stats.delta > 0 ? '+' : ''}${stats.delta.toFixed(1)}`}</div><div className="tiny faint">kg</div></div>
      </div>
      <LineChart data={series} unit=" kg" decimals={1} height={120} />
      <div className="row gap-2" style={{ alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}><div className="label">Date</div><input className="text-input" type="date" value={date} max={today} onChange={e => setDate(e.target.value)} /></div>
        <div style={{ flex: 1.2 }}><div className="label">Weight · kg</div><Stepper value={weight} onChange={setWeight} step={0.1} coarseStep={0.5} min={30} max={250} decimals={1} compact /></div>
      </div>
      <button className="btn btn-primary btn-block" onClick={() => void save()}>{existingForDate ? `Update ${date}` : 'Log bodyweight'}</button>
      {list.length > 0 && (
        <div className="col">
          {(showAll ? list : list.slice(0, 5)).map(b => (
            <button key={b.date} className="list-row" onClick={() => setSheetFor(b)}>
              <span className="small dim" style={{ width: 96 }}>{b.date}</span>
              <span className="mono bold">{b.weightKg.toFixed(1)} kg</span>
              {b.notes && <span className="tiny faint truncate">{b.notes}</span>}
              {b.hasPhotos && <span className="chip chip-neutral" style={{ marginLeft: 'auto' }}>photos in v1</span>}
            </button>
          ))}
          {list.length > 5 && <button className="small-link link-accent" onClick={() => setShowAll(v => !v)}>{showAll ? 'Show fewer' : `Show all ${list.length}`}</button>}
        </div>
      )}
      <ActionSheet open={!!sheetFor} onClose={() => setSheetFor(null)} label={sheetFor ? `${sheetFor.date} · ${sheetFor.weightKg.toFixed(1)} kg` : ''}
        onEdit={() => setEditing(sheetFor)} onDelete={() => { if (sheetFor) { void deleteBodyweight(sheetFor.date); toast('Entry deleted'); } }} />
      <EditBodyweightSheet entry={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function EditBodyweightSheet({ entry, onClose }: { entry: BodyweightLog | null; onClose: () => void }) {
  const [w, setW] = useState(0);
  const [notes, setNotes] = useState('');
  useEffect(() => { if (entry) { setW(entry.weightKg); setNotes(entry.notes ?? ''); } }, [entry]);
  if (!entry) return null;
  return (
    <Sheet open onClose={onClose} title={`Edit ${entry.date}`}>
      <div className="col gap-3">
        <div><div className="label">Weight · kg</div><Stepper value={w} onChange={setW} step={0.1} coarseStep={0.5} min={30} max={250} decimals={1} /></div>
        <div><div className="label">Notes</div><input className="text-input" value={notes} onChange={e => setNotes(e.target.value)} /></div>
        <button className="btn btn-primary btn-block" onClick={() => { void saveBodyweight({ ...entry, weightKg: +w.toFixed(1), notes }); toast('Saved'); onClose(); }}>Save</button>
      </div>
    </Sheet>
  );
}

// --- weekly check-in ------------------------------------------------------------

function CheckInCard() {
  const s = useStore();
  const [weekStart, setWeekStart] = useState(weekStartOf(isoDate()));
  const stored = s.checkins.find(c => c.weekStart === weekStart) ?? null;
  const [form, setForm] = useState<WeeklyCheckIn>(stored ?? emptyCheckIn(weekStart));
  const [dirty, setDirty] = useState(false);
  useEffect(() => { setForm(stored ?? emptyCheckIn(weekStart)); setDirty(false); }, [weekStart, stored]);
  const patch = (p: Partial<WeeklyCheckIn>) => { setForm(f => ({ ...f, ...p })); setDirty(true); };
  const n = (v: number) => (v === 0 ? null : v);

  return (
    <div className="card card-pad col gap-3">
      <div className="row between">
        <h3>Weekly check-in</h3>
        <div className="row gap-1">
          <button className="btn-icon" style={{ width: 36, height: 36 }} onClick={() => setWeekStart(shiftISO(weekStart, -7))} aria-label="Previous week"><Icon name="chevronLeft" size={14} /></button>
          <span className="tiny dim mono">{weekStart.slice(5)} → {shiftISO(weekStart, 6).slice(5)}</span>
          <button className="btn-icon" style={{ width: 36, height: 36 }} disabled={weekStart >= weekStartOf(isoDate())} onClick={() => setWeekStart(shiftISO(weekStart, 7))} aria-label="Next week"><Icon name="chevronRight" size={14} /></button>
        </div>
      </div>
      {stored && !dirty && <div className="tiny" style={{ color: 'var(--success)' }}>✓ Saved {new Date(stored.updatedAt).toLocaleDateString('en-GB')}</div>}
      <div className="grid-2">
        <div><div className="label">Sleep avg · h</div><Stepper value={form.sleepAvgHours ?? 0} onChange={v => patch({ sleepAvgHours: n(v) })} step={0.25} coarseStep={1} min={0} max={14} decimals={2} compact /></div>
        <div><div className="label">Fatigue · 1–10</div><Stepper value={form.fatigue ?? 0} onChange={v => patch({ fatigue: n(v) })} step={1} min={0} max={10} decimals={0} compact /></div>
        <div><div className="label">Back pain · 0–10</div><Stepper value={form.backPain ?? 0} onChange={v => patch({ backPain: v })} step={1} min={0} max={10} decimals={0} compact /></div>
        <div><div className="label">Adherence · %</div><Stepper value={form.adherencePct ?? 0} onChange={v => patch({ adherencePct: n(v) })} step={5} coarseStep={25} min={0} max={100} decimals={0} compact /></div>
      </div>
      <div>
        <div className="label">HRV status</div>
        <div className="seg" style={{ width: '100%' }}>
          {HRV_STATUSES.map(h => <button key={h} style={{ flex: 1 }} className={form.hrvStatus === h ? 'active' : ''} onClick={() => patch({ hrvStatus: h as HrvStatus })}>{h === 'unknown' ? '—' : h}</button>)}
        </div>
      </div>
      <div><div className="label">Notes for the coach</div><input className="text-input" value={form.notes} onChange={e => patch({ notes: e.target.value })} placeholder="stress, travel, appetite, anything" /></div>
      <button className="btn btn-primary btn-block" disabled={!dirty} onClick={() => { void saveCheckIn({ ...form, weekStart }); setDirty(false); toast('Check-in saved'); }}>{stored ? 'Update check-in' : 'Save check-in'}</button>
    </div>
  );
}

// --- cardio ---------------------------------------------------------------------

function CardioCard() {
  const s = useStore();
  const today = isoDate();
  const [date, setDate] = useState(today);
  const [type, setType] = useState<CardioType>('walk');
  const [minutes, setMinutes] = useState(45);
  const [sheetFor, setSheetFor] = useState<CardioLog | null>(null);
  const week = cardioInWeek(s.cardio, weekStartOf(today));
  const existing = s.cardio.find(c => c.date === date);
  const recent = s.cardio.slice().reverse().slice(0, 7);
  return (
    <div className="card card-pad col gap-3">
      <div className="row between"><h3>Rest-day cardio</h3><span className="tiny faint">this week: {cardioMinutes(week)} min · {week.length} days</span></div>
      <div className="row gap-2" style={{ alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}><div className="label">Date</div><input className="text-input" type="date" value={date} max={today} onChange={e => setDate(e.target.value)} /></div>
        <div style={{ flex: 1 }}><div className="label">Minutes</div><Stepper value={minutes} onChange={setMinutes} step={5} coarseStep={15} min={5} max={300} decimals={0} compact /></div>
      </div>
      <div className="seg" style={{ width: '100%' }}>
        {CARDIO_TYPES.map(t => <button key={t} style={{ flex: 1 }} className={type === t ? 'active' : ''} onClick={() => setType(t)}>{t}</button>)}
      </div>
      <button className="btn btn-dark btn-block" onClick={() => { void saveCardio({ date, schemaVersion: SCHEMA_VERSION, type, minutes }); toast(`${existing ? 'Updated' : 'Logged'} ${minutes} min ${type}`); }}>{existing ? `Update ${formatDateLong(date)}` : 'Log cardio'}</button>
      {recent.length > 0 && (
        <div className="col">
          {recent.map(c => (
            <button key={c.date} className="list-row" onClick={() => setSheetFor(c)}>
              <span className="small dim" style={{ width: 96 }}>{c.date}</span>
              <span className="bold">{c.type}</span>
              <span className="mono dim">{c.minutes} min</span>
            </button>
          ))}
        </div>
      )}
      <ActionSheet open={!!sheetFor} onClose={() => setSheetFor(null)} label={sheetFor ? `${sheetFor.date} · ${sheetFor.type} ${sheetFor.minutes} min` : ''}
        onEdit={() => { if (sheetFor) { setDate(sheetFor.date); setType(sheetFor.type); setMinutes(sheetFor.minutes); } }}
        onDelete={() => { if (sheetFor) { void deleteCardio(sheetFor.date); toast('Cardio deleted'); } }} />
    </div>
  );
}
