// In-memory app state with write-through persistence (ADR-07). One immutable
// state object; every mutation goes through an action that first writes to
// IndexedDB via repo.ts, then publishes the new state.
import { useSyncExternalStore } from 'react';
import type { BodyweightLog, CardioLog, Meta, Program, Session, Settings, WeeklyCheckIn } from '@/domain/types';
import { DEFAULT_SETTINGS } from '@/domain/types';
import { isoDate } from '@/domain/dates';
import * as repo from './repo';
import { allExerciseIds, parseProgramJSON, type ImportResult } from './import/programImport';
import type { MigrationPlan } from './migrations/v1-to-v2';
import { applyTheme } from '@/app/theme';
import { FEATURES, initialTab } from '@/app/firstRun';
import { applyOverridesToProgram, applyOverridesToSession, type Overrides } from './programOverrides';

export type Tab = 'train' | 'programs' | 'history' | 'report' | 'settings';

export interface State {
  ready: boolean;
  bootError: string | null;
  tab: Tab;
  programs: Program[];
  sessions: Session[];
  bodyweight: BodyweightLog[];
  checkins: WeeklyCheckIn[];
  cardio: CardioLog[];
  settings: Settings;
  meta: Meta | null;
  legacy: Record<string, unknown>;
  /** v1 data found and not yet migrated → the migration screen is shown first. */
  migrationPending: boolean;
  v1: { from: string; bytes: number } | null;
  migrationPlan: MigrationPlan | null;
  migrationReportText: string | null;
  /** Train tab is showing a live session bar (toast anchors above it). */
  sessionBarVisible: boolean;
}

export function setSessionBarVisible(v: boolean): void {
  if (state.sessionBarVisible !== v) publish({ sessionBarVisible: v });
}

/** Ask the Train tab to open a specific date/day (consumed once by TrainScreen). */
let trainRequest: { date: string; dayKey: import('@/domain/types').DayKey } | null = null;
export function openTrainOn(date: string, dayKey: import('@/domain/types').DayKey): void {
  trainRequest = { date, dayKey };
  setTab('train');
}
export function takeTrainRequest(): { date: string; dayKey: import('@/domain/types').DayKey } | null {
  const r = trainRequest; trainRequest = null; return r;
}

let state: State = {
  ready: false, bootError: null, tab: 'train',
  programs: [], sessions: [], bodyweight: [], checkins: [], cardio: [], settings: DEFAULT_SETTINGS, meta: null, legacy: {},
  migrationPending: false, v1: null, migrationPlan: null, migrationReportText: null,
  sessionBarVisible: false,
};
const listeners = new Set<() => void>();

function publish(patch: Partial<State>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}
function subscribe(l: () => void): () => void { listeners.add(l); return () => listeners.delete(l); }
export function getState(): State { return state; }
export function useStore(): State { return useSyncExternalStore(subscribe, getState, getState); }

// --- boot --------------------------------------------------------------------

export async function boot(): Promise<void> {
  try {
    const snap = await repo.loadSnapshot();
    applyTheme(snap.settings.theme);
    // ADR-25: v2 starts empty. The migration check only runs when the feature is switched on;
    // any v1 blob on the device is left exactly where it is.
    const pending = FEATURES.v1Migration ? await repo.v1MigrationPending() : false;
    let v1: State['v1'] = null;
    if (pending) {
      const blob = await repo.readV1Blob();
      if (blob) v1 = { from: blob.from, bytes: blob.bytes };
    }
    const meta = pending ? snap.meta : await repo.ensureMeta();
    publish({
      ready: true, programs: snap.programs, sessions: snap.sessions, bodyweight: snap.bodyweight, checkins: snap.checkins, cardio: snap.cardio,
      settings: snap.settings, meta, legacy: snap.legacy, migrationPending: pending, v1,
      tab: initialTab(snap.programs.length, state.tab),
    });
  } catch (e) {
    publish({ ready: true, bootError: (e as Error).message });
  }
}

export function setTab(tab: Tab): void {
  publish({ tab });
  try { history.replaceState({ tab }, '', `#${tab}`); } catch { /* ignore */ }
}

