import { describe, expect, it } from 'vitest';
import { buildCoachReport } from './report';
import { parseProgramJSON } from '@/data/import/programImport';
import { createSession, withFinished, withSetLogged, withSkipped, withSwap } from '@/features/session/sessionLogic';
import { DEFAULT_SETTINGS, type SetLog } from './types';

const program = { ...parseProgramJSON({ name: '5-DAY UL+DELTS v7', days: {
  monday: { code: 'd1', label: 'MON', title: 'UPPER A', exercises: [
    { id: 'press', name: 'Incline Press (neutral grip)', sets: 3, repsMin: 6, repsMax: 10, rest: '2-3min', loadType: 'plate', warmup: true, notes: 'Upper chest priority.' },
    { id: 'row', name: 'Chest-supported Row', sets: 3, repsMin: 8, repsMax: 12, rest: '90s', loadType: 'stack' },
    { id: 'pull', name: 'Pull-ups', sets: 3, repsMin: 5, repsMax: 10, rest: '2min', loadType: 'bodyweight' },
  ] },
  thursday: { code: 'd2', label: 'THU', title: 'LEGS', exercises: [
    { id: 'legpress', name: '45° Leg Press', sets: 4, repsMin: 8, repsMax: 12, rest: '2-3min', loadType: 'plate', warmup: true, notes: 'Not below 90°.' },
  ] },
} }, { id: 'p', now: 1 }).program, active: true };

const w = (load: number, reps: number, rir: number, failed = false): SetLog => ({ kind: 'working', load, reps, rir, failed, loggedAt: 1 });
const T = Date.UTC(2026, 9, 5, 16, 0, 0); // 2026-10-05 16:00 UTC

describe('buildCoachReport', () => {
  it('produces the full weekly markdown (golden)', () => {
    // previous week: press qualified → this week it should suggest a load bump after another qualifying session
    let prev = { ...createSession(program, 'monday', '2026-09-28', DEFAULT_SETTINGS, T - 7 * 86400000), id: 'prev' };
    for (const s of [w(40, 10, 2), w(40, 10, 2), w(40, 10, 1)]) prev = withSetLogged(prev, 'press', s);
    prev = withFinished(prev, T - 7 * 86400000 + 55 * 60000, { text: '', pain: '', sleep: null, energy: null });

    let mon = { ...createSession(program, 'monday', '2026-10-05', DEFAULT_SETTINGS, T), id: 'mon' };
    for (const s of [w(42.5, 10, 2), w(42.5, 10, 2), w(42.5, 10, 2)]) mon = withSetLogged(mon, 'press', s);
    for (const s of [w(60, 12, 2), w(60, 11, 1), w(60, 10, 0)]) mon = withSetLogged(mon, 'row', s);
    mon = withSkipped(mon, 'pull', true);
    mon = withFinished(mon, T + 62 * 60000, { text: 'felt strong', pain: 'left shoulder twinge on row', sleep: 7, energy: 8 }, { durationMin: 62, avgHr: 128, maxHr: 161 });

    let thu = { ...createSession(program, 'thursday', '2026-10-08', DEFAULT_SETTINGS, T + 3 * 86400000), id: 'thu' };
    thu = withSwap(thu, 'legpress', { name: 'Hack Squat', loadType: 'plate', muscles: ['quads', 'glutes'] });
    for (const s of [w(50, 8, 2), w(50, 7, 1), w(50, 6, 0, true)]) thu = withSetLogged(thu, 'custom:hack-squat', s);
    thu = withFinished(thu, T + 3 * 86400000 + 48 * 60000, { text: '', pain: '', sleep: 6.5, energy: 6 });

    const md = buildCoachReport({
      weekStart: '2026-10-05',
      sessions: [prev, mon, thu],
      programs: [program],
      bodyweight: [
        { date: '2026-09-29', schemaVersion: 2, weightKg: 80.4 }, { date: '2026-10-02', schemaVersion: 2, weightKg: 80.0 },
        { date: '2026-10-06', schemaVersion: 2, weightKg: 79.6 }, { date: '2026-10-09', schemaVersion: 2, weightKg: 79.2 },
      ],
      checkins: [{ weekStart: '2026-10-05', schemaVersion: 2, sleepAvgHours: 7, hrvStatus: 'balanced', fatigue: 5, backPain: 1, adherencePct: 80, notes: 'busy week at work', updatedAt: 1 }],
      cardio: [{ date: '2026-10-07', schemaVersion: 2, type: 'walk', minutes: 45 }],
      settings: DEFAULT_SETTINGS,
      now: T + 6 * 86400000,
    });

    expect(md).toContain('# Coach report — week 2026-10-05 → 2026-10-11');
    expect(md).toContain('Program: 5-DAY UL+DELTS v7 · Deload: no · Sessions: 2');
    expect(md).toContain('Incline Press (neutral grip) — top set 42.5 kg/side × 10 @ RIR 2 · 3 sets (42.5×10@2, 42.5×10@2, 42.5×10@2)');
    expect(md).toContain('- Pull-ups — skipped');
    expect(md).toContain('Hack Squat _(swap for 45° Leg Press)_ — top set 50 kg/side × 8 @ RIR 2 · 3 sets (50×8@2, 50×7@1, 50×6@F)');
    expect(md).toContain('- Watch: avg HR 128 · max 161');
    expect(md).toContain('⚠ pain: left shoulder twinge on row · sleep 7 h · energy 8/10 · felt strong');
    expect(md).toContain('↑ **Incline Press (neutral grip)** (6–10 @ RIR 2): Go to 45 kg/side');
    expect(md).toContain('↓ **Hack Squat**');
    expect(md).toContain('| Chest | 3 |');
    expect(md).toContain('| Back | 3 |');
    expect(md).toContain('| Quads | 3 |');
    expect(md).toContain('7-day average **79.4 kg** (-0.8 vs previous week)');
    expect(md).toContain('Sleep avg: 7 h · HRV: balanced · Fatigue: 5/10 · Back pain: 1/10 · Adherence: 80 %');
    expect(md).toContain('- Cardio: 10-07 walk 45 min (45 min total)');
    expect(md).toMatchSnapshot();
  });

  it('handles an empty week', () => {
    const md = buildCoachReport({ weekStart: '2026-10-12', sessions: [], programs: [], bodyweight: [], checkins: [], cardio: [], settings: DEFAULT_SETTINGS, now: T });
    expect(md).toContain('_No sessions logged this week._');
    expect(md).toContain('_Nothing to suggest');
    expect(md).toContain('_Not filled in._');
  });
});
