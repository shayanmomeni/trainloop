# Trainloop

Personal workout tracker — React PWA, CDN-only (no build step).

## File layout (post-Phase-1 refactor)

```
index.html              # Shell only: meta + script tags in load order
manifest.json
sw.js                   # Service worker — bump VERSION when shipping renames
src/
  styles.css            # All CSS (CSS vars at top)
  data/programs.js      # PROGRAM, DAY_ORDER, EFFORT_LEVELS (edit this to change the program)
  lib/utils.js          # isoDate, getCurrentDay, formatWeight
  lib/storage.js        # IDB + LS/SS mirror, INITIAL_DATA schema, HISTORY_CAP=50
  lib/logic.js          # suggestNext (progression rules)
  components/
    Icon.js             # Inline SVG icon set
    Primitives.js       # NumberStepper, EffortButtons
    WorkingSet.js       # WarmupRow, SetRow
    ExerciseCard.js
    RestDayScreen.js
    GarminModal.js
    EffortInfoModal.js
    SessionBottomBar.js
    DayPicker.js
    PasswordGate.js
    TrainTab.js
    StatsTab.js
    ExportTab.js
    App.js              # Root component + ReactDOM render call
```

## Where to edit what

- **Change the program** → `src/data/programs.js` only.
- **Change suggestion rules** → `src/lib/logic.js` only.
- **Fix a storage bug or add a new collection** → `src/lib/storage.js` (then update `INITIAL_DATA` + `mergeWithInitial`).
- **Tweak styles** → `src/styles.css`.

## Module pattern

Every module is a classic `<script type="text/babel">` wrapped in an IIFE so its top-level `const`s don't collide across files. Anything one module needs from another is attached to `window.TL.*`. Load order is set in `index.html`.

## Data shape (single `trainloop-data` blob in IndexedDB)

```js
{
  version: 2,
  sessions:     { "YYYY-MM-DD:<day>": { date, day, startTime, exercises:[...], garmin } },
  restDays:     { "YYYY-MM-DD:<day>": { date, day, activity, duration, ..., homeRoutine, notes } },
  history:      { "<exercise.id>": [{ date, loadType, sets:[...] }, ...] },  // capped at HISTORY_CAP (50)
  dailyMetrics: { "YYYY-MM-DD": { activeKcal, totalKcal, steps, restingHr, hrvStatus, bodyBattery, sleepHours, caloriesEaten, notes } },
  blocks:       {},   // reserved (Phase 2.1)
  measurements: {},   // reserved (Phase 2.3)
  bannerState:  {},   // dismissed banners (history-cap warning, etc)
}
```

Triple-mirror persistence: every write hits IndexedDB → localStorage → sessionStorage. Reads cascade in the same order before falling back to `INITIAL_DATA`.

## Deploy

GitHub Pages from `main` root. ~60s to live.

## Local dev

**Must be served**, not opened via `file://` — the split scripts are fetched by Babel-standalone at runtime. Any static server works:

```
python -m http.server 8000        # then open http://localhost:8000
# or: npx serve .
```

## Debugging

- Service-worker cache misbehaving after a deploy → DevTools → Application → Service Workers → Unregister, then hard-reload.
- Wiped data unexpectedly → check `localStorage['trainloop-data']` and `sessionStorage['trainloop-data']` — they mirror IDB and should match.
- "Cannot read properties of undefined (reading 'Icon')" or similar → script load order in `index.html` is the truth; leaf files (Icon, Primitives) must load before any file that references them.
