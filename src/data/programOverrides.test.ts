import { describe, expect, it } from 'vitest';
import { parseProgramJSON, programToJSON } from './import/programImport';
import { applyOverridesToProgram, applyOverridesToSession } from './programOverrides';
import { createSession } from '@/features/session/sessionLogic';
import { DEFAULT_SETTINGS } from '@/domain/types';
import { suggestNext } from '@/domain/progression';

const program = parseProgramJSON({ name: 'T', days: { monday: { exercises: [
  { id: 'a', name: 'Press', sets: 3, repsMin: 6, repsMax: 10, rest: '2min', loadType: 'plate' },
  { id: 'b', name: 'Row', sets: 3, repsMin: 8, repsMax: 12, rest: '90s', loadType: 'stack' },
] } } }, { id: 'p', now: 1 }).program;

describe('applyOverridesToProgram', () => {
  it('sets and clears v8 fields on the right exercise and round-trips through export', () => {
    const p1 = applyOverridesToProgram(program, 'a', { increment: 1.25, targetRir: 1, confirmTwice: true });
    const a = p1.days.monday!.exercises[0]!;
    expect(a).toMatchObject({ increment: 1.25, targetRir: 1, confirmTwice: true });
    expect(p1.days.monday!.exercises[1]!.increment).toBeUndefined();
    const exported = JSON.parse(programToJSON(p1)) as { days: { monday: { exercises: Record<string, unknown>[] } } };
    expect(exported.days.monday.exercises[0]).toMatchObject({ increment: 1.25, targetRir: 1, confirmTwice: true });
    const p2 = applyOverridesToProgram(p1, 'a', { increment: null, confirmTwice: false });
    expect(p2.days.monday!.exercises[0]!.increment).toBeUndefined();
    expect(p2.days.monday!.exercises[0]!.confirmTwice).toBeUndefined();
    expect(p2.days.monday!.exercises[0]!.targetRir).toBe(1);
    expect(applyOverridesToProgram(program, 'zzz', { increment: 5 })).toBe(program);
  });
});

describe('applyOverridesToSession', () => {
  it('updates the open session snapshot so the engine uses it immediately, never a finished one', () => {
    const s = createSession(program, 'monday', '2026-10-05', DEFAULT_SETTINGS, 1);
    const s1 = applyOverridesToSession(s, 'a', { increment: 1.25 });
    expect(s1.exercises[0]!.snapshot.increment).toBe(1.25);
    const sug = suggestNext([{ sessionId: 'x', date: '2026-09-28', deload: false, snapshot: s1.exercises[0]!.snapshot,
      sets: [1, 2, 3].map(() => ({ kind: 'working' as const, load: 40, reps: 10, rir: 2, failed: false, loggedAt: 0 })) }], s1.exercises[0]!.snapshot, DEFAULT_SETTINGS);
    expect(sug.load).toBe(41.25);
    const done = { ...s, finishedAt: 5 };
    expect(applyOverridesToSession(done, 'a', { increment: 1.25 })).toBe(done);
  });
  it('does not touch targetRir on a deload session (it is already +2)', () => {
    const s = createSession(program, 'monday', '2026-10-05', { ...DEFAULT_SETTINGS, deload: { active: true, since: '2026-10-05' } }, 1);
    const s1 = applyOverridesToSession(s, 'a', { targetRir: 0 });
    expect(s1.exercises[0]!.snapshot.targetRir).toBe(4);
  });
});
