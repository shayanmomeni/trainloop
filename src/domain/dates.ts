// Local-time ISO date helpers (ported from v1 utils.js). All dates in storage
// are "YYYY-MM-DD" strings interpreted in the device's local time zone.
import type { DayKey } from './types';

const DOW: DayKey[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function isValidISODate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return isoDate(parseISODate(s)) === s;
}

export function shiftISO(s: string, days: number): string {
  const d = parseISODate(s);
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

export function dayKeyOf(s: string): DayKey {
  return DOW[parseISODate(s).getDay()] ?? 'monday';
}

export function todayKey(): DayKey {
  return DOW[new Date().getDay()] ?? 'monday';
}

/** Monday of the ISO week containing `s`. */
export function weekStartOf(s: string): string {
  const d = parseISODate(s);
  const dow = d.getDay(); // 0 = Sunday
  const back = dow === 0 ? 6 : dow - 1;
  d.setDate(d.getDate() - back);
  return isoDate(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86400000);
}

export function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s_-])(\S)/g, (_m, sep: string, ch: string) =>
    (sep === '_' || sep === '-' ? ' ' : sep) + ch.toUpperCase());
}

export function formatDateLong(s: string): string {
  return parseISODate(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}
