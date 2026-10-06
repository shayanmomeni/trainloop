import { describe, expect, it } from 'vitest';
import { ImportError, parseProgramJSON, programToJSON } from './programImport';

// The exact v7 example from the master prompt §4.
const V7_MASTER = {
  name: '5-DAY UL+DELTS v7',
  description: 'free text with global rules',
  days: {
    saturday: {
      code: 'd1', label: 'SAT', title: 'CHEST + BACK',
      exercises: [{
        id: 'v7-d1-1', code: '4329', name: 'Incline Press (neutral grip)', sets: 3, repsMin: 6, repsMax: 10,
        rest: '2-3min', loadType: 'plate', warmup: true, notes: 'Upper chest priority. Full ramp-up. RIR 1-2',
      }],
    },
  },
};

describe('parseProgramJSON — v7 contract', () => {
  it('imports the master-prompt example unchanged', () => {
    const { program, warnings } = parseProgramJSON(JSON.stringify(V7_MASTER), { now: 1, id: 'p1' });
    expect(warnings).toEqual([]);
    expect(program.name).toBe('5-DAY UL+DELTS v7');
    expect(program.formatVersion).toBe(7);
    expect(Object.keys(program.days)).toEqual(['saturday']);
    const ex = program.days.saturday!.exercises[0]!;
    expect(ex).toMatchObject({
      id: 'v7-d1-1', code: '4329', name: 'Incline Press (neutral grip)', sets: 3, repsMin: 6, repsMax: 10,
      rest: '2-3min', restSec: 180, loadType: 'plate', warmup: true,
      notes: 'Upper chest priority. Full ramp-up. RIR 1-2', muscles: ['chest'], musclesGuessed: true, superset: null,
    });
    expect(program.days.sunday).toBeUndefined();
  });

  it('accepts `note` as well as `notes` and never drops coach notes', () => {
    const f = structuredClone(V7_MASTER) as { days: { saturday: { exercises: Record<string, unknown>[] } } };
    const e = f.days.saturday.exercises[0]!;
    delete e.notes;
    e.note = 'not below flat';
    expect(parseProgramJSON(f).program.days.saturday!.exercises[0]!.notes).toBe('not below flat');
  });

  it('pairs SS-A / SS-B into one superset and strips the prefix', () => {
    const f = {
      name: 'x', days: { monday: { exercises: [
        { id: 'a', name: 'Leg Press', sets: 3, repsMin: 8, repsMax: 12, rest: '2min', loadType: 'plate' },
        { id: 'b', name: 'SS-A Lateral Raise', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'dumbbell' },
        { id: 'c', name: 'SS-B Face Pull', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack' },
      ] } },
    };
    const { program, warnings } = parseProgramJSON(f);
    expect(warnings).toEqual([]);
    const [a, b, c] = program.days.monday!.exercises;
    expect(a!.superset).toBeNull();
    expect(b).toMatchObject({ name: 'Lateral Raise', superset: 'mon-ss1', supersetRole: 'A' });
    expect(c).toMatchObject({ name: 'Face Pull', superset: 'mon-ss1', supersetRole: 'B' });
  });

  it('preserves unknown fields for a lossless round trip', () => {
    const f = structuredClone(V7_MASTER) as { days: { saturday: { exercises: Record<string, unknown>[] } } };
    f.days.saturday.exercises[0]!.tempo = '3-1-1';
    const { program } = parseProgramJSON(f);
    expect(program.days.saturday!.exercises[0]!.extra).toEqual({ tempo: '3-1-1' });
    const out = JSON.parse(programToJSON(program)) as { version: number; days: { saturday: { exercises: Record<string, unknown>[] } } };
    expect(out.version).toBe(8);
    expect(out.days.saturday.exercises[0]!.tempo).toBe('3-1-1');
    expect(out.days.saturday.exercises[0]!.notes).toBe('Upper chest priority. Full ramp-up. RIR 1-2');
  });

  it('round-trips a superset through export and import', () => {
    const f = { name: 'x', days: { monday: { exercises: [
      { id: 'b', name: 'SS-A Lateral Raise', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'dumbbell' },
      { id: 'c', name: 'SS-B Face Pull', sets: 3, repsMin: 12, repsMax: 15, rest: '60s', loadType: 'stack' },
    ] } } };
    const once = parseProgramJSON(f).program;
    const twice = parseProgramJSON(programToJSON(once)).program;
    expect(twice.days.monday!.exercises.map(e => [e.name, e.superset, e.supersetRole]))
      .toEqual(once.days.monday!.exercises.map(e => [e.name, e.superset, e.supersetRole]));
  });
});

describe('parseProgramJSON — v8', () => {
  it('auto-detects version 8 and applies overrides', () => {
    const f = {
      version: 8, name: 'v8', days: { monday: { exercises: [{
        id: 'a', name: 'Squat', sets: 3, repsMin: 5, repsMax: 8, rest: '3min', loadType: 'plate',
        targetRir: 1, increment: 1.25, confirmTwice: true, muscles: ['quads', 'glutes'], warmupScheme: [{ pct: 0.4, reps: 8 }, { pct: 0.8, reps: 2 }],
      }] } },
    };
    const { program, warnings } = parseProgramJSON(f);
    expect(warnings).toEqual([]);
    expect(program.formatVersion).toBe(8);
    expect(program.days.monday!.exercises[0]).toMatchObject({
      targetRir: 1, increment: 1.25, confirmTwice: true, muscles: ['quads', 'glutes'], musclesGuessed: false,
      warmupScheme: [{ pct: 0.4, reps: 8 }, { pct: 0.8, reps: 2 }],
    });
  });
  it('rejects unknown versions', () => {
    expect(() => parseProgramJSON({ version: 9, name: 'x', days: { monday: { exercises: [] } } })).toThrow(/version/);
  });
});

describe('parseProgramJSON — errors', () => {
  const base = () => ({ name: 'x', days: { monday: { exercises: [
    { id: 'a', name: 'A', sets: 3, repsMin: 8, repsMax: 12, rest: '90s', loadType: 'stack' },
  ] } } });
  const problems = (f: unknown): string[] => {
    try { parseProgramJSON(f); } catch (e) { if (e instanceof ImportError) return e.problems; throw e; }
    return [];
  };

  it('reports all problems with paths', () => {
    const f = base() as { days: { monday: { exercises: Record<string, unknown>[] } } };
    f.days.monday.exercises[0] = { id: 'a', name: 'A', sets: 0, repsMin: 10, repsMax: 8, rest: 'whenever', loadType: 'barbell' };
    const p = problems(f);
    expect(p).toContain('days.monday.exercises[0].sets must be a positive integer');
    expect(p).toContain('days.monday.exercises[0].repsMin (10) is greater than repsMax (8)');
    expect(p.some(x => x.includes('rest "whenever" could not be parsed'))).toBe(true);
    expect(p.some(x => x.includes('loadType "barbell" invalid'))).toBe(true);
  });
  it('rejects invalid JSON, non-objects, bad weekdays, missing name/days', () => {
    expect(problems('{not json')).toHaveLength(1);
    expect(problems([1])).toEqual(['The file must be a JSON object']);
    expect(problems({ name: 'x', days: { funday: { exercises: [] } } })).toContain('days.funday: not a weekday (use lowercase monday…sunday)');
    expect(problems({ days: {} })).toContain('"name" (string) is required');
    expect(problems({ name: 'x' })).toContain('"days" (object keyed by weekday) is required');
  });
  it('rejects duplicate exercise ids', () => {
    const f = base() as { days: Record<string, { exercises: Record<string, unknown>[] }> };
    f.days.tuesday = { exercises: [{ id: 'a', name: 'B', sets: 3, repsMin: 8, repsMax: 12, rest: '90s', loadType: 'stack' }] };
    expect(problems(f).some(x => x.startsWith('duplicate exercise id "a"'))).toBe(true);
  });
  it('warns, not errors, on collisions with existing programs, missing loadType and unpaired SS', () => {
    const f = base() as { days: { monday: { exercises: Record<string, unknown>[] } } };
    delete f.days.monday.exercises[0]!.loadType;
    f.days.monday.exercises[0]!.name = 'SS-A Lonely';
    const { warnings } = parseProgramJSON(f, { existingExerciseIds: new Set(['a']) });
    expect(warnings.some(w => w.includes('assumed "stack"'))).toBe(true);
    expect(warnings.some(w => w.includes('already exists in another program'))).toBe(true);
    expect(warnings.some(w => w.includes('unpaired SS-A'))).toBe(true);
  });
  it('treats an empty exercises array as a rest day with a warning', () => {
    const f = base() as { days: Record<string, unknown> };
    f.days.friday = { isRest: true, exercises: [] };
    const { program, warnings } = parseProgramJSON(f);
    expect(program.days.friday).toBeUndefined();
    expect(warnings.some(w => w.startsWith('days.friday'))).toBe(true);
  });
});
