import { describe, expect, it } from 'vitest';
import { groupForDisplay, pairSupersets, parseSupersetPrefix } from './supersets';

describe('parseSupersetPrefix', () => {
  it('strips SS-A / SS-B prefixes', () => {
    expect(parseSupersetPrefix('SS-A Lateral Raise')).toEqual({ role: 'A', name: 'Lateral Raise' });
    expect(parseSupersetPrefix('SS-B  Face Pull ')).toEqual({ role: 'B', name: 'Face Pull' });
    expect(parseSupersetPrefix('ss-a lower case')).toEqual({ role: 'A', name: 'lower case' });
  });
  it('leaves normal names alone', () => {
    expect(parseSupersetPrefix('Leg Press')).toEqual({ role: null, name: 'Leg Press' });
    expect(parseSupersetPrefix('SSB Bar Squat')).toEqual({ role: null, name: 'SSB Bar Squat' });
  });
});

describe('pairSupersets', () => {
  it('pairs consecutive A then B', () => {
    const r = pairSupersets([
      { index: 0, role: null }, { index: 1, role: 'A' }, { index: 2, role: 'B' }, { index: 3, role: null },
    ], 'd1');
    expect(r.warnings).toEqual([]);
    expect(r.groups.get(1)).toEqual({ id: 'd1-ss1', role: 'A' });
    expect(r.groups.get(2)).toEqual({ id: 'd1-ss1', role: 'B' });
    expect(r.groups.has(0)).toBe(false);
  });
  it('warns on unpaired prefixes and treats them as singles', () => {
    const r = pairSupersets([{ index: 0, role: 'A' }, { index: 1, role: null }, { index: 2, role: 'B' }], 'd1');
    expect(r.groups.size).toBe(0);
    expect(r.warnings).toHaveLength(2);
  });
  it('honours explicit v8 groups', () => {
    const r = pairSupersets([
      { index: 0, role: null, explicitGroup: 'arms' }, { index: 1, role: null }, { index: 2, role: null, explicitGroup: 'arms' },
    ], 'd1');
    expect(r.groups.get(0)).toEqual({ id: 'arms', role: 'A' });
    expect(r.groups.get(2)).toEqual({ id: 'arms', role: 'B' });
  });
});

describe('groupForDisplay', () => {
  it('returns pairs and singles in order', () => {
    const exs = [{ n: 1, superset: null }, { n: 2, superset: 'x' }, { n: 3, superset: 'x' }, { n: 4, superset: null }];
    expect(groupForDisplay(exs).map(g => g.map(e => e.n))).toEqual([[1], [2, 3], [4]]);
  });
});
