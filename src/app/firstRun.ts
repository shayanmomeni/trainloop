// First-run behaviour (ADR-25). v2 starts with an empty database; the v1→v2
// migration code is kept but its screen is switched off.
import type { Tab } from '@/data/store';

export const FEATURES = {
  /** Show the v1 migration screen on launch and the "Open migration" button in Settings. */
  v1Migration: false,
} as const;

/** With no program stored, the app opens on Programs so the first action is an import. */
export function initialTab(programCount: number, current: Tab): Tab {
  return programCount === 0 ? 'programs' : current;
}
