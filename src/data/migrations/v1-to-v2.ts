// v1 → v2 migration (ADR-03, ADR-10, ADR-11).
//
// `planMigration` is PURE: it takes the v1 blob and returns the complete v2
// bundle plus a dry-run report. Nothing is written. `applyMigration` (in
// repo.ts via replaceAllV2) writes the bundle and is only ever called from
// the migration screen after the user has seen the report and tapped Apply.
import type {
  BodyweightLog, DayKey, Exercise, ExerciseSnapshot, Meta, Program, Session, SessionExercise, SetLog, Settings,
} from '@/domain/types';
import { DAY_KEYS, DEFAULT_SETTINGS, SCHEMA_VERSION } from '@/domain/types';
import { parseISODate } from '@/domain/dates';
import { guessMuscles, musclesFromV1BodyPart } from '@/domain/muscles';
import { parseProgramJSON } from '@/data/import/programImport';
import v3Fixture from './fixtures/v1-program-beach-body-cut-v3.json';
import v41Fixture from './fixtures/v1-program-war-mode-v4-1.json';

// --- v1 shapes (as documented in docs/00-audit.md §4.2) -----------------------

export interface V1Set { weight?: number; reps?: number; effort?: 'easy' | 'good' | 'limit' | 'failed' }
export interface V1Warmup { weight?: number; reps?: number }
export interface V1Replacement { customName: string; loadType: string; bodyPart?: string; slug: string }
export interface V1SessionExercise {
  id?: string; loadType?: string; warmups?: (V1Warmup | null)[]; sets?: (V1Set | null)[]; replacement?: V1Replacement;
}
export interface V1Extra extends V1SessionExercise {
  id: string; name: string; bodyPart?: string; slug: string; targetSets?: number; repsMin?: number; repsMax?: number; rest?: string; warmup?: boolean; note?: string;
}
export interface V1Garmin { duration?: number; avgHr?: number; maxHr?: number; calories?: number; zone4Pct?: number; recoveryHr?: number; notes?: string }
export interface V1Session {
  date: string; day: string; blockId?: string; programRef?: string; startTime?: number | null;
  completed?: boolean; completedAt?: number; exercises?: V1SessionExercise[]; extras?: V1Extra[]; garmin?: V1Garmin | null;
}
export interface V1Measurement { date: string; weightKg?: number | null; bodyFatPct?: number | null; skeletalMuscleKg?: number | null; waistCm?: number | null; frontPhotoBase64?: string | null; sidePhotoBase64?: string | null; notes?: string; blockId?: string }
export interface V1Block { id: string; name: string; phase?: string; startDate?: string; endDate?: string | null; programRef?: string; goal?: string; notes?: string }
export interface V1Program { id: string; name: string; description?: string; days: Record<string, unknown> }
export interface V1Data {
  version?: number; savedAt?: number; profile?: Record<string, unknown>;
  sessions?: Record<string, V1Session>; restDays?: Record<string, unknown>;
  history?: Record<string, unknown[]>; dailyMetrics?: Record<string, unknown>;
  blocks?: Record<string, V1Block>; programs?: Record<string, V1Program>;
  measurements?: Record<string, V1Measurement>; homeRoutine?: Record<string, unknown>;
  bannerState?: unknown; seedFlags?: unknown;
}

// --- report ------------------------------------------------------------------

export interface DryRunReport {
  v1: {
    source: string; bytes: number;
    sessions: number; sessionsWithContent: number; sessionsEmpty: number;
    workingSets: number; warmupSets: number; replacements: number; extras: number;
    historyBuckets: number; restDays: number; measurements: number; measurementsWithWeight: number; photos: number;
    dailyMetrics: number; homeRoutineDays: number; blocks: number; importedPrograms: number;
  };
  v2: {
    programs: { id: string; name: string; sessions: number }[];
    sessions: number; exercisesLogged: number; workingSets: number; warmupSets: number;
    customExercises: number; bodyweight: number; legacyCollections: string[];
  };
  checks: { v1WorkingSets: number; v2WorkingSets: number; setsMatch: boolean; historyBucketsMatched: number; historyBucketsUnmatched: string[] };
  warnings: string[];
}

export interface MigrationPlan {
  programs: Program[]; sessions: Session[]; bodyweight: BodyweightLog[]; settings: Settings;
  legacy: Record<string, unknown>; meta: Meta; report: DryRunReport;
}

export const V3_PROGRAM_ID = 'prog_beach_body_cut_v3';
export const V41_PROGRAM_ID = 'prog_war_mode_v4_1';
export const PROGRAM_SWAP_DATE = '2026-07-08';   // commit 5d19bef

