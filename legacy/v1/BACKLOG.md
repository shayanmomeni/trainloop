# Backlog — deferred audit findings

From the 2026-06-12 platform logic audit. Each item was confirmed in code and
deliberately deferred; numbering matches the audit report.

## Data integrity

- **1.6 — Duplicate exercise ids in imported plans.** `validateProgramJSON`
  (`src/lib/blocks.js`) doesn't enforce id uniqueness within a plan or against
  built-in ids. Duplicates merge/clobber history buckets (history is keyed by
  `ex.id` only) and collide as React keys (`src/components/TrainTab.js`
  `key={ex.id}`). Fix: uniqueness check at import; consider namespacing
  history keys per program.
- **1.7 — Block deletion orphans rest days and measurements.** The
  reassign/unassigned UI (`src/components/ProfileTab.js`, `orphanedSessions`)
  only covers sessions; `restDays[*].blockId` and `measurements[*].blockId`
  dangle forever with no surface to fix them. `cleanupUntitledBlocks`
  (`src/lib/blocks.js`) also ignores measurement references. Fix: extend the
  unassigned UI or clear dependents' blockId at delete time.

## Wrong advice / calculations

- **2.7 — Custom plan with missing day keys silently falls back to built-in.**
  `App.js` (`activeProgramDays?.[day] || PROGRAM[day]`) and `DayPicker.js`
  serve the built-in day for weekdays the imported plan doesn't define; sets
  logged there vanish from volume-vs-target (def resolution via the custom
  programRef finds no day). Fix: synthetic "no workout defined" rest day, or
  require all 7 day keys at import.
- **2.9 — Overlapping phase date ranges.** `getActiveBlock`
  (`src/lib/blocks.js`) picks the first covering block in object-insertion
  order; `BlockEditModal` never validates overlap. Fix: sort covering
  candidates by startDate descending and warn on overlapping save.
- **2.12 — Replacement history buckets are second-class.** Per-exercise
  progression (`src/components/StatsTab.js`, `allExercises`) iterates program
  definitions only, so `replacement:*` buckets never appear in Stats; the
  history-cap banner (`src/components/ProfileTab.js`, `findOverCapExercise`)
  shows the raw key as the name. `handleSetDelete` (`src/components/App.js`)
  can also leave an empty-array bucket behind. Fix: synthesize Stats rows
  from the replacement metadata stored on each entry; drop empty buckets.

## Display / minor

- **3.2 (residual) — Midnight staleness.** `today` is computed at render time
  with no timer in `App.js`; an app left open across midnight shows yesterday
  as current (no TODAY pill, stale day pick) until the next re-render. The
  `isToday != null` fallback in `TrainTab.js` is dead code (the prop is always
  a boolean). Fix: minute-level ticker or visibilitychange listener in App.
- **3.6a — "Day 1" for future-dated phases.** `ActivePhaseCard`
  (`src/components/ProfileTab.js`) renders `Day {dayN || 1}`; a block starting
  in the future should say "starts in N days".
- **3.6b — Two same-date sessions collapse to one calendar cell.**
  `StatsTab.js` `sessionsByDate` is last-write-wins; `handleJumpToDate`
  (`App.js`) opens the first match.
- **3.6c — Session bar pct can exceed 100%.** `SessionBottomBar.js` `allDone`
  uses strict equality, so ghost sets beyond the program count make the big
  FINISH button unreachable. Use `>=` and clamp pct.
- **3.6d — Dead/bypassed guards.** `App.js` `handleSetSave`'s
  `if (!sess) return prev` after lazy-create is unreachable; the full-data
  import (`ProfileTab.js` DataControls `doImport`) bypasses all program
  validation.
- **3.6e — Text export ignores replacements.** `ExportTab.js` exports replaced
  exercises under the original name/loadType.
- **3.6f — Legacy garmin objects could print `undefined` in text export.**
  `ExportTab.js` garmin line assumes all keys exist.
- **3.6g — Hardcoded client-side password.** `storage.js` `PASSWORD = 'shyn'`
  is visible in source; auth is a localStorage flag. Obfuscation, not
  security — fine for a personal app, just don't reuse the password.
- **3.6h — `saveAll` called inside the `setData` updater.** `App.js`
  `updateData` runs a side effect in a state updater (double-fires under
  StrictMode). Move persistence to a `useEffect` on `data`.

## Found during post-fix verification (2026-06-12, headless run)

- **V1 — Desktop-mouse long-press self-closes the sheet.** With a mouse,
  releasing the button after the EditDeleteSheet opens lands a click on the
  backdrop (which now covers the row) and closes the sheet instantly. Touch
  is unaffected (long-press suppresses the synthetic click). Pre-existing.
  Fix idea: ignore backdrop clicks for ~300ms after the sheet opens.
- **V2 — SetRow/card local state survives date switches.** `SetRow`'s
  `editing` state initializes from `!set` and never re-syncs, so stepping
  between dates can show a saved set as an open edit form (and cards stay
  expanded) until a reload remounts them. Pre-existing. Fix idea: key the
  exercise cards by `${viewDate}:${exercise.id}` so date changes remount.
