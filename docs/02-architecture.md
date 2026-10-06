# 02 — Architecture & data model (Trainloop v2)

Date: 2026-10-06. Implements ADR-01…20 in [01-decisions.md](01-decisions.md). Everything described here exists in code on the `v2` branch and is covered by `npm test`.

## 1. Layers

```
features/  (React screens)        ──uses──▶  data/store.ts  (in-memory state + actions)
ui/        (primitives)                           │ writes through
                                                  ▼
                                           data/repo.ts   (every IndexedDB read/write)
                                                  │
                                           data/db.ts     (idb schema v2)
domain/    (pure TypeScript, no React, no IDB; 100% unit-tested)
```

Rules enforced by convention and by the test setup:

- `domain/` imports only from `domain/`. It knows nothing about storage or React.
- `data/` imports `domain/` types and functions. It never imports React.
- `features/` and `ui/` never call `idb` directly; they call store actions.
- Every persisted record has `schemaVersion: 2`.

## 2. Domain types (`src/domain/types.ts`)

| Type | Purpose | Key fields |
|---|---|---|
| `Program` | An imported (or recovered) training plan | `id`, `name`, `formatVersion: 7\|8`, `days: Partial<Record<DayKey, ProgramDay>>` (absent = rest), `active`, `source: 'import'\|'recovered-v1'` |
| `ProgramDay` | One weekday of a program | `key`, `code`, `label`, `title`, `exercises: Exercise[]` |
| `Exercise` | Normalised exercise definition | `id` (stable history key), `code`, `name` (prefix stripped), `sets`, `repsMin/Max`, `rest` (text) + `restSec`, `loadType`, `warmup`, `notes`, `muscles[]`, `musclesGuessed`, `superset` + `supersetRole`, v8: `targetRir`, `increment`, `confirmTwice`, `warmupScheme`, `extra` (unknown fields, kept) |
| `Session` | One training day | `id`, `date`, `programId`, `dayKey`, `dayLabel/Title`, `startedAt`, `finishedAt`, `deload`, `notes {text, pain, sleep, energy}`, `exercises: SessionExercise[]`, `exerciseIds[]` (index), `watch?`, `restEndsAt`, `restForExerciseId`, `legacy?` |
| `SessionExercise` | An exercise inside a session, **self-describing** | `exerciseId`, `snapshot: ExerciseSnapshot` (definition at session creation), `status: planned\|done\|skipped\|swapped`, `swappedFrom?`, `addedInSession?`, `sets: SetLog[]` |
| `SetLog` | One warm-up or working set | `kind`, `load`, `reps`, `rir` (null for warm-ups), `failed`, `loggedAt`, `legacyEffort?` |
| `BodyweightLog` | One weigh-in | `date` (key), `weightKg`, optional BF/waist/SMM/notes, `hasPhotos` |
| `Settings` | Single record | `theme`, `increments {stack 5, plate 2.5, dumbbell 2}`, `targetRir 2`, `timer {sound, vibrate, autoStart}`, `deload {active, since}`, `pin` |
| `Meta` | Single record | `dataVersion: 2`, `createdAt`, `migratedFromV1At`, `lastBackupAt` |
| `BackupFile` | Full export | `formatVersion: 2`, `app: 'trainloop'`, all stores + `legacy` |
| `Suggestion` | Progression output | `action: start\|hold\|progress\|deload\|addReps`, `load`, `targetReps`, `message`, `reasoning` |
| `ExerciseHistoryEntry` | Progression input, derived from sessions | `sessionId`, `date`, `deload`, `snapshot`, `sets` (working only) |

Why sessions carry snapshots: audit §6.1/6.2. A session is readable forever with no program lookup, so program edits, re-imports and deletions can never misalign logged sets. The cost is bytes (≈1 KB per exercise), irrelevant at one user.