const EFFORT_TO_RIR: Record<string, { rir: number; failed: boolean }> = {
  easy: { rir: 3, failed: false }, good: { rir: 2, failed: false }, limit: { rir: 0, failed: false }, failed: { rir: 0, failed: true },
};

function recoveredProgram(fixture: { name: string; description: string; days: unknown }, id: string, now: number): Program {
  const { program } = parseProgramJSON({ name: fixture.name, description: fixture.description, days: fixture.days }, { id, now, source: 'recovered-v1' });
  return program;
}

function snapshotOf(ex: Exercise): ExerciseSnapshot {
  const { extra: _e, ...rest } = ex;
  return rest;
}

function stubSnapshot(id: string, name: string, loadType: string, bodyPart: string | undefined, sets: number, over: Partial<ExerciseSnapshot> = {}): ExerciseSnapshot {
  const lt = (['plate', 'stack', 'dumbbell', 'bodyweight'] as const).includes(loadType as never) ? (loadType as ExerciseSnapshot['loadType']) : 'stack';
  const muscles = musclesFromV1BodyPart(bodyPart) ?? guessMuscles(name);
  return {
    id, code: '', name, sets: Math.max(1, sets), repsMin: 8, repsMax: 12, rest: '90s', restSec: 90, loadType: lt,
    warmup: false, notes: '', muscles, musclesGuessed: !musclesFromV1BodyPart(bodyPart), superset: null, supersetRole: null, ...over,
  };
}

function toSets(v1Sets: (V1Set | null)[] | undefined, warmups: (V1Warmup | null)[] | undefined, baseTs: number): SetLog[] {
  const out: SetLog[] = [];
  let t = baseTs;
  for (const w of warmups ?? []) {
    if (!w) continue;
    t += 1000;
    out.push({ kind: 'warmup', load: Number(w.weight ?? 0) || 0, reps: Number(w.reps ?? 0) || 0, rir: null, failed: false, loggedAt: t });
  }
  for (const s of v1Sets ?? []) {
    if (!s) continue;
    t += 1000;
    const eff = EFFORT_TO_RIR[s.effort ?? ''] ?? { rir: 2, failed: false };
    out.push({
      kind: 'working', load: Number(s.weight ?? 0) || 0, reps: Number(s.reps ?? 0) || 0,
      rir: eff.rir, failed: eff.failed, loggedAt: t,
      ...(s.effort ? { legacyEffort: s.effort } : {}),
    });
  }
  return out;
}

function hasContent(s: V1Session): boolean {
  const any = (list?: V1SessionExercise[]) => (list ?? []).some(ex => (ex.sets ?? []).some(Boolean) || (ex.warmups ?? []).some(Boolean));
  const g = s.garmin;
  return any(s.exercises) || any(s.extras) || !!s.completed || !!(g && (g.avgHr || g.duration || g.calories || g.notes));
}

