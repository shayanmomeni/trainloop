import { describe, expect, it } from 'vitest';
import { bodyweightStats, cardioInWeek, cardioMinutes, checkInForWeek, emptyCheckIn } from './checkin';
import type { BodyweightLog, CardioLog } from './types';

const bw = (date: string, weightKg: number): BodyweightLog => ({ date, schemaVersion: 2, weightKg });

describe('bodyweightStats', () => {
  it('computes the 7-day average, the previous window and the delta', () => {
    const logs = [
      bw('2026-09-22', 81), bw('2026-09-25', 80.6), bw('2026-09-28', 80.2),
      bw('2026-09-30', 80), bw('2026-10-03', 79.6), bw('2026-10-05', 79.2),
    ];
    const s = bodyweightStats(logs, '2026-10-05');
    expect(s.latest?.weightKg).toBe(79.2);
    expect(s.avg7).toBe(79.6);        // 30 Sep, 3 Oct, 5 Oct
    expect(s.prevAvg7).toBe(80.6);    // 22, 25, 28 Sep
    expect(s.delta).toBe(-1);
  });
  it('handles no data', () => {
    expect(bodyweightStats([], '2026-10-05')).toEqual({ latest: null, avg7: null, prevAvg7: null, delta: null });
  });
});

describe('check-in / cardio', () => {
  it('finds the check-in by any date in the week', () => {
    const c = { ...emptyCheckIn('2026-10-05'), fatigue: 4 };
    expect(checkInForWeek([c], '2026-10-11')?.fatigue).toBe(4);
    expect(checkInForWeek([c], '2026-10-12')).toBeNull();
  });
  it('sums cardio minutes inside the week', () => {
    const list: CardioLog[] = [
      { date: '2026-10-04', schemaVersion: 2, type: 'walk', minutes: 40 },
      { date: '2026-10-06', schemaVersion: 2, type: 'walk', minutes: 45 },
      { date: '2026-10-09', schemaVersion: 2, type: 'bike', minutes: 30 },
    ];
    const w = cardioInWeek(list, '2026-10-05');
    expect(w.map(c => c.date)).toEqual(['2026-10-06', '2026-10-09']);
    expect(cardioMinutes(w)).toBe(75);
  });
});