Why there is no `history` store: audit §6.3. `domain/history.ts` derives `ExerciseHistoryEntry[]` per exercise from sessions in memory (a few hundred sessions is nothing), and IndexedDB has a multiEntry index on `exerciseIds` for the same query on disk.

## 3. Domain modules

| Module | Exports | Tests |
|---|---|---|
| `dates.ts` | `isoDate`, `parseISODate`, `isValidISODate`, `shiftISO`, `dayKeyOf`, `weekStartOf` (Monday), `daysBetween`, `titleCase`, `formatDateLong`, `formatDuration` | via volume tests |
| `rest.ts` | `parseRestSeconds` ("2-3min"→180, "60-90s"→90, "0s"→0, garbage→null), `formatRest` | `rest.test.ts` |
| `supersets.ts` | `parseSupersetPrefix`, `pairSupersets` (prefix or v8 explicit), `groupForDisplay` | `supersets.test.ts` |
| `muscles.ts` | `guessMuscles` (name heuristic), `musclesFromV1BodyPart`, `isMuscleGroup` | via import tests |
| `warmup.ts` | `incrementFor` (per-exercise override → settings default), `roundToIncrement`, `warmupPlan` (50/70/85 × 8/5/3, rounded, stack floor = 1 increment) | `warmup.test.ts` |
| `progression.ts` | `suggestNext`, `sessionQualifies`, `targetRirFor`, `topLoad`, `topSet`, `formatLoad` | `progression.test.ts` (16 cases) |
| `deload.ts` | `deloadSets` (ceil 50 %), `deloadTargetRir` (+2), `deloadAgeDays` | via session tests (slice 6) |
| `volume.ts` | `hardSetsPerMuscle` (RIR ≤ 3 or failed), `tonnage`, `sessionsInWeek`, `bestSet`, `e1rm`, `detectPRs`, `rollingAverage` | `volume.test.ts` |
| `history.ts` | `historyByExercise`, `historyFor` | via migration test |

### 3.1 Progression rule (exact)

Input: the exercise's history (oldest first, **deload sessions removed**), its snapshot, settings.

1. No evidence → `start`.
2. Last session has a failed set → bodyweight: `hold`; else `deload` to `roundDown(load × 0.925, increment)`.
3. Majority of sets below `repsMin` (weighted) → `deload` same formula.
4. Any set 1–2 reps short of `repsMin` at RIR 0 (weighted) → `hold`.
5. Bodyweight → `addReps`: target = min(repsMax, lowest set + 1); if all sets qualified, target = top + 1.
6. `sessionQualifies` = at least `snapshot.sets` working sets, every one `reps ≥ repsMax`, `rir ≤ targetRir`, none failed.
   - qualifies and (`!confirmTwice` or previous also qualifies) → `progress` to `round(load + increment)`.
   - qualifies but `confirmTwice` → `hold` ("match once more").
   - else → `hold`, target reps = min(repsMax, lowest set + 1).

Load anchor is the heaviest working set of the last session. `increment` = exercise override, else `settings.increments[loadType]`. `targetRir` = exercise override, else `settings.targetRir`.

## 4. IndexedDB schema v2 (`src/data/db.ts`)

Database `trainloop-db`, version **2** (v1 was version 1). The upgrade handler only **adds** stores:

| Store | keyPath | Indexes | Notes |
|---|---|---|---|
| `kv` | (out-of-line) | — | **v1's store, untouched.** Key `trainloop-data` holds the v1 blob. Read-only for v2 except the explicit "Delete v1 data" action. |
| `programs` | `id` | — | |
| `sessions` | `id` | `by-date` (date), `by-exercise` (exerciseIds, multiEntry), `by-program` (programId) | |
| `bodyweight` | `date` | — | |
| `settings` | `id` ('settings') | — | one record |
| `meta` | `key` ('meta') | — | one record |
| `legacy` | `key` | — | v1 collections carried verbatim: profile, restDays, dailyMetrics, homeRoutine, measurements (with photos), blocks (+ new `programId`), history, bannerState, v1Meta |

