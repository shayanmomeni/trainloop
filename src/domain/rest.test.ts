import { describe, expect, it } from 'vitest';
import { parseRestSeconds, formatRest } from './rest';

describe('parseRestSeconds', () => {
  it('takes the upper bound of a range', () => {
    expect(parseRestSeconds('2-3min')).toBe(180);
    expect(parseRestSeconds('60-90s')).toBe(90);
    expect(parseRestSeconds('2–3 min')).toBe(180);
    expect(parseRestSeconds('60 to 90 sec')).toBe(90);
  });
  it('parses single values and units', () => {
    expect(parseRestSeconds('45s')).toBe(45);
    expect(parseRestSeconds('2 min')).toBe(120);
    expect(parseRestSeconds('90s')).toBe(90);
    expect(parseRestSeconds('1.5min')).toBe(90);
    expect(parseRestSeconds('75s')).toBe(75);
  });
  it('accepts zero rest (superset partner)', () => {
    expect(parseRestSeconds('0s')).toBe(0);
    expect(parseRestSeconds('0')).toBe(0);
    expect(parseRestSeconds('none')).toBe(0);
  });
  it('rejects garbage', () => {
    expect(parseRestSeconds('')).toBeNull();
    expect(parseRestSeconds('as needed')).toBeNull();
    expect(parseRestSeconds('3')).toBeNull();
  });
});

describe('formatRest', () => {
  it('formats whole minutes, seconds and mixed', () => {
    expect(formatRest(180)).toBe('3 min');
    expect(formatRest(90)).toBe('90 s');
    expect(formatRest(150)).toBe('2:30 min');
    expect(formatRest(0)).toBe('none');
  });
});
