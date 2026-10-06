# 00 — Audit of Trainloop v1 (read-only)

Date: 2026-10-06. Scope: every tracked file in the repo at `d90cdc5` (main), plus the live deployment at `https://shayanmomeni.github.io/trainloop/`. No code was changed.

## 1. Verdict in five lines

- The app works and has real data in it. 84 commits since 14 May 2026, last ship 15 Aug 2026. Live site serves cache `trainloop-v53`, identical to HEAD.
- The feature set is broader than the v2 master prompt assumes (phases/blocks, Garmin check-in, measurements with photos, home routine, in-session swap/add) but is missing the v2 core: rest timer, deload mode, supersets, RIR, Coach Report, program file import, tests.
- The architecture (CDN React + Babel-standalone, ~8,000 lines across 24 IIFE scripts on `window.TL`) has hit its ceiling: no types, no tests, no modules, and a 600 KB Babel compile on every cold start.
- There is one latent data-integrity bug the v2 migration must fix: the built-in program was swapped in place on 8 Jul 2026 (Beach Body Cut v3 → WAR MODE v4.1) under the same id `cut_v3`, so every session logged 16 May – 8 Jul now resolves against the wrong exercise list (§6.1).
- Theme conflict to resolve in Phase 1: the master prompt says "dark Chalk theme"; the shipped Chalk is light by design (handoff spec §0), with a dark "Slate" token set defined but never implemented.

## 2. Repository map

39 tracked files, no build step, no `package.json`, no tests, no CI. Node 24 and npm 11 are available on the machine.

| Path | Lines | Role |
|---|---|---|
| `index.html` | 71 | Shell: meta, CDN React 18.3.1 + ReactDOM + Babel-standalone 7.24.7, 24 `<script type="text/babel">` tags in dependency order, SW registration with auto-reload on `controllerchange`. |
| `manifest.json` | 32 | PWA manifest. `start_url: ./`, standalone, portrait. Still carries the v1 dark colours (`#212121`) while `index.html` theme-color is light (`#ECEAE3`). |
| `sw.js` | 83 | Service worker. Network-first for HTML, cache-first for everything else, precache list of all 30 assets, `VERSION = 'trainloop-v53'` bumped by hand on each deploy. |
| `icons/icon.svg` | 13 | The only icon. Lime-on-dark "TL" monogram (pre-Chalk branding). |
| `src/styles.css` | 668 | All CSS. Chalk tokens at top plus a block of legacy aliases (`--mute`, `--amber-text`, …) still referenced by inline styles. |
| `src/data/programs.js` | 104 | Hard-coded built-in program (WAR MODE v4.1, 6 days), `DAY_ORDER`, `EFFORT_LEVELS`, `HOME_ROUTINE`. |
| `src/lib/utils.js` | 41 | Local-time ISO date helpers, `titleCase`, `formatWeight`. |
| `src/lib/storage.js` | 113 | IndexedDB + localStorage + sessionStorage triple mirror, `INITIAL_DATA` schema, `mergeWithInitial`, password constant. |
| `src/lib/logic.js` | 230 | `suggestNext` progression engine (effort-label based, three modes). |
| `src/lib/blocks.js` | 347 | Training blocks (phases), built-in block seeds, load-time cleanups, program lookup, `validateProgramJSON`. |
| `src/components/App.js` | 662 | Root: auth gate, tab router, all data mutations (set/warm-up save+delete, finish, replace, add-extra, rest day), persistence. |
| `src/components/TrainTab.js` | 202 | Day picker + date stepper + exercise card list + auto-advance orchestration + added exercises + "Workout logged" pill. |
| `src/components/ExerciseCard.js` | 240 | One exercise: suggestion, last session, warm-up rows, set rows, swap modal, reasoning modal. |
| `src/components/WorkingSet.js` | 128 | `WarmupRow` (tap-to-check) and `SetRow` (steppers + effort = save). |
| `src/components/Primitives.js` | 231 | `NumberStepper` (fine/coarse long-press, tap-to-type), `EffortButtons`, `useLongPress`, `Toast` + `window.TL.toast`. |
| `src/components/SessionBottomBar.js` | 51 | "N of M sets", elapsed ticker, progress bar, Finish button. |
| `src/components/EndSessionModal.js` | 94 | Finish sheet: Garmin duration/HR/kcal/zone4/recovery/notes. |
| `src/components/ReplaceExerciseModal.js` | 120 | In-session swap and "+ Add exercise" form (name, load type, body part). |
| `src/components/EditDeleteSheet.js` | 61 | Generic bottom sheet with inline delete confirmation. |
| `src/components/RestDayScreen.js` | 107 | Rest-day cardio/walk log + home-routine toggle. |
| `src/components/DayPicker.js` | 30 | Sat→Fri pills from the active plan. |
| `src/components/StatsTab.js` | 524 | Dashboard: body-weight vs 75 kg target, 30-day calendar, weekly volume vs plan, per-exercise progression, effort distribution, Garmin intensity. |
| `src/components/ExportTab.js` | 107 | Text summary (coach format from the original spec) and full-JSON dump, copy to clipboard. |
| `src/components/ProfileTab.js` | 1,617 | Identity, daily check-in (Garmin JSON paste), measurements, phases CRUD + drill-in, plan import/export/delete, orphan-session reassignment, backup restore, data controls (export/import/clear). |
| `src/components/MeasurementsTab.js` | 281 | Weekly body data with resized base64 photos, weight/waist charts. Mounted inside Profile. |
| `src/components/HomeRoutineTab.js` | 128 | 6-item mobility checklist, streak, 7-day dots. |
| `src/components/Charts.js` | 99 | Hand-rolled SVG `LineChart` + `BarRow`. |
| `src/components/Icon.js`, `EffortInfoModal.js`, `PasswordGate.js` | 42 / 52 / 47 | Inline SVG icons, effort explainer, password screen. |
| `README.md` | 62 | Out of date: lists `GarminModal.js`, omits blocks/programs/profile, documents schema `version: 2` without `profile/blocks/programs/measurements/homeRoutine/seedFlags`. |
| `BACKLOG.md` | 74 | 17 deferred findings from a June audit. All still open; reproduced in §7. |
| `Trainloop_v2_Build_Spec.md`, `Claude_Code_Build_Spec_DeLoop.md` | 205 / 242 | Historical specs (May 2026). Superseded by the master prompt. |
| `design/*.dc.html` (3), `design/handoff-spec.md` | 1,279 / 96 | Chalk design prototypes and the implementation contract the June redesign followed. The `.dc.html` files reference a `./support.js` that is not in the repo, so they don't render standalone. |

