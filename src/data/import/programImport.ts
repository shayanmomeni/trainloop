// Program JSON import (ADR-04, ADR-06, ADR-19).
// Accepts the v7 contract unchanged and the v8 superset. Validation errors are
// collected with their JSON path so the user sees every problem at once.
import type { DayKey, Exercise, LoadType, MuscleGroup, Program, ProgramDay, WarmupStep } from '@/domain/types';
import { DAY_KEYS, LOAD_TYPES, SCHEMA_VERSION } from '@/domain/types';
import { parseRestSeconds } from '@/domain/rest';
import { pairSupersets, parseSupersetPrefix } from '@/domain/supersets';
import { guessMuscles, isMuscleGroup, musclesFromV1BodyPart } from '@/domain/muscles';

export class ImportError extends Error {
  constructor(public readonly problems: string[]) {
    super(problems.length === 1 ? problems[0] : `${problems.length} problems:\n• ${problems.join('\n• ')}`);
    this.name = 'ImportError';
  }
}

export interface ImportOptions {
  /** Ids of programs already stored, to warn about exercise id collisions. */
  existingExerciseIds?: Set<string>;
  now?: number;
  id?: string;
  source?: Program['source'];
}

export interface ImportResult {
  program: Program;
  warnings: string[];
}

const KNOWN_EXERCISE_FIELDS = new Set([
  'id', 'code', 'name', 'sets', 'repsMin', 'repsMax', 'rest', 'restSec', 'loadType', 'warmup',
  'notes', 'note', 'muscles', 'bodyPart', 'superset', 'targetRir', 'increment', 'confirmTwice', 'warmupScheme',
  'progressionMode',
]);

function isObj(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}

function posInt(x: unknown): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x > 0;
}

