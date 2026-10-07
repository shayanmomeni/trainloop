import { describe, expect, it } from 'vitest';
import { FEATURES, initialTab } from './firstRun';

describe('first run', () => {
  it('opens Programs while no program exists, otherwise keeps the current tab', () => {
    expect(initialTab(0, 'train')).toBe('programs');
    expect(initialTab(0, 'settings')).toBe('programs');
    expect(initialTab(1, 'train')).toBe('train');
    expect(initialTab(3, 'history')).toBe('history');
  });
  it('ships with the v1 migration screen switched off', () => {
    expect(FEATURES.v1Migration).toBe(false);
  });
});