## 3. Runtime, PWA and deploy

- **Stack**: React 18 UMD from unpkg, JSX compiled in the browser by Babel-standalone. Each file is an IIFE that reads from and writes to `window.TL.{utils,storage,logic,blocks,components}`. Load order in `index.html` is the dependency graph; a wrong order throws "cannot read property of undefined" at startup.
- **Cold start cost**: ~600 KB Babel plus ~230 KB React, then ~8,000 lines of JSX compiled on every load (the service worker caches the sources, not the compiled output). The master prompt's "<1 s repeat cold start" target is not achievable with this setup.
- **Offline**: works. All 30 assets are precached; HTML is network-first with cache fallback. The three CDN scripts are **not** precached (cross-origin requests are skipped by the fetch handler), so they rely on the browser HTTP cache. A fresh install or an evicted HTTP cache with no network shows a blank page. This is a real gym risk and is the single biggest argument for bundling.
- **Install**: manifest is valid but references `icons/icon-192.png` and `icons/icon-512.png`, which do not exist in the repo and return 404 on the live site (verified). iOS reads `apple-touch-icon` → also 404, so the home-screen icon is a screenshot fallback. Lighthouse PWA would fail on installability.
- **Deploy**: push to `main`, GitHub Pages serves the root. No action, no build. SW `VERSION` must be bumped manually, and the auto-reload-on-controllerchange script in `index.html` handles the stale-cache-after-deploy case.
- **iOS specifics already handled**: `viewport-fit=cover`, safe-area padding on header/tab bar/sheets, `user-scalable=no`, `-webkit-tap-highlight-color`, standalone status-bar style.
- **Auth**: password `shyn` hard-coded in `storage.js`, success stored as `localStorage['trainloop-auth']='ok'`. Obfuscation only.

## 4. Data model and storage schema (as it exists today)

### 4.1 Physical storage