/** Normalise one raw exercise. Pushes problems/warnings instead of throwing so callers can batch. */
export function normalizeExercise(
  raw: unknown, path: string, formatVersion: 7 | 8, problems: string[], warnings: string[],
): Exercise | null {
  if (!isObj(raw)) { problems.push(`${path}: not an object`); return null; }
  const p = (f: string) => `${path}.${f}`;

  for (const f of ['id', 'name', 'sets', 'repsMin', 'repsMax']) {
    if (raw[f] === undefined || raw[f] === null || raw[f] === '') problems.push(`${p(f)} is required`);
  }
  if (raw.id !== undefined && typeof raw.id !== 'string') problems.push(`${p('id')} must be a string`);
  if (raw.name !== undefined && typeof raw.name !== 'string') problems.push(`${p('name')} must be a string`);
  if (raw.sets !== undefined && !posInt(raw.sets)) problems.push(`${p('sets')} must be a positive integer`);
  if (raw.repsMin !== undefined && !posInt(raw.repsMin)) problems.push(`${p('repsMin')} must be a positive integer`);
  if (raw.repsMax !== undefined && !posInt(raw.repsMax)) problems.push(`${p('repsMax')} must be a positive integer`);
  if (posInt(raw.repsMin) && posInt(raw.repsMax) && raw.repsMin > raw.repsMax) problems.push(`${p('repsMin')} (${raw.repsMin}) is greater than repsMax (${raw.repsMax})`);

  let loadType: LoadType = 'stack';
  if (raw.loadType === undefined) warnings.push(`${p('loadType')} missing; assumed "stack"`);
  else if (typeof raw.loadType === 'string' && (LOAD_TYPES as readonly string[]).includes(raw.loadType)) loadType = raw.loadType as LoadType;
  else problems.push(`${p('loadType')} "${String(raw.loadType)}" invalid (use ${LOAD_TYPES.join('/')})`);

  // rest: free text parsed to seconds; v8 may give restSec directly.
  const restText = typeof raw.rest === 'string' ? raw.rest : raw.rest === undefined ? '' : String(raw.rest);
  let restSec: number | null = typeof raw.restSec === 'number' && raw.restSec > 0 ? Math.round(raw.restSec) : null;
  if (restSec === null) {
    if (!restText) { warnings.push(`${p('rest')} missing; defaulting to 90 s`); restSec = 90; }
    else {
      restSec = parseRestSeconds(restText);
      if (restSec === null) problems.push(`${p('rest')} "${restText}" could not be parsed (use e.g. "2-3min", "60-90s", "45s")`);
    }
  }

  // notes: accept both spellings, never drop (ADR-04).
  const notesRaw = raw.notes ?? raw.note ?? '';
  const notes = typeof notesRaw === 'string' ? notesRaw.trim() : String(notesRaw);

  // muscles: v8 explicit, v1 bodyPart, else heuristic.
  let muscles: MuscleGroup[] | null = null;
  let musclesGuessed = false;
  if (Array.isArray(raw.muscles)) {
    const bad = raw.muscles.filter(m => !isMuscleGroup(m));
    if (bad.length) problems.push(`${p('muscles')} has unknown groups: ${bad.map(String).join(', ')}`);
    else muscles = raw.muscles as MuscleGroup[];
  } else if (raw.muscles !== undefined) {
    problems.push(`${p('muscles')} must be an array`);
  }
  if (!muscles) muscles = musclesFromV1BodyPart(raw.bodyPart);
  if (!muscles) { muscles = guessMuscles(typeof raw.name === 'string' ? raw.name : ''); musclesGuessed = true; }

  const { role, name } = parseSupersetPrefix(typeof raw.name === 'string' ? raw.name : '');

  const ex: Exercise = {
    id: String(raw.id ?? ''),
    code: raw.code === undefined || raw.code === null ? '' : String(raw.code),
    name,
    sets: posInt(raw.sets) ? raw.sets : 1,
    repsMin: posInt(raw.repsMin) ? raw.repsMin : 1,
    repsMax: posInt(raw.repsMax) ? raw.repsMax : 1,
    rest: restText,
    restSec: restSec ?? 90,
    loadType,
    warmup: raw.warmup === true,
    notes,
    muscles,
    musclesGuessed,
    superset: null,
    supersetRole: role,     // provisional; pairSupersets decides the group
  };

  // v8 overrides are accepted on any version but validated.
  if (raw.targetRir !== undefined) {
    if (typeof raw.targetRir === 'number' && raw.targetRir >= 0 && raw.targetRir <= 5) ex.targetRir = raw.targetRir;
    else problems.push(`${p('targetRir')} must be a number 0–5`);
  }
  if (raw.increment !== undefined) {
    if (typeof raw.increment === 'number' && raw.increment > 0) ex.increment = raw.increment;
    else problems.push(`${p('increment')} must be a positive number (kg)`);
  }
  if (raw.confirmTwice !== undefined) {
    if (typeof raw.confirmTwice === 'boolean') ex.confirmTwice = raw.confirmTwice;
    else problems.push(`${p('confirmTwice')} must be true/false`);
  }
  if (raw.warmupScheme !== undefined) {
    const ok = Array.isArray(raw.warmupScheme) && raw.warmupScheme.every(s => isObj(s) && typeof s.pct === 'number' && s.pct > 0 && s.pct < 1 && posInt(s.reps));
    if (ok) ex.warmupScheme = (raw.warmupScheme as WarmupStep[]).map(s => ({ pct: s.pct, reps: s.reps }));
    else problems.push(`${p('warmupScheme')} must be an array of {pct (0–1), reps}`);
  }
  if (formatVersion === 7 && (raw.targetRir !== undefined || raw.increment !== undefined || raw.confirmTwice !== undefined || raw.warmupScheme !== undefined || raw.muscles !== undefined)) {
    warnings.push(`${path}: v8 fields found in a v7 file; they were applied`);
  }

  const extra: Record<string, unknown> = {};
  for (const k of Object.keys(raw)) if (!KNOWN_EXERCISE_FIELDS.has(k)) extra[k] = raw[k];
  if (raw.progressionMode !== undefined) extra.progressionMode = raw.progressionMode;
  if (Object.keys(extra).length) ex.extra = extra;
  return ex;
}