Opening the database with version 2 on a device that has v1 data triggers `upgrade(oldVersion = 1)`; the `kv` store and its contents survive because IndexedDB upgrades are additive unless a store is explicitly deleted, and nothing here deletes one. This is asserted by the migration test (`kv` byte-equal after apply).

`repo.ts` wraps every access: `loadSnapshot`, `put*/delete*`, `readV1Blob` (freshest of IDB / localStorage / sessionStorage by `savedAt`, same rule v1 used), `v1MigrationPending`, `replaceAllV2` (single transaction, never touches `kv`), `clearAllV2`, `deleteV1Data`, `makeBackup`, `parseBackup`, `bundleFromBackup`.

## 5. Migration v1 → v2 (`src/data/migrations/v1-to-v2.ts`)

`planMigration(v1Blob, {now, source, bytes})` is **pure** and returns `{programs, sessions, bodyweight, settings, legacy, meta, report}`. Nothing is written. The app's migration screen:

1. Offers "Download v1 backup" (raw blob, `trainloop-v1-backup-<date>.json`).
2. Runs `planMigration` and shows `formatReport(report)` — the dry run.
3. Only on an explicit tap calls `replaceAllV2(plan)`. **This tap is Shayan's; it is never triggered automatically** (hard stop).

Algorithm:

| Step | Rule |
|---|---|
| Programs | Beach Body Cut v3 and WAR MODE v4.1 are embedded as JSON fixtures extracted from git (`scripts/extract-v1-programs.mjs`, commit `5d19bef~1` and HEAD) and imported through the same `parseProgramJSON` as user files (`source: 'recovered-v1'`, ids `prog_beach_body_cut_v3`, `prog_war_mode_v4_1`). v1-imported plans (`data.programs`) become `prog_v1_<oldId>`. |
| Program resolution | `programRef` in `data.programs` → that program. Otherwise (`cut_v3`, `builtin`, missing): **date < 2026-07-08 → v3, else v4.1.** |
| Sessions | Only sessions with content (a set, a warm-up, watch data, or `completed`). Empty v1 phantoms are counted and dropped (still in `kv`). |
| Exercise matching | By **id** against the resolved program (`session.exercises[i].id`); fall back to position with a warning; fall back to a stub snapshot with a warning. Never positional-first. |
| Sets | v1 warm-ups → `kind: 'warmup'`, v1 sets → `kind: 'working'`; effort → RIR: easy 3, good 2, limit 0, failed 0 + `failed: true`; `legacyEffort` kept. `loggedAt` synthesised from `startTime` (v1 had no per-set timestamps). |
| Status | sets logged → `done`; no sets → `skipped`; replacement → `swapped` with `swappedFrom` = original snapshot and `exerciseId = custom:<slug>`; extras → `addedInSession: true`, `exerciseId = custom:<slug>`. |
| Garmin | → `session.watch` + `notes.text`. |
| Active program | The one used by the most recent migrated session. |
| Bodyweight | From `measurements` entries with a numeric `weightKg > 0`. Photo presence recorded as `hasPhotos`; photo bytes stay in `legacy.measurements`. |
| Legacy | Everything else verbatim; blocks additionally get `programId`. |
| Settings | Defaults (Slate theme, PIN off). |
| Checks | v1 working-set count must equal v2's; every v1 `history` key must have a migrated exercise behind it (unmatched → warning, kept in `legacy.history`). |

Test: `v1-to-v2.test.ts` runs the planner on a synthetic blob shaped exactly like the audit's schema (two v3 sessions incl. a swap and a skipped exercise, one WAR MODE session with an added exercise, one phantom, measurements with and without weight, a photo, blocks, a stale history bucket) and asserts the counts, the program linking by date, snapshot correctness, RIR mapping, and — against `fake-indexeddb` — that opening v2 over a v1 database keeps `kv` byte-equal before and after `replaceAllV2`.