- IndexedDB database `trainloop-db`, version **1**, one object store `kv` (no key path, no indexes). One record: key `trainloop-data` → the entire app state as a single JSON-serialisable object.
- Every `saveAll` writes the same stamped blob (`savedAt: Date.now()`) to IDB, then `localStorage['trainloop-data']`, then `sessionStorage['trainloop-data']`. `loadAll` reads all three and takes the one with the highest `savedAt` (added 15 Aug to fix a stale-mirror revert bug). Legacy blobs without `savedAt` tie at 0 and the IDB copy wins.
- Writes are whole-blob and unbatched: every set logged serialises and writes the full state three times. With measurement photos (≈60–100 KB base64 each) this is the main scaling risk; localStorage's ~5 MB quota will be the first thing to fail silently (`try/catch` swallows it).
- Persistence is called from inside the React state updater (`updateData` → `saveAll(next)` inside `setData`), which is a side effect in a reducer. Works in production mode; double-fires under StrictMode. BACKLOG 3.6h.

### 4.2 Logical schema (`INITIAL_DATA`, `version: 2`)

```js
{
  version: 2,                         // stored, never checked; mergeWithInitial resets to 1 if missing
  savedAt: 1723712345678,             // freshness stamp
  profile: { name, age, heightCm },
  sessions: {                         // key "YYYY-MM-DD:<weekday>"
    "2026-06-13:saturday": {
      date, day, blockId, programRef, // programRef = 'cut_v3' (built-in) or 'prog_<ts>_<rnd>'
      startTime,                      // ms, null for backfilled dates
      completed: true, completedAt,
      exercises: [                    // POSITIONAL — index i maps to programDays[day].exercises[i]
        { id, loadType,
          warmups: [ {weight,reps} | null ×3 ],
          sets:    [ {weight,reps,effort:'easy'|'good'|'limit'|'failed'} | null × sets ],
          replacement?: { customName, loadType, bodyPart, slug } }
      ],
      extras: [ { id:'push-a-extra-1', code:'ADD', name, loadType, bodyPart, slug,
                  targetSets, repsMin, repsMax, rest, warmup, note, sets:[…], warmups:[…] } ],
      garmin: { duration, avgHr, maxHr, calories, zone4Pct, recoveryHr, notes } | null
    }
  },
  restDays:  { "YYYY-MM-DD:<weekday>": { date, day, blockId, activity, duration, distance, steps, avgHr, calories, homeRoutine, notes } },
  history:   {                        // the progression engine's input; a denormalised copy of sessions
    "<exercise.id>":          [ { date, loadType, sets:[filled only] } … ],          // sorted by date, capped at 50
    "replacement:<slug>":     [ { date, loadType, sets, replacement:true, replacedExId, customName, bodyPart } … ],
    "replacement:<slug>":     [ { …, replacement:true, added:true } … ]              // added exercises share the namespace
  },
  dailyMetrics: { "YYYY-MM-DD": { date, activeKcal, totalKcal, steps, restingHr, hrvStatus, bodyBattery, sleepHours, caloriesEaten, notes } },
  blocks:    { "block_2026_05_16": { id, name, phase, startDate, endDate|null, programRef, goal, notes } },
  programs:  { "prog_<ts>_<rnd>": { id, name, description, days:{ <weekday>: { code,label,title,isRest?,exercises:[…] } } } },
  measurements: { "YYYY-MM-DD": { date, blockId, weightKg, bodyFatPct, skeletalMuscleKg, waistCm, frontPhotoBase64, sidePhotoBase64, notes } },
  homeRoutine:  { "YYYY-MM-DD": { items: { <routineId>: timestampMs } } },
  bannerState:  { historyCap: { dismissedExerciseIds: [] } },
  seedFlags:    { warModeV41: true }
}
```

Exercise definition shape (built-in and imported plans):

```js
{ id, code, name, sets, repsMin, repsMax, rest: '2-3 min' /* free text, never parsed */,
  loadType: 'stack'|'plate'|'dumbbell'|'bodyweight', bodyPart, warmup: bool,
  note /* singular */, progressionMode: 'linear'|'reps_first'|'hold'|'auto' }
```

### 4.3 Load-time migrations and cleanups (run on every start, in `App.js`)

1. `ensureBlocksMigrated`: seeds `block_2026_05_16` (Beach Body Cut v3, open-ended) if there are no blocks; seeds `block_2026_07_08` (WAR MODE v4.1, 8–26 Jul) once via `seedFlags`; back-fills `blockId` on sessions and rest days.
2. `cleanupJunkBlocks`: hard-deletes `block_2026_05_17_712` by id.
3. `cleanupUntitledBlocks`: drops unreferenced blocks named "Untitled block".
4. `cleanupEmptySessions`: drops sessions with no sets, warm-ups, Garmin data, `completed` flag or extras.