// --- settings ----------------------------------------------------------------

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const next: Settings = { ...state.settings, ...patch };
  await repo.putSettings(next);
  if (patch.theme) applyTheme(next.theme);
  publish({ settings: next });
}

// --- programs ----------------------------------------------------------------

export async function importProgram(text: string): Promise<ImportResult> {
  const result = parseProgramJSON(text, { existingExerciseIds: allExerciseIds(state.programs) });
  const program = { ...result.program, active: state.programs.length === 0 };
  await repo.putProgram(program);
  publish({ programs: [...state.programs, program] });
  return { ...result, program };
}

export async function setActiveProgram(id: string): Promise<void> {
  const programs = state.programs.map(p => ({ ...p, active: p.id === id }));
  await repo.putPrograms(programs);
  publish({ programs });
}

export async function deleteProgram(id: string): Promise<void> {
  await repo.deleteProgram(id);
  let programs = state.programs.filter(p => p.id !== id);
  if (programs.length && !programs.some(p => p.active)) {
    programs = programs.map((p, i) => ({ ...p, active: i === programs.length - 1 }));
    await repo.putPrograms(programs);
  }
  publish({ programs });
}

export async function updateExerciseOverrides(programId: string, exerciseId: string, o: Overrides): Promise<void> {
  const p = state.programs.find(x => x.id === programId);
  if (!p) return;
  const next = applyOverridesToProgram(p, exerciseId, o);
  await repo.putProgram(next);
  // Push into any unfinished session that carries this exercise so the open card reacts.
  const sessions = await Promise.all(state.sessions.map(async s => {
    if (s.finishedAt || !s.exerciseIds.includes(exerciseId)) return s;
    const u = applyOverridesToSession(s, exerciseId, o);
    if (u !== s) await repo.putSession(u);
    return u;
  }));
  publish({ programs: state.programs.map(x => (x.id === programId ? next : x)), sessions });
}

export function activeProgram(): Program | null {
  return state.programs.find(p => p.active) ?? null;
}

// --- sessions ----------------------------------------------------------------

export async function saveSession(s: Session): Promise<void> {
  const withIndex: Session = { ...s, exerciseIds: Array.from(new Set(s.exercises.map(e => e.exerciseId))) };
  await repo.putSession(withIndex);
  const exists = state.sessions.some(x => x.id === s.id);
  publish({ sessions: exists ? state.sessions.map(x => (x.id === s.id ? withIndex : x)) : [...state.sessions, withIndex] });
}

export async function deleteSession(id: string): Promise<void> {
  await repo.deleteSession(id);
  publish({ sessions: state.sessions.filter(s => s.id !== id) });
}

// --- bodyweight --------------------------------------------------------------

export async function saveBodyweight(b: BodyweightLog): Promise<void> {
  await repo.putBodyweight(b);
  publish({ bodyweight: [...state.bodyweight.filter(x => x.date !== b.date), b].sort((a, c) => a.date.localeCompare(c.date)) });
}
export async function deleteBodyweight(date: string): Promise<void> {
  await repo.deleteBodyweight(date);
  publish({ bodyweight: state.bodyweight.filter(x => x.date !== date) });
}

// --- weekly check-in / cardio ------------------------------------------------

export async function saveCheckIn(c: WeeklyCheckIn): Promise<void> {
  const stamped = { ...c, updatedAt: Date.now() };
  await repo.putCheckIn(stamped);
  publish({ checkins: [...state.checkins.filter(x => x.weekStart !== c.weekStart), stamped].sort((a, b) => a.weekStart.localeCompare(b.weekStart)) });
}
export async function saveCardio(c: CardioLog): Promise<void> {
  await repo.putCardio(c);
  publish({ cardio: [...state.cardio.filter(x => x.date !== c.date), c].sort((a, b) => a.date.localeCompare(b.date)) });
}
export async function deleteCardio(date: string): Promise<void> {
  await repo.deleteCardio(date);
  publish({ cardio: state.cardio.filter(x => x.date !== date) });
}

// --- backup / restore --------------------------------------------------------