export function parseProgramJSON(input: string | unknown, opts: ImportOptions = {}): ImportResult {
  let parsed: unknown = input;
  if (typeof input === 'string') {
    try { parsed = JSON.parse(input); }
    catch (e) { throw new ImportError([`Not valid JSON: ${(e as Error).message}`]); }
  }
  if (!isObj(parsed)) throw new ImportError(['The file must be a JSON object']);

  const problems: string[] = [];
  const warnings: string[] = [];

  let formatVersion: 7 | 8 = 7;
  if (parsed.version !== undefined) {
    if (parsed.version === 7 || parsed.version === 8) formatVersion = parsed.version;
    else problems.push(`"version" ${String(parsed.version)} is not supported (7 or 8)`);
  }
  if (typeof parsed.name !== 'string' || !parsed.name.trim()) problems.push('"name" (string) is required');
  if (!isObj(parsed.days)) problems.push('"days" (object keyed by weekday) is required');

  const days: Partial<Record<DayKey, ProgramDay>> = {};
  if (isObj(parsed.days)) {
    const keys = Object.keys(parsed.days);
    if (!keys.length) problems.push('"days" has no entries');
    for (const k of keys) {
      const dk = k.toLowerCase();
      if (!(DAY_KEYS as readonly string[]).includes(dk)) { problems.push(`days.${k}: not a weekday (use lowercase monday…sunday)`); continue; }
      if (dk !== k) warnings.push(`days.${k}: key normalised to "${dk}"`);
      const d = parsed.days[k];
      if (!isObj(d)) { problems.push(`days.${dk}: must be an object`); continue; }
      if (!Array.isArray(d.exercises)) { problems.push(`days.${dk}.exercises must be an array`); continue; }
      const rawExercises: unknown[] = d.exercises;
      if (d.isRest === true || rawExercises.length === 0) {
        warnings.push(`days.${dk}: no exercises — treated as a rest day (omit the key instead)`);
        continue;
      }
      const code = typeof d.code === 'string' && d.code ? d.code : dk.slice(0, 3);
      const exercises: Exercise[] = [];
      rawExercises.forEach((raw, i) => {
        const ex = normalizeExercise(raw, `days.${dk}.exercises[${i}]`, formatVersion, problems, warnings);
        if (ex) exercises.push(ex);
      });
      // superset pairing
      const pair = pairSupersets(
        exercises.map((e, i) => {
          const raw = rawExercises[i];
          const explicit = isObj(raw) && typeof raw.superset === 'string' ? raw.superset : null;
          return { index: i, role: e.supersetRole, explicitGroup: explicit };
        }),
        code,
      );
      for (const wmsg of pair.warnings) warnings.push(`days.${dk}: ${wmsg}`);
      exercises.forEach((e, i) => {
        const g = pair.groups.get(i);
        e.superset = g?.id ?? null;
        e.supersetRole = g?.role ?? null;
      });
      days[dk as DayKey] = {
        key: dk as DayKey,
        code,
        label: typeof d.label === 'string' && d.label ? d.label : dk.slice(0, 3).toUpperCase(),
        title: typeof d.title === 'string' ? d.title : '',
        exercises,
      };
    }
  }

  // Exercise id uniqueness (ADR-04 / BACKLOG 1.6).
  const seen = new Map<string, string>();
  for (const [dk, day] of Object.entries(days)) {
    for (const ex of day!.exercises) {
      if (!ex.id) continue;
      const prev = seen.get(ex.id);
      if (prev) problems.push(`duplicate exercise id "${ex.id}" (${prev} and days.${dk})`);
      else seen.set(ex.id, `days.${dk}`);
      if (opts.existingExerciseIds?.has(ex.id)) warnings.push(`exercise id "${ex.id}" already exists in another program; their histories will merge`);
    }
  }

  if (problems.length) throw new ImportError(problems);

  const now = opts.now ?? Date.now();
  const program: Program = {
    id: opts.id ?? `prog_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    schemaVersion: SCHEMA_VERSION,
    name: String(parsed.name).trim(),
    description: typeof parsed.description === 'string' ? parsed.description : '',
    formatVersion,
    days,
    active: false,
    importedAt: now,
    source: opts.source ?? 'import',
  };
  return { program, warnings };
}

/** Export a stored program as v8 JSON (lossless: notes, muscles, overrides, extras). */
export function programToJSON(p: Program): string {
  const days: Record<string, unknown> = {};
  for (const [dk, day] of Object.entries(p.days)) {
    if (!day) continue;
    days[dk] = {
      code: day.code, label: day.label, title: day.title,
      exercises: day.exercises.map(e => ({
        id: e.id, code: e.code,
        name: e.supersetRole ? `SS-${e.supersetRole} ${e.name}` : e.name,
        sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax,
        rest: e.rest || `${e.restSec}s`, restSec: e.restSec,
        loadType: e.loadType, warmup: e.warmup, notes: e.notes,
        muscles: e.muscles,
        ...(e.superset ? { superset: e.superset } : {}),
        ...(e.targetRir !== undefined ? { targetRir: e.targetRir } : {}),
        ...(e.increment !== undefined ? { increment: e.increment } : {}),
        ...(e.confirmTwice !== undefined ? { confirmTwice: e.confirmTwice } : {}),
        ...(e.warmupScheme ? { warmupScheme: e.warmupScheme } : {}),
        ...(e.extra ?? {}),
      })),
    };
  }
  return JSON.stringify({ version: 8, name: p.name, description: p.description, days }, null, 2);
}

export function allExerciseIds(programs: Program[]): Set<string> {
  const s = new Set<string>();
  for (const p of programs) for (const d of Object.values(p.days)) for (const e of d?.exercises ?? []) s.add(e.id);
  return s;
}