export function planMigration(v1: V1Data, ctx: { now: number; source?: string; bytes?: number }): MigrationPlan {
  const now = ctx.now;
  const warnings: string[] = [];

  // 1. Programs: the two recovered built-ins + any v1-imported plans.
  const v3 = recoveredProgram(v3Fixture, V3_PROGRAM_ID, now);
  const v41 = recoveredProgram(v41Fixture, V41_PROGRAM_ID, now);
  const programs: Program[] = [v3, v41];
  const importedIdMap = new Map<string, string>();
  for (const [oldId, p] of Object.entries(v1.programs ?? {})) {
    try {
      const { program, warnings: w } = parseProgramJSON({ name: p.name, description: p.description ?? '', days: p.days }, { id: `prog_v1_${oldId}`, now, source: 'import' });
      programs.push(program);
      importedIdMap.set(oldId, program.id);
      for (const msg of w) warnings.push(`program "${p.name}": ${msg}`);
    } catch (e) {
      warnings.push(`program "${p.name}" (${oldId}) could not be re-imported and was kept only in legacy: ${(e as Error).message}`);
    }
  }

  const resolveProgram = (programRef: string | undefined, date: string): Program => {
    if (programRef && importedIdMap.has(programRef)) return programs.find(p => p.id === importedIdMap.get(programRef))!;
    if (programRef && programRef.startsWith('prog_')) warnings.push(`session ${date}: programRef ${programRef} not found; resolved by date`);
    return date < PROGRAM_SWAP_DATE ? v3 : v41;
  };
  const exerciseIndex = (p: Program) => {
    const m = new Map<string, Exercise>();
    for (const d of Object.values(p.days)) for (const e of d?.exercises ?? []) m.set(e.id, e);
    return m;
  };
  const indexes = new Map<string, Map<string, Exercise>>();
  const exById = (p: Program) => { let m = indexes.get(p.id); if (!m) { m = exerciseIndex(p); indexes.set(p.id, m); } return m; };

  // 2. Sessions.
  const sessions: Session[] = [];
  let v1Working = 0, v1Warm = 0, replacements = 0, extrasCount = 0, emptyCount = 0, custom = 0, exercisesLogged = 0;
  const perProgram = new Map<string, number>();
  const migratedExerciseIds = new Set<string>();

  for (const [key, s] of Object.entries(v1.sessions ?? {})) {
    if (!s || !s.date) { warnings.push(`session "${key}" has no date; skipped (kept in legacy)`); continue; }
    if (!hasContent(s)) { emptyCount += 1; continue; }
    const program = resolveProgram(s.programRef, s.date);
    const dayKey = (DAY_KEYS as readonly string[]).includes(s.day) ? (s.day as DayKey) : (['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][parseISODate(s.date).getDay()] as DayKey);
    const day = program.days[dayKey];
    const byId = exById(program);
    const baseTs = s.startTime ?? parseISODate(s.date).getTime() + 18 * 3600 * 1000;
    const exercises: SessionExercise[] = [];

    (s.exercises ?? []).forEach((v1ex, i) => {
      const sets = toSets(v1ex.sets, v1ex.warmups, baseTs + i * 60000);
      v1Working += sets.filter(x => x.kind === 'working').length;
      v1Warm += sets.filter(x => x.kind === 'warmup').length;
      const def = (v1ex.id && byId.get(v1ex.id)) || day?.exercises[i] || null;
      if (v1ex.id && !byId.get(v1ex.id) && def) warnings.push(`session ${s.date}: exercise id "${v1ex.id}" not in ${program.name}; matched by position to "${def.name}"`);
      const baseSnap = def ? snapshotOf(def) : stubSnapshot(v1ex.id ?? `${key}-${i}`, v1ex.id ?? `exercise ${i + 1}`, v1ex.loadType ?? 'stack', undefined, (v1ex.sets ?? []).length);
      if (!def) warnings.push(`session ${s.date}: exercise #${i + 1} (${v1ex.id ?? '?'}) has no definition in ${program.name}; stub snapshot used`);
      if (!sets.length && !s.completed) return;   // planned, never touched: nothing to keep
      if (v1ex.replacement) {
        replacements += 1; custom += 1;
        const r = v1ex.replacement;
        const id = `custom:${r.slug}`;
        const snap = stubSnapshot(id, r.customName, r.loadType, r.bodyPart, baseSnap.sets, {
          code: 'SWAP', sets: baseSnap.sets, repsMin: baseSnap.repsMin, repsMax: baseSnap.repsMax, rest: baseSnap.rest, restSec: baseSnap.restSec, warmup: baseSnap.warmup,
        });
        exercises.push({ exerciseId: id, snapshot: snap, status: sets.length ? 'swapped' : 'skipped', swappedFrom: baseSnap, sets });
        migratedExerciseIds.add(id);
      } else {
        exercises.push({ exerciseId: baseSnap.id, snapshot: baseSnap, status: sets.length ? 'done' : 'skipped', sets });
        migratedExerciseIds.add(baseSnap.id);
      }
      if (sets.length) exercisesLogged += 1;
    });

    (s.extras ?? []).forEach((x, i) => {
      extrasCount += 1; custom += 1;
      const sets = toSets(x.sets, x.warmups, baseTs + (100 + i) * 60000);
      v1Working += sets.filter(y => y.kind === 'working').length;
      v1Warm += sets.filter(y => y.kind === 'warmup').length;
      const id = `custom:${x.slug}`;
      const snap = stubSnapshot(id, x.name, x.loadType ?? 'stack', x.bodyPart, x.targetSets ?? 3, {
        code: 'ADD', repsMin: x.repsMin ?? 8, repsMax: x.repsMax ?? 12, rest: x.rest ?? '90s', warmup: !!x.warmup, notes: x.note ?? '',
      });
      exercises.push({ exerciseId: id, snapshot: snap, status: sets.length ? 'done' : 'skipped', addedInSession: true, sets });
      migratedExerciseIds.add(id);
      if (sets.length) exercisesLogged += 1;
    });

    const lastLogged = exercises.flatMap(e => e.sets).reduce((m, x) => Math.max(m, x.loggedAt), 0);
    const g = s.garmin ?? null;
    const session: Session = {
      id: `ses_v1_${key.replace(/[^a-z0-9]+/gi, '_')}`,
      schemaVersion: SCHEMA_VERSION,
      date: s.date, programId: program.id, dayKey,
      dayLabel: day?.label ?? dayKey.slice(0, 3).toUpperCase(), dayTitle: day?.title ?? '',
      startedAt: s.startTime ?? baseTs,
      finishedAt: s.completedAt ?? (s.completed ? (lastLogged || baseTs) : null),
      deload: false,
      notes: { text: g?.notes ?? '', pain: '', sleep: null, energy: null },
      exercises,
      exerciseIds: Array.from(new Set(exercises.map(e => e.exerciseId))),
      restEndsAt: null, restForExerciseId: null,
      legacy: { v1Key: key, ...(s.blockId ? { blockId: s.blockId } : {}), ...(s.programRef ? { programRef: s.programRef } : {}) },
    };
    if (g && (g.duration || g.avgHr || g.maxHr || g.calories || g.zone4Pct || g.recoveryHr)) {
      session.watch = {
        ...(g.duration ? { durationMin: g.duration } : {}), ...(g.avgHr ? { avgHr: g.avgHr } : {}), ...(g.maxHr ? { maxHr: g.maxHr } : {}),
        ...(g.calories ? { calories: g.calories } : {}), ...(g.zone4Pct ? { zone4Pct: g.zone4Pct } : {}), ...(g.recoveryHr ? { recoveryHr: g.recoveryHr } : {}),
      };
    }
    sessions.push(session);
    perProgram.set(program.id, (perProgram.get(program.id) ?? 0) + 1);
  }
  sessions.sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);

  // Active program: whichever the most recent session used, else WAR MODE.
  const latest = sessions[sessions.length - 1];
  const activeId = latest?.programId ?? V41_PROGRAM_ID;
  for (const p of programs) p.active = p.id === activeId;

  // 3. Bodyweight from measurements.
  const bodyweight: BodyweightLog[] = [];
  let photos = 0;
  for (const m of Object.values(v1.measurements ?? {})) {
    if (m.frontPhotoBase64) photos += 1;
    if (m.sidePhotoBase64) photos += 1;
    if (typeof m.weightKg !== 'number' || !(m.weightKg > 0) || typeof m.date !== 'string') continue;
    bodyweight.push({
      date: m.date, schemaVersion: SCHEMA_VERSION, weightKg: m.weightKg,
      ...(typeof m.bodyFatPct === 'number' ? { bodyFatPct: m.bodyFatPct } : {}),
      ...(typeof m.waistCm === 'number' ? { waistCm: m.waistCm } : {}),
      ...(typeof m.skeletalMuscleKg === 'number' ? { skeletalMuscleKg: m.skeletalMuscleKg } : {}),
      ...(m.notes ? { notes: m.notes } : {}),
      ...(m.frontPhotoBase64 || m.sidePhotoBase64 ? { hasPhotos: true } : {}),
    });
  }

  // 4. Legacy collections: carried byte-for-byte, blocks get the new programRef too.
  const blocks: Record<string, V1Block & { programId?: string }> = {};
  for (const [id, b] of Object.entries(v1.blocks ?? {})) {
    const programId = b.programRef && importedIdMap.has(b.programRef) ? importedIdMap.get(b.programRef)! : (b.startDate ?? '') < PROGRAM_SWAP_DATE ? V3_PROGRAM_ID : V41_PROGRAM_ID;
    blocks[id] = { ...b, programId };
  }
  const legacy: Record<string, unknown> = {
    profile: v1.profile ?? {},
    restDays: v1.restDays ?? {},
    dailyMetrics: v1.dailyMetrics ?? {},
    homeRoutine: v1.homeRoutine ?? {},
    measurements: v1.measurements ?? {},
    blocks,
    history: v1.history ?? {},
    bannerState: v1.bannerState ?? {},
    v1Meta: { version: v1.version ?? null, savedAt: v1.savedAt ?? null, migratedAt: now },
  };

  // 5. Settings: defaults, PIN off (ADR-17).
  const settings: Settings = { ...DEFAULT_SETTINGS };
  const meta: Meta = { key: 'meta', dataVersion: 2, createdAt: now, migratedFromV1At: now, lastBackupAt: null };

  // 6. Report + consistency checks.
  const v2Working = sessions.reduce((n, s) => n + s.exercises.reduce((k, e) => k + e.sets.filter(x => x.kind === 'working').length, 0), 0);
  const v2Warm = sessions.reduce((n, s) => n + s.exercises.reduce((k, e) => k + e.sets.filter(x => x.kind === 'warmup').length, 0), 0);
  const historyKeys = Object.keys(v1.history ?? {});
  const unmatched = historyKeys.filter(k => !migratedExerciseIds.has(k.startsWith('replacement:') ? `custom:${k.slice('replacement:'.length)}` : k));
  for (const k of unmatched) warnings.push(`v1 history bucket "${k}" has no migrated session behind it (kept in legacy.history)`);

  const report: DryRunReport = {
    v1: {
      source: ctx.source ?? 'unknown', bytes: ctx.bytes ?? 0,
      sessions: Object.keys(v1.sessions ?? {}).length, sessionsWithContent: sessions.length, sessionsEmpty: emptyCount,
      workingSets: v1Working, warmupSets: v1Warm, replacements, extras: extrasCount,
      historyBuckets: historyKeys.length, restDays: Object.keys(v1.restDays ?? {}).length,
      measurements: Object.keys(v1.measurements ?? {}).length, measurementsWithWeight: bodyweight.length, photos,
      dailyMetrics: Object.keys(v1.dailyMetrics ?? {}).length, homeRoutineDays: Object.keys(v1.homeRoutine ?? {}).length,
      blocks: Object.keys(v1.blocks ?? {}).length, importedPrograms: Object.keys(v1.programs ?? {}).length,
    },
    v2: {
      programs: programs.map(p => ({ id: p.id, name: p.name, sessions: perProgram.get(p.id) ?? 0 })),
      sessions: sessions.length, exercisesLogged, workingSets: v2Working, warmupSets: v2Warm,
      customExercises: custom, bodyweight: bodyweight.length, legacyCollections: Object.keys(legacy),
    },
    checks: {
      v1WorkingSets: v1Working, v2WorkingSets: v2Working, setsMatch: v1Working === v2Working,
      historyBucketsMatched: historyKeys.length - unmatched.length, historyBucketsUnmatched: unmatched,
    },
    warnings,
  };

  return { programs, sessions, bodyweight, settings, legacy, meta, report };
}

/** Human-readable dry-run text for the migration screen and the console. */
export function formatReport(r: DryRunReport): string {
  const lines = [
    `v1 source: ${r.v1.source} (${(r.v1.bytes / 1024).toFixed(0)} KB)`,
    '',
    'BEFORE (v1)',
    `  sessions: ${r.v1.sessions} (${r.v1.sessionsWithContent} with content, ${r.v1.sessionsEmpty} empty)`,
    `  working sets: ${r.v1.workingSets} · warm-up sets: ${r.v1.warmupSets}`,
    `  swaps: ${r.v1.replacements} · added exercises: ${r.v1.extras}`,
    `  history buckets: ${r.v1.historyBuckets}`,
    `  rest days: ${r.v1.restDays} · daily check-ins: ${r.v1.dailyMetrics} · home-routine days: ${r.v1.homeRoutineDays}`,
    `  measurements: ${r.v1.measurements} (${r.v1.measurementsWithWeight} with weight, ${r.v1.photos} photos)`,
    `  phases: ${r.v1.blocks} · imported plans: ${r.v1.importedPrograms}`,
    '',
    'AFTER (v2)',
    ...r.v2.programs.map(p => `  program ${p.name}: ${p.sessions} sessions`),
    `  sessions: ${r.v2.sessions} · exercises logged: ${r.v2.exercisesLogged}`,
    `  working sets: ${r.v2.workingSets} · warm-up sets: ${r.v2.warmupSets}`,
    `  custom exercises (swaps + adds): ${r.v2.customExercises}`,
    `  bodyweight entries: ${r.v2.bodyweight}`,
    `  legacy collections kept: ${r.v2.legacyCollections.join(', ')}`,
    '',
    'CHECKS',
    `  working sets v1 = v2: ${r.checks.setsMatch ? 'OK' : 'MISMATCH'} (${r.checks.v1WorkingSets} vs ${r.checks.v2WorkingSets})`,
    `  history buckets matched: ${r.checks.historyBucketsMatched}/${r.v1.historyBuckets}`,
    ...(r.checks.historyBucketsUnmatched.length ? [`  unmatched: ${r.checks.historyBucketsUnmatched.join(', ')}`] : []),
    ...(r.warnings.length ? ['', `WARNINGS (${r.warnings.length})`, ...r.warnings.map(w => `  • ${w}`)] : []),
  ];
  return lines.join('\n');
}