Still to do before the real run (Phase 4): run the dry run on Shayan's actual export and read the warnings.

## 6. Program import contract (`src/data/import/programImport.ts`)

Entry: `parseProgramJSON(stringOrObject, {existingExerciseIds?, now?, id?, source?}) → {program, warnings}` or throws `ImportError` whose `problems[]` lists every issue with its JSON path.

**v7 (no `version` field) — accepted exactly as the master prompt §4:**

| Field | Rule |
|---|---|
| `name` | required string |
| `description` | optional string |
| `days` | required object; keys must be lowercase weekdays (uppercase is normalised with a warning); absent days are rest; a day with `isRest: true` or an empty `exercises` array is treated as rest with a warning |
| `days.*.code/label/title` | optional; defaults `sat`/`SAT`/`''` |
| `exercises[].id, name, sets, repsMin, repsMax` | required; `sets/reps` positive integers; `repsMin ≤ repsMax` |
| `code` | optional, stored as string |
| `rest` | free text → `restSec` via `parseRestSeconds`; unparseable → **error naming the exercise**; missing → 90 s with warning |
| `loadType` | one of plate/stack/dumbbell/bodyweight; invalid → error; missing → stack with warning |
| `warmup` | `true` enables the ramp; anything else false |
| `notes` **or** `note` | either spelling; never dropped (ADR-04) |
| `bodyPart` (v1) | mapped to `muscles` |
| `SS-A `/`SS-B ` name prefix | stripped from `name`; consecutive A→B become one `superset` group `<dayCode>-ssN`; unpaired → warning, single |
| unknown fields | kept in `extra`, re-emitted on export |
| duplicate `id` within the file | **error** |
| `id` already in another stored program | warning ("histories will merge") |

**v8 (`"version": 8`)** adds optional per-exercise `targetRir` (0–5), `increment` (>0 kg), `confirmTwice` (bool), `muscles` (array of chest/back/shoulders/biceps/triceps/quads/hamstrings/glutes/calves/core/forearms/other), `warmupScheme` ([{pct 0–1, reps}]), `superset` (explicit group id), `restSec` (integer, overrides `rest`). Any other `version` → error. v8 fields in a v7 file are applied with a warning.

Export (`programToJSON`) always writes v8 with the prefixes restored on superset members, so import→export→import is stable (tested).

## 7. Backup contract

`BackupFile` JSON: `{formatVersion: 2, app: 'trainloop', exportedAt, programs[], sessions[], bodyweight[], settings, legacy}`. `parseBackup` rejects anything that isn't formatVersion 2, recognises a v1 export and points the user to the migration screen, and checks every session has `schemaVersion: 2`, an `id` and `exercises[]`. Restore replaces all v2 stores in one transaction and never touches `kv`.

## 8. Coach Report template (slice 8; golden-file test to come)

```
# Coach report — week 2026-10-05 → 2026-10-11
Program: 5-DAY UL+DELTS v7 · Deload: no

## Sessions
### Sat 2026-10-10 — SAT · CHEST + BACK (64 min)
- Incline Press (neutral grip) — top set 42.5 kg/side × 10 @ RIR 2 (3 sets) ↑ next: 45 kg/side
- …  (skipped: …) (swapped: X → Y)

## Progression next week
- Incline Press: 45 kg/side (all sets hit 10 @ RIR ≤ 2)

## Weekly hard sets per muscle (RIR ≤ 3)
| chest | 12 | back | 10 | …

## Bodyweight
7-day avg 79.4 kg (−0.3 vs previous week)

## Notes
- Sat: lower back tight on leg press depth · sleep 7 h · energy 7/10
```

## 9. Open points carried into Phase 3

- Rest timer behaviour on iOS is implemented per ADR-14; the gym checklist will say what to verify.
- The migration screen's dry run must be run on real data before Phase 4 (hard stop honoured: the app never auto-applies).
