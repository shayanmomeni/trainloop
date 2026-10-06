// Coach Report (slice 8, ADR-20): one ISO week → markdown. Pure.
import type { BodyweightLog, CardioLog, Program, Session, Settings, WeeklyCheckIn } from './types';
import { MUSCLE_GROUPS } from './types';
import { weekSummary } from './analytics';
import { bodyweightStats, cardioInWeek, cardioMinutes } from './checkin';
import { historyByExercise } from './history';
import { formatLoad, suggestNext, targetRirFor } from './progression';
import { formatDateLong, shiftISO, titleCase } from './dates';
import { bestSet, workingSets } from './volume';

export interface ReportInput {
  weekStart: string;
  sessions: Session[];
  programs: Program[];
  bodyweight: BodyweightLog[];
  checkins: WeeklyCheckIn[];
  cardio: CardioLog[];
  settings: Settings;
  now: number;
}

function setStr(set: { load: number; reps: number; rir: number | null; failed: boolean }, loadType: Session['exercises'][number]['snapshot']['loadType']): string {
  const load = loadType === 'bodyweight' ? 'BW' : formatLoad(set.load, loadType);
  return `${load} × ${set.reps} @ RIR ${set.failed ? 'fail' : set.rir ?? '?'}`;
}

export function buildCoachReport(input: ReportInput): string {
  const { weekStart, settings } = input;
  const weekEnd = shiftISO(weekStart, 6);
  const ws = weekSummary(input.sessions, weekStart, input.cardio, input.now);
  const program = input.programs.find(p => p.active) ?? null;
  const L: string[] = [];

  L.push(`# Coach report — week ${weekStart} → ${weekEnd}`);
  L.push('');
  L.push(`Program: ${program?.name ?? '—'} · Deload: ${ws.sessions.some(s => s.deload) ? 'yes' : 'no'} · Sessions: ${ws.sessions.length} · Hard sets: ${ws.hardSets} (of ${ws.workingSets} working) · Training time: ${ws.durationMin} min`);
  L.push('');

  // Sessions
  L.push('## Sessions');
  if (!ws.sessions.length) L.push('_No sessions logged this week._');
  for (const s of ws.sessions) {
    const dur = s.watch?.durationMin ?? Math.round(((s.finishedAt ?? input.now) - s.startedAt) / 60000);
    L.push('');
    L.push(`### ${formatDateLong(s.date)} — ${titleCase(s.dayLabel)}${s.dayTitle ? ` · ${s.dayTitle}` : ''} (${dur} min${s.finishedAt ? '' : ', not finished'}${s.deload ? ', deload' : ''})`);
    for (const e of s.exercises) {
      const w = workingSets(e.sets);
      const name = e.snapshot.name + (e.swappedFrom ? ` _(swap for ${e.swappedFrom.name})_` : '') + (e.addedInSession ? ' _(added)_' : '');
      if (e.status === 'skipped') { L.push(`- ${name} — skipped`); continue; }
      if (!w.length) continue;
      const top = bestSet(w)!;
      const allSets = w.map(x => `${e.snapshot.loadType === 'bodyweight' ? '' : `${x.load}×`}${x.reps}@${x.failed ? 'F' : x.rir}`).join(', ');
      L.push(`- ${name} — top set ${setStr(top, e.snapshot.loadType)} · ${w.length} sets (${allSets})`);
    }
    const watch = s.watch ? [s.watch.avgHr ? `avg HR ${s.watch.avgHr}` : null, s.watch.maxHr ? `max ${s.watch.maxHr}` : null, s.watch.calories ? `${s.watch.calories} kcal` : null].filter(Boolean).join(' · ') : '';
    if (watch) L.push(`- Watch: ${watch}`);
    const notes = [s.notes.pain ? `⚠ pain: ${s.notes.pain}` : null, s.notes.sleep != null ? `sleep ${s.notes.sleep} h` : null, s.notes.energy != null ? `energy ${s.notes.energy}/10` : null, s.notes.text || null].filter(Boolean).join(' · ');
    if (notes) L.push(`- Notes: ${notes}`);
  }
  L.push('');

  // Progression suggestions for next week — every exercise trained this week, evidence up to week end.
  L.push('## Progression next week');
  const histAll = historyByExercise(input.sessions.filter(s => s.date <= weekEnd));
  const seen = new Set<string>();
  let any = false;
  for (const s of ws.sessions) {
    for (const e of s.exercises) {
      if (seen.has(e.exerciseId) || !workingSets(e.sets).length) continue;
      seen.add(e.exerciseId);
      const hist = histAll.get(e.exerciseId) ?? [];
      const sug = suggestNext(hist, e.snapshot, settings);
      const arrow = sug.action === 'progress' ? '↑' : sug.action === 'deload' ? '↓' : sug.action === 'addReps' ? '↗' : '→';
      const target = `(${e.snapshot.repsMin}–${e.snapshot.repsMax} @ RIR ${targetRirFor(e.snapshot, settings)})`;
      L.push(`- ${arrow} **${e.snapshot.name}** ${target}: ${sug.message}`);
      any = true;
    }
  }
  if (!any) L.push('_Nothing to suggest — no working sets this week._');
  L.push('');

  // Hard sets per muscle
  L.push('## Weekly hard sets per muscle (RIR ≤ 3)');
  const rows = MUSCLE_GROUPS.filter(m => (ws.hardPerMuscle[m] ?? 0) > 0);
  if (!rows.length) L.push('_None._');
  else {
    L.push('| Muscle | Hard sets |'); L.push('|---|---:|');
    for (const m of rows) L.push(`| ${titleCase(m)} | ${ws.hardPerMuscle[m]} |`);
  }
  L.push('');

  // Bodyweight
  L.push('## Bodyweight');
  const bw = bodyweightStats(input.bodyweight, weekEnd);
  if (bw.avg7 == null) L.push('_No weigh-ins in the last 7 days._');
  else L.push(`7-day average **${bw.avg7.toFixed(1)} kg**${bw.delta != null ? ` (${bw.delta > 0 ? '+' : ''}${bw.delta.toFixed(1)} vs previous week)` : ''}${bw.latest ? ` · latest ${bw.latest.weightKg.toFixed(1)} kg on ${bw.latest.date}` : ''}`);
  const weighIns = input.bodyweight.filter(b => b.date >= weekStart && b.date <= weekEnd);
  if (weighIns.length) L.push(`Weigh-ins: ${weighIns.map(b => `${b.date.slice(5)} ${b.weightKg.toFixed(1)}`).join(' · ')}`);
  L.push('');

  // Check-in
  L.push('## Weekly check-in');
  const c = input.checkins.find(x => x.weekStart === weekStart) ?? null;
  if (!c) L.push('_Not filled in._');
  else {
    L.push(`- Sleep avg: ${c.sleepAvgHours != null ? `${c.sleepAvgHours} h` : '—'} · HRV: ${c.hrvStatus === 'unknown' ? '—' : c.hrvStatus} · Fatigue: ${c.fatigue ?? '—'}/10 · Back pain: ${c.backPain ?? '—'}/10 · Adherence: ${c.adherencePct != null ? `${c.adherencePct} %` : '—'}`);
    if (c.notes) L.push(`- Notes: ${c.notes}`);
  }
  const cardio = cardioInWeek(input.cardio, weekStart);
  if (cardio.length) L.push(`- Cardio: ${cardio.map(x => `${x.date.slice(5)} ${x.type} ${x.minutes} min`).join(' · ')} (${cardioMinutes(cardio)} min total)`);
  L.push('');

  L.push(`_Generated by Trainloop v2 on ${new Date(input.now).toISOString().slice(0, 10)}._`);
  return L.join('\n');
}