None of these are versioned, none are tested, and the `version` field is written but never read. A v2 migration should replace all of them with a single versioned, idempotent, tested step.

### 4.4 Key invariants the code relies on (and that v2 must preserve or migrate)

- `history[exerciseId]` is sorted ascending by date and the last entry is "the previous session"; the currently viewed date is filtered out at read time. The cap evicts from the front.
- A session's `exercises[i]` is interpreted through `getProgramDaysById(data, session.programRef)[session.day].exercises[i]`. Program edits, reorders, or in-place swaps silently corrupt the mapping (see §6.1).
- `history` is derived from `sessions` but is the source of truth for suggestions and Stats. The two can drift (BACKLOG 2.12, and any direct edit to `sessions`).
- Sessions are keyed `date:weekday`, so one calendar date can hold several sessions (one per day template). Stats and the date stepper assume one.

## 5. Feature inventory

### 5.1 Works (verified by reading the code and the commit history; not re-tested in the gym)

- Day picker and date stepper with lazy session creation; past/future dates need an explicit "+ Add workout".
- Set logging: weight/reps steppers with fine/coarse long-press and tap-to-type, effort tap = save, toast + haptic, saved rows open an edit/delete sheet.
- Warm-up rows at 50/70/85 % × 8/5/3 of the working weight, rounded to the equipment increment, computed live from the Set 1 draft on a first-time exercise.
- Progression suggestion with reasoning modal (three modes, FAIL → −7.5 %, rep-floor rules, bodyweight hold).
- Auto-advance: 750 ms after the final set, collapse and expand the next incomplete exercise, scroll into view; suppressed on finished sessions.
- In-session swap (history under `replacement:<slug>`) and session-scoped "+ Add exercise".
- Finish flow with Garmin entry; editing after finish is allowed and does not re-trigger auto-advance.
- Rest-day log, home routine with streak, measurements with photos, daily check-in with "Import from Claude" JSON paste.
- Phases (blocks): create/edit/end/delete, reassign orphaned sessions, restore blocks from a backup file.
- Plan import by pasting JSON (validated), export of a plan as JSON, full data export/import/clear.
- Stats dashboard (six sections) and the coach text export in the original fixed format.
- Chalk light theme steps 1–6 plus the six post-gym fixes listed in the master prompt are all **committed** (commits `c024b56` … `52e670f`, 13 Jun) and are live in v53. They are "untested in the gym" per the master prompt, not unfinished.

### 5.2 Broken or wrong today

- **Old sessions resolve against the wrong program** (§6.1). Affects every Beach Body Cut v3 session (16 May – 8 Jul).
- **PWA icons 404** on the live site; installability fails; iOS home-screen icon is a fallback screenshot.
- **Manifest colours are the old dark theme** (`#212121`) while the page is light; the splash on Android and the title bar on desktop clash.
- **Blank page when the CDN is unreachable on a device whose HTTP cache was evicted** (§3). Not reproducible on demand, but it is the failure mode that cannot be recovered in the gym.
- **Cross-midnight staleness**: `today` is computed at render time with no ticker (BACKLOG 3.2).
- **Two sessions on one date collapse** in the calendar and in jump-to-date (BACKLOG 3.6b).
- **Text export ignores replacements and extras**, and prints `undefined` for partial Garmin objects (BACKLOG 3.6e/f). Extras are also invisible to Stats progression and to the volume-vs-target count (`observedSetsThisWeek` iterates `s.exercises` only).
- **Full-data import bypasses validation** and replaces everything with one tap after a paste (BACKLOG 3.6d). There is no file picker for data import, only for backup-block restore.
- **`SetRow` local state survives date switches** (BACKLOG V2): stepping dates can show a saved set as an open form until reload.

### 5.3 Half-done

- **Chalk theme**: light tokens shipped; the dark "Slate" token column exists only in `handoff-spec.md`. `styles.css` still carries 20 legacy alias tokens used by inline styles in Stats/Profile/Measurements. `icons/icon.svg` and `manifest.json` still use the lime-on-dark v1 identity.
- **Programs**: imported plans are stored, but the built-in plan is code, not data. Changing the program means editing `programs.js` and bumping the SW. `rest` is never parsed. `bodyPart` is required for volume stats but optional in import (falls back to a name regex).
- **Progression engine**: works, but it is effort-label based and uses fixed increments (plate 1.25 kg/side, everything else 2.5 kg). The master prompt wants RIR, configurable increments per `loadType` (stack 5, plate 2.5, dumbbell 2, bodyweight +reps) and per-exercise overrides.
- **Stats "Beach body progress"** hard-codes a 75 kg target.
- **README** describes a layout and schema two phases old.