export function backupJSON(): string {
  return JSON.stringify(repo.makeBackup({
    programs: state.programs, sessions: state.sessions, bodyweight: state.bodyweight, checkins: state.checkins, cardio: state.cardio,
    settings: state.settings, meta: state.meta, legacy: state.legacy,
  }), null, 2);
}

export async function markBackupTaken(): Promise<void> {
  const meta = state.meta ?? (await repo.ensureMeta());
  const next: Meta = { ...meta, lastBackupAt: Date.now() };
  await repo.putMeta(next);
  publish({ meta: next });
}

export async function restoreBackup(text: string): Promise<{ sessions: number; programs: number }> {
  const file = repo.parseBackup(text);
  const bundle = repo.bundleFromBackup(file);
  await repo.replaceAllV2(bundle);
  const snap = await repo.loadSnapshot();
  applyTheme(snap.settings.theme);
  publish({ programs: snap.programs, sessions: snap.sessions, bodyweight: snap.bodyweight, checkins: snap.checkins, cardio: snap.cardio, settings: snap.settings, meta: snap.meta, legacy: snap.legacy });
  return { sessions: snap.sessions.length, programs: snap.programs.length };
}

export async function resetApp(): Promise<void> {
  await repo.clearAllV2();
  await repo.ensureMeta();
  const snap = await repo.loadSnapshot();
  applyTheme(snap.settings.theme);
  publish({ programs: [], sessions: [], bodyweight: [], checkins: [], cardio: [], settings: snap.settings, meta: snap.meta, legacy: {}, tab: 'train' });
}

// --- v1 migration (dry run is automatic; APPLY is only ever a user tap) -------

export async function v1RawJSON(): Promise<string | null> {
  const blob = await repo.readV1Blob();
  return blob ? JSON.stringify(blob.data) : null;
}

export async function runMigrationDryRun(): Promise<void> {
  const blob = await repo.readV1Blob();
  if (!blob) { publish({ migrationPending: false }); return; }
  // Lazy: the planner embeds the two recovered v1 programs (~40 KB); only a migrating device needs them.
  const { planMigration, formatReport } = await import('./migrations/v1-to-v2');
  const plan = planMigration(blob.data, { now: Date.now(), source: blob.from, bytes: blob.bytes });
  const text = formatReport(plan.report);
  console.info('[migration dry run]\n' + text);
  publish({ migrationPlan: plan, migrationReportText: text, v1: { from: blob.from, bytes: blob.bytes } });
}

/** Writes the plan. Only reachable from the migration screen's confirm button. */
export async function applyMigration(): Promise<void> {
  const plan = state.migrationPlan;
  if (!plan) throw new Error('Run the dry run first');
  await repo.replaceAllV2({ programs: plan.programs, sessions: plan.sessions, bodyweight: plan.bodyweight, settings: plan.settings, legacy: plan.legacy, meta: plan.meta });
  const snap = await repo.loadSnapshot();
  applyTheme(snap.settings.theme);
  publish({
    programs: snap.programs, sessions: snap.sessions, bodyweight: snap.bodyweight, checkins: snap.checkins, cardio: snap.cardio, settings: snap.settings,
    meta: snap.meta, legacy: snap.legacy, migrationPending: false, migrationPlan: null, migrationReportText: null,
  });
}

/** Start fresh without migrating (v1 data stays in place; can be migrated later from Settings). */
export async function skipMigration(): Promise<void> {
  await repo.ensureMeta();
  publish({ migrationPending: false, migrationPlan: null, migrationReportText: null });
}

/** Re-open the migration screen from Settings (e.g. after "Start fresh"). */
export async function openMigration(): Promise<void> {
  if (!FEATURES.v1Migration) return;
  const blob = await repo.readV1Blob();
  if (!blob) return;
  publish({ migrationPending: true, migrationPlan: null, migrationReportText: null, v1: { from: blob.from, bytes: blob.bytes } });
}

export async function deleteV1(): Promise<void> {
  await repo.deleteV1Data();
  publish({ v1: null, migrationPending: false });
}

// --- helpers used by screens ---------------------------------------------------

export function todaysSessions(): Session[] {
  const t = isoDate();
  return state.sessions.filter(s => s.date === t);
}
