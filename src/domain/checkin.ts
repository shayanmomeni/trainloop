// Weekly check-in + bodyweight helpers used by the Body screen and the report.
import type { BodyweightLog, CardioLog, WeeklyCheckIn } from './types';
import { SCHEMA_VERSION } from './types';
import { shiftISO, weekStartOf } from './dates';
import { rollingAverage } from './volume';

export function emptyCheckIn(weekStart: string): WeeklyCheckIn {
  return { weekStart, schemaVersion: SCHEMA_VERSION, sleepAvgHours: null, hrvStatus: 'unknown', fatigue: null, backPain: null, adherencePct: null, notes: '', updatedAt: 0 };
}

export function checkInForWeek(checkins: WeeklyCheckIn[], anyDateInWeek: string): WeeklyCheckIn | null {
  const ws = weekStartOf(anyDateInWeek);
  return checkins.find(c => c.weekStart === ws) ?? null;
}

export interface BodyweightStats {
  latest: BodyweightLog | null;
  avg7: number | null;          // 7-day average ending at `endDate`
  prevAvg7: number | null;      // the 7 days before that
  delta: number | null;         // avg7 − prevAvg7
}

export function bodyweightStats(logs: BodyweightLog[], endDate: string): BodyweightStats {
  const pts = logs.map(b => ({ date: b.date, value: b.weightKg }));
  const avg7 = rollingAverage(pts, endDate, 7);
  const prevAvg7 = rollingAverage(pts, shiftISO(endDate, -7), 7);
  const upTo = logs.filter(b => b.date <= endDate).sort((a, b) => a.date.localeCompare(b.date));
  return {
    latest: upTo[upTo.length - 1] ?? null,
    avg7, prevAvg7,
    delta: avg7 !== null && prevAvg7 !== null ? +(avg7 - prevAvg7).toFixed(2) : null,
  };
}

export function cardioInWeek(cardio: CardioLog[], weekStart: string): CardioLog[] {
  const end = shiftISO(weekStart, 6);
  return cardio.filter(c => c.date >= weekStart && c.date <= end).sort((a, b) => a.date.localeCompare(b.date));
}

export function cardioMinutes(list: CardioLog[]): number {
  return list.reduce((n, c) => n + c.minutes, 0);
}