### 5.4 Not built at all (required by the v2 master prompt)

| Master prompt item | Status |
|---|---|
| Rest timer (auto-start, per-exercise `rest`, vibrate/beep, survives tab switch) | Absent. No timer code exists anywhere; `rest` is displayed as raw text ("rest 2-3 min after"). |
| Deload mode (sets −50 %, RIR +2, loads kept) | Absent. "deload" in `logic.js` means the −7.5 % load drop after a FAIL, a different concept. |
| Supersets (SS-A/SS-B pairing) | Absent. No parsing, no grouping, no UI. |
| RIR input | Absent. Four effort labels (Easy/Good/Limit/Fail) map loosely to RIR 3+/1–2/0/failed. The user's current coach JSON uses RIR in notes. |
| v7 JSON program import from a **file** | Paste-only. Validation accepts the v7 shape (it only requires `name`, `days`, and `id/name/sets/repsMin/repsMax` per exercise) but v7's `notes` is read as `note`, so coach notes would be dropped; no `bodyPart` → regex guess; `rest` not parsed. |
| Coach Report (markdown, week range, top sets, suggestions, weekly sets per muscle, body-weight 7-day avg, notes, copy + download .md) | Absent. The existing text export is the May 2026 line format and covers all time, not a week. |
| Skip exercise (logged) | Absent. Leaving sets null is the only "skip"; nothing records intent. |
| Session summary (sets, duration, PRs, progression hits) | Partial: the Finish sheet collects Garmin data; the post-finish pill shows a one-line summary. No PR or progression detection. |
| Weekly hard sets per muscle (RIR ≤ 3) | Partial: Stats counts all sets per body part over the last 7 days against the plan target, no RIR filter. |
| Body-weight 7-day average | Absent (weight chart + weekly rate exist). |
| Settings screen (units, increments, timer sound, theme, backup, danger zone) | Absent as a screen; export/import/clear live under Profile → Data controls. |
| Visible "Backup" button | Present but buried (Profile → Data controls, collapsed). |
| Unit tests (progression, warm-up, volume, import, migrations) | None. There is no test runner, no `package.json`. |
| TypeScript / build | None. |
| Lighthouse PWA pass, <1 s repeat cold start | Not achievable as-is (§3). |

## 6. Data-integrity findings (must be handled before or during migration)

### 6.1 In-place program swap under a stable id

Commit `5d19bef` (8 Jul 2026) replaced the contents of `window.TL.PROGRAM` from Beach Body Cut v3 (ids `sat-1`…`thu-6`, Tue + Fri rest) to WAR MODE v4.1 (ids `push-a-1`…`legs-b-5`, Fri rest) while keeping `BUILTIN_PROGRAM_ID = 'cut_v3'` and leaving `BUILTIN_BLOCK` pointing at it. Consequences for every session logged between 16 May and 8 Jul:

- The Train tab (date stepper), text export, volume-vs-target and the phase drill-in resolve `session.exercises[i]` against WAR MODE's day `i`, so a Saturday session shows "Abdominal Crunch Machine" where "Dual Incline Chest Press" was logged, with the wrong load type and rep range.
- Editing a set on such a session writes a new history entry under the WAR MODE id, corrupting both exercises' progression input.
- The original `history['sat-1']` … buckets are intact but invisible: Stats' per-exercise progression only iterates ids that exist in a current program, and the history-cap banner would show the raw id.
- Tuesday sessions from the old plan now map to "PUSH B" (Tuesday was a rest day in v3; Friday is now the only rest day).

The old definition is recoverable from git (`git show 5d19bef^:src/data/programs.js`). The v2 migration should store it as a frozen program object (e.g. `program:beach-body-cut-v3`) and re-point `block_2026_05_16` and every pre-8-Jul session at it. Dry-run counts: sessions with `programRef === 'cut_v3'` and `date < '2026-07-08'`, history buckets with `sat-|sun-|mon-|wed-|thu-` ids.

### 6.2 Positional exercise mapping

Sessions store `exercises[i]` by index and `id` per entry, but every read path uses the index, not the id. Any plan edit (reorder, insert, swap) misaligns old sessions. The v2 session model should key logged exercises by a stable exercise id plus a snapshot of the definition at log time, so sessions are self-describing (the `extras` entries already do this).

### 6.3 `history` is a cache that can drift from `sessions`

Suggestions and Stats read `history`, not `sessions`. The two are updated together in six places in `App.js` and one in `ProfileTab.js`. BACKLOG 2.12 documents one drift. v2 should derive progression input from sessions (indexed by exercise id) and drop the cache, or rebuild it deterministically on migration and on every write through one function.

### 6.4 Duplicate exercise ids across plans

`validateProgramJSON` does not enforce id uniqueness within a plan or against other plans. Two plans sharing `v7-d1-1` merge histories. v7 ids are prefixed per version, which helps, but import should reject or namespace collisions (BACKLOG 1.6).

### 6.5 Storage mirrors and quota

Photos make the blob large; `localStorage.setItem` fails silently above ~5 MB, after which the mirror is permanently stale. `loadAll` handles that via `savedAt`, but the fix only landed 15 Aug and only for blobs saved since. Export before migration, as the master prompt requires, and keep IDB as the single source of truth in v2 with at most one lightweight mirror.

## 7. Open items from `BACKLOG.md` (all still open, verified against current code)

1.6 duplicate ids on import · 1.7 block delete orphans rest days/measurements · 2.7 missing day keys (fixed 15 Aug by `getProgramDay` → rest fallback; **can be closed**) · 2.9 overlapping phase ranges (partially fixed: `getActiveBlock` now sorts covering blocks by start date; no overlap warning on save) · 2.12 replacement/extra history second-class · 3.2 midnight staleness · 3.6a "Day 1" on future phases · 3.6b same-date sessions collapse · 3.6c session bar `allDone` strict equality (the current `SessionBottomBar` no longer has an `allDone`; pct is clamped; **can be closed**) · 3.6d dead guards and unvalidated full import · 3.6e export ignores replacements · 3.6f export prints `undefined` · 3.6g hard-coded password · 3.6h `saveAll` inside the state updater · V1 desktop long-press self-closes sheet · V2 `SetRow` state survives date switches.

## 8. Design assets and theme state

- `design/handoff-spec.md` is the implementation contract that steps 1–6 of the Chalk redesign followed. It defines both the Chalk (light) and Slate (dark) token columns with identical names, so a dark theme is a `prefers-color-scheme` value swap plus a `theme-color` meta per scheme.
- The master prompt asks for a "dark Chalk theme". The handoff spec argues for light on physics grounds (glossy phone in a bright hall). Decision needed in Phase 1: ship Slate as the default, ship Chalk with a Slate toggle, or follow the OS. The token architecture supports all three.
- The three `.dc.html` prototypes depend on a missing `support.js`; they are reference material, not runnable.

## 9. What the v2 master prompt gets right about this codebase, and what it should know

- "Batch B/C logic fixes untested in gym" → the 12 Jun audit-fix batch (`726795a` … `8672427`) and the 13 Jun gym-feedback batch are committed and live. The audit found no regressions by reading, but they have not been exercised in the gym.
- "Chalk theme redesign unfinished" → light Chalk is complete; dark is not started; manifest/icon identity still v1.
- "Six post-gym UI fixes" → all six are committed (auto-advance `c024b56`, set-row dividers `ceb4f6c`, palette softening `f1cb1ed`, edit-after-finish `bdc5031`, toast placement `23556ab`, first-time warm-ups `52e670f`). They should be verified, not rebuilt.
- "Coach Report export not built" → correct.
- The program in use today is a hard-coded `cut_v3` whose contents changed once already; the active block since 27 Jul is the open-ended Beach Body Cut v3 block, which now renders WAR MODE days. The user's actual current program (the v7 JSON from the coach) has never been imported into this app.

## 10. Recommendation going into Phase 1 (preview, decision in `01-decisions.md`)

Rebuild the shell and the data layer; port the logic. The domain logic (`logic.js`, warm-up maths, block resolution, the Chalk CSS, the stepper/effort primitives, the SVG chart) is sound and small enough to port into TypeScript with tests in days. The parts that should not be carried forward are the runtime (Babel-in-browser, `window.TL`), the single-blob positional data model, the derived `history` cache, and the 1,600-line Profile tab. A Vite + React + TypeScript build with a one-command GitHub Pages deploy fixes offline reliability, cold start, testability and type safety at once, and the migration (§6) is needed either way.
