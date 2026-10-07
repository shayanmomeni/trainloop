# 01 — Decisions (ADR log for Trainloop v2)

Date: 2026-10-06. Status of every record below: **Proposed** until Shayan approves this document; then **Accepted**. Each record has the same shape: context, options considered, decision, why, consequences. Decisions 1–6 restate what Shayan fixed after the audit; 7–20 are the engineering calls that follow from them. Items marked **(check)** are the ones where I made the simplest professional choice and want it confirmed rather than assumed.

Numbers for the current state come from [00-audit.md](00-audit.md).

---

## ADR-01 — Rebuild the shell and data layer, port the logic

**Context.** v1 is ~8,000 lines of JSX compiled in the browser, one JSON blob in IndexedDB, no tests, no types, and a positional session model that already corrupted three months of history when the program was swapped. The domain logic (progression, warm-up maths, block resolution, chart, steppers, Chalk CSS) is small and sound.

**Options.** (a) Refactor in place, keep CDN React + Babel. (b) Rebuild everything from scratch. (c) Rebuild the runtime and storage, port the logic and the design system file by file with tests.

**Decision.** (c). New Vite + React + TypeScript app in the same repo. `logic.js`, `blocks.js` (program lookup and validation), `Charts.js`, `Primitives.js`, `WorkingSet.js` and `styles.css` are ported, not rewritten. `App.js`, `storage.js`, `ProfileTab.js` and the positional session model are replaced.

**Why.** Offline reliability (ADR-05), cold start, type safety and testability all require a build. Rewriting the logic would throw away three months of gym-validated rules.

**Consequences.** The v1 tree stays in git history only; the new app lives at the repo root (ADR-09). Every ported function gets a unit test before its first commit.

---

## ADR-02 — Theme: dark "Slate" default, light "Chalk" as a Settings toggle

**Context.** The handoff spec defines both token columns with identical names. v1 shipped only Chalk (light). Shayan wants dark by default.

**Decision.** Slate is the default. Chalk is a toggle in Settings. A third option "Follow system" uses `prefers-color-scheme`. The choice is stored in Settings and applied as `data-theme` on `<html>` before first paint (inline script reads IndexedDB-mirrored `localStorage['tl-theme']` to avoid a flash). `<meta name="theme-color">` is updated on theme change. Effort/RIR colours follow the spec's per-theme values and are never reused for the accent.

**Why.** Token parity makes this a CSS-only switch; the spec's contrast work for both columns is already done.

**Consequences.** New app icon and manifest colours follow Slate (ADR-05). Every component must use tokens only; the 20 legacy aliases in `styles.css` are removed during the port.

---

## ADR-03 — Migration recovers Beach Body Cut v3 as its own program

**Context.** Audit §6.1: the built-in program `cut_v3` was overwritten in place on 2026-07-08.

**Decision.** The v1→v2 migration:

1. Embeds the Beach Body Cut v3 definition recovered from `git show 5d19bef^:src/data/programs.js` as a frozen fixture (`src/data/migrations/fixtures/beach-body-cut-v3.json`) and stores it as program `prog_beach_body_cut_v3` (new id, `source: 'recovered-v1'`).
2. Stores WAR MODE v4.1 as program `prog_war_mode_v4_1` from the current `programs.js`.
3. Re-links every session with `programRef === 'cut_v3'`: date `< 2026-07-08` → `prog_beach_body_cut_v3`; date `≥ 2026-07-08` → `prog_war_mode_v4_1`. Same rule for the two built-in blocks' `programRef`.
4. Rewrites each session's positional `exercises[i]` into id-keyed entries with a definition snapshot taken from the program it was just linked to (ADR-10).
5. Rebuilds progression input from sessions and discards the `history` cache (ADR-10). Replacement and added-exercise buckets become custom exercise ids with their stored names.

The migration runs as a **dry run first**: it reads v1, computes the v2 result in memory, and reports counts (sessions by program, sets, exercises, history buckets matched/unmatched, rest days, measurements, photos, bytes) without writing. Shayan approves the counts; only then does it write. v1 data in the `kv` store is left untouched until a separate, explicit "Delete v1 data" action in Settings (ADR-11).

**Why.** Sessions from 16 May – 8 Jul were logged against v3 exercises. Any other mapping is wrong. Keeping v1 bytes until confirmed is the only safe cutover.

---

## ADR-04 — Program import accepts `note` and `notes`; coach notes are never dropped

**Decision.** The importer normalises `notes ?? note ?? ''` into the v2 field `notes`. On export the program is written back with `notes`. Validation fails loudly on unknown `loadType`, missing required fields, invalid day keys, duplicate exercise ids within a file, and ids that collide with an already-imported program (with the option to import anyway under a namespaced id). It never silently discards a field it does not recognise: unknown fields are preserved on the stored program under `extra` so a round-trip export is lossless.

---

## ADR-05 — No CDN at runtime; everything bundled; real PWA icons

**Decision.** React, ReactDOM and all code are bundled by Vite with content-hashed filenames. The service worker is generated by `vite-plugin-pwa` (Workbox, `generateSW`, `registerType: 'autoUpdate'`), precaching every built asset and serving the app shell offline. Icons are generated by a repo script (`npm run icons`, uses `sharp` as a dev dependency) from one source SVG into `icon-192.png`, `icon-512.png`, `maskable-512.png` and `apple-touch-icon-180.png`, all committed under `public/icons/`. Manifest declares `any` and `maskable` purposes separately (iOS ignores maskable; Android needs it). Manifest colours and the icon use the Slate palette.

**Why.** A gym with no signal and an evicted HTTP cache must still open the app. Hashed assets remove the manual `VERSION` bump that v1 depended on.

**Consequences.** Deploy needs a build step (ADR-08). An "update available → reload" toast replaces v1's forced reload on `controllerchange`.

---

## ADR-06 — The v7 JSON contract is the import contract, verbatim

**Decision.** The parser accepts the v7 shape from the master prompt §4 unchanged: lowercase weekday keys, absent days = rest, `loadType ∈ {plate, stack, dumbbell, bodyweight}`, free-text `rest` parsed to seconds (upper bound wins: `"2-3min"` → 180, `"60-90s"` → 90, `"45s"` → 45, `"2 min"` → 120; unparseable → error naming the exercise), `SS-A ` / `SS-B ` name prefixes mark superset pairs (consecutive A then B become one pair; an unpaired prefix is a validation warning, not an error), `id` is the stable history key, `code` is informational. A file without `"version"` is v7. A file with `"version": 8` is the v8 superset (ADR-13). Import is from a **file picker** (and still from paste, for the phone).

---

## ADR-07 — Stack

**Options.** Vite + React + TS (familiar, matches v1's React) · Vite + Preact (smaller) · SvelteKit/Solid (smaller still, new paradigm) · Next/Remix (overkill, server-oriented).

**Decision.**

| Concern | Choice | Alternative rejected |
|---|---|---|
| Build | Vite 6, `base: '/trainloop/'` | Parcel, esbuild raw |
| UI | React 18, TypeScript strict | Preact (saves ~30 KB; not worth the compat surface) |
| State | Plain React: one `useSyncExternalStore` store per collection fed by the repository layer; no global state library | Zustand/Jotai (fine, but one more dependency for one user) |
| Routing | Tab state in the store + `history.replaceState` for the current tab so back-swipe doesn't exit the PWA | react-router (no deep links needed) |
| Styling | Plain CSS with custom properties, ported from `styles.css`; one stylesheet per feature folder; no CSS-in-JS | Tailwind (fine, but the token system already exists and the spec is written in it) |
| Storage | IndexedDB via `idb` (1.2 KB, well-known) with typed object stores | Dexie (heavier), raw IDB (boilerplate v1 already paid for) |
| PWA | `vite-plugin-pwa` | hand-written SW (v1's approach; manual versioning was its weak point) |
| Tests | Vitest + `fake-indexeddb` for storage/migration tests; React Testing Library only where a component holds logic (steppers, timer) | Jest (slower with Vite), Playwright (deferred; the gym checklist is the e2e) |
| Lint/format | ESLint (typescript-eslint, react-hooks) + Prettier, run in CI | Biome (fine too; ESLint is the one Shayan is likelier to know) |
| Ids | `crypto.randomUUID()` with a prefix per entity (`ses_`, `prog_`, `ex_`) | ULID (nice sorting, extra dep) |
| Dates | ISO `YYYY-MM-DD` strings in local time (port `utils.js`); no date library | date-fns (not needed for the ~6 operations used) |

Runtime dependencies: `react`, `react-dom`, `idb`. Everything else is dev-only. Total shipped JS target: under 200 KB gzipped.

---

## ADR-08 — Deploy: GitHub Actions to GitHub Pages, plus `npm run deploy` for manual

**Decision.** `.github/workflows/deploy.yml` on push to `main`: install, lint, typecheck, test, build, upload `dist/`, deploy with `actions/deploy-pages`. Pages source must be switched from "branch: main / root" to "GitHub Actions" once (one-time setting change by Shayan; the workflow will tell him if it is wrong). `npm run deploy` (`gh-pages` package pushing `dist/` to a `gh-pages` branch) is kept as the manual fallback and documented. `main` stays deployable because CI gates the deploy on tests.

**Why.** The master prompt asks for one command or an Action; the Action also runs the tests, which `git push` alone never did in v1.

---

## ADR-09 — Repository layout

```
trainloop/
├── index.html                 Vite entry (shell only)
├── vite.config.ts             base, pwa plugin, vitest config
├── package.json / tsconfig.json / .eslintrc.cjs / .prettierrc
├── public/
│   ├── icons/                 generated PNGs + source SVG
│   └── manifest.webmanifest   (generated by vite-plugin-pwa from config)
├── scripts/
│   └── make-icons.mjs         SVG → PNG set
├── src/
│   ├── main.tsx               mount, theme bootstrap, SW registration
│   ├── app/                   App shell, bottom nav, tab registry, update toast
│   ├── domain/                PURE TypeScript, no React, no IDB — 100% unit-tested
│   │   ├── types.ts           Program, Day, Exercise, Session, SetLog, BodyweightLog, Settings, CoachReport
│   │   ├── progression.ts     double progression + safety rules (ported logic.js)
│   │   ├── warmup.ts          ramp calc + increment rounding
│   │   ├── volume.ts          hard sets per muscle, tonnage, PRs
│   │   ├── rest.ts            "2-3min" → seconds
│   │   ├── supersets.ts       SS-A/SS-B pairing
│   │   ├── deload.ts          set/RIR adjustments
│   │   ├── report.ts          Coach Report markdown
│   │   └── dates.ts           ISO helpers (ported utils.js)
│   ├── data/
│   │   ├── db.ts              idb schema v2, typed stores
│   │   ├── repo/              one module per store (sessions, programs, settings, bodyweight, legacy)
│   │   ├── import/            programImport.ts (v7 + v8), backup.ts (export/import all)
│   │   └── migrations/        v1-to-v2.ts (dry-run + apply), fixtures/
│   ├── features/              one folder per screen; components + feature CSS + hooks
│   │   ├── session/           day picker, exercise cards, set entry, rest timer, summary
│   │   ├── programs/          list, import, active program, days
│   │   ├── history/           per-exercise history + charts, weekly volume, bodyweight
│   │   ├── report/            Coach Report screen
│   │   └── settings/          units, increments, timer, theme, backup, danger zone
│   ├── ui/                    primitives: Stepper, EffortRow/RirRow, Sheet, Toast, Chip, Icon, LineChart
│   └── styles/                tokens.css (Slate + Chalk), base.css, utilities.css
├── docs/                      00-audit, 01-decisions, 02-architecture, 03-gym-test-checklist, 04-changelog
└── README.md
```

Rule: `domain/` imports nothing from `data/`, `features/` or React. `data/` imports `domain/types` only. Tests live next to the file they test (`*.test.ts`).

---

## ADR-10 — Data model v2: self-describing sessions, no history cache, versioned stores

**Context.** v1 interprets `session.exercises[i]` through the current program by index, and keeps a parallel `history` cache that suggestions read from. Both broke.

**Decision** (types are specified in Phase 2; this fixes the shape):

- IndexedDB database `trainloop-db` bumped to **version 2** with new object stores: `programs`, `sessions`, `bodyweight`, `settings`, `meta`, plus `legacy_*` stores for v1 collections carried over unchanged (`restDays`, `dailyMetrics`, `homeRoutine`, `measurements`, `blocks`). The v1 `kv` store is kept until ADR-11's explicit delete.
- A **Session** has an id, date, `programId`, `dayKey`, `startedAt`, `finishedAt`, `deload: boolean`, `notes` (pain flags, sleep, energy 1–10), and `exercises: SessionExercise[]` **keyed by `exerciseId`** with a `snapshot` of the definition (name, code, loadType, sets, repsMin, repsMax, restSec, supersetGroup, notes) taken at session creation. Swaps and skips are recorded on the SessionExercise (`status: 'planned'|'done'|'skipped'|'swapped'`, `swappedFrom`). Added exercises are ordinary SessionExercises with `addedInSession: true`.
- A **SetLog** is `{ kind: 'warmup'|'working', load, reps, rir, failed, loggedAt }`. No nulls-as-placeholders; planned-but-unlogged sets simply don't exist. Set count target lives on the snapshot.
- **No `history` collection.** Progression input is `sessions` indexed by `exerciseId` (compound index `[exerciseId, date]`). The last N sessions for an exercise is one index query.
- Every record carries `schemaVersion`. The `meta` store holds `{ dataVersion: 2, migratedFromV1At, lastBackupAt }`.
- Full export is `{ formatVersion: 2, exportedAt, programs, sessions, bodyweight, settings, legacy }` and the importer refuses files whose `formatVersion` it does not know.

**Why.** Sessions that carry their own definitions survive any program edit. One source of truth removes a class of drift bugs. Per-record writes replace v1's whole-blob triple write.

**Consequences.** Migration (ADR-03) does the one-time denormalisation. Stats that used to read `history` are rewritten against the index.

---

## ADR-11 — Backup before anything, v1 data kept until explicit delete

**Decision.** The very first screen a migrated user sees is a backup prompt: "Export v1 backup" downloads the raw v1 blob (`trainloop-v1-backup-<date>.json`) **before** the migration runs. The migration's dry-run counts are shown next; apply needs a tap. Settings → Danger zone has "Delete v1 data" (removes the `kv` store contents and the two `localStorage`/`sessionStorage` mirrors) behind a typed confirmation, and "Reset app" behind a second typed confirmation. Nothing else in the app deletes data without a confirm step.

---

## ADR-12 — RIR replaces the four effort labels (check)

**Context.** The master prompt says Shayan trains with RIR and double progression at a target RIR. v1 uses Easy/Good/Limit/Fail because the May 2026 spec said RIR was confusing then.

**Decision.** Working sets log **RIR** on a one-tap row: `4+ · 3 · 2 · 1 · 0 · ✗` (✗ = failed rep or form break; stored as `rir: 0, failed: true`). The row is the save action, exactly as effort was. Migration maps v1 labels: easy → 3, good → 2, limit → 0, failed → 0 + failed. Legacy sets keep `legacyEffort` so nothing is lost. The explainer modal is rewritten for RIR with the same five examples.

**Why.** Double progression is defined in RIR; translating the engine back into four labels would make every rule approximate. Six buttons at 56 px still fit a 390 px screen (the spec approved a 62 px variant).

**Check.** If the labels are what makes one-handed logging fast in practice, the alternative is five labels mapped to fixed RIR values (3+, 2, 1, 0, fail). Say which.

---

## ADR-13 — Progression engine: double progression with ported safety rules (check)

**Decision.** `domain/progression.ts` implements the master prompt's rule: all working sets of the last session at `reps ≥ repsMax` and `rir ≤ targetRir` → suggest `load + increment`. Otherwise suggest the same load and "+1 rep" on the sets below the top. Ported from v1 as guards that run first: any failed set → −7.5 % rounded down to the increment; majority of sets below `repsMin` → −7.5 %; a set 1–2 reps short of `repsMin` at RIR 0 → hold. Bodyweight exercises progress reps, then suggest "+weight" only if the exercise has `loadType: 'bodyweight'` and an `addedLoad` override. Increments: defaults per `loadType` (stack 5, plate 2.5 per side, dumbbell 2 per hand) editable in Settings, overridable per exercise via the v8 `increment` field. Target RIR defaults to 2 (1–2), overridable per exercise (`targetRir`) and shifted +2 in deload (ADR-15). Deload sessions are excluded from progression evidence.

v1's three modes (`linear`, `reps_first`, `auto`) are **dropped**. The v1 "reps_first needs two clean sessions" idea survives as a single optional per-exercise flag `confirmTwice: true` for lifts where Shayan wants the conservative rule (the coach can set it in v8 JSON).

**Why.** One rule the user can predict beats three modes resolved through a phase. The back-safety guards are worth keeping verbatim.

---

## ADR-14 — Rest timer: timestamp-based, foreground audio/haptics, honest about iOS

**Context.** iOS Safari suspends timers in background tabs, has no local scheduled notifications for web apps, and only delivers push notifications to installed PWAs via a server, which ADR-05's no-backend rule forbids. `navigator.vibrate` is not implemented in iOS Safari at all.

**Decision.** The timer stores `endsAt` (epoch ms) in the session store and renders `endsAt − now`; it is correct after any backgrounding because it is a timestamp, not a countdown. Audible end-of-rest uses a short Web Audio beep, unlocked by the first user tap (iOS requirement), and plays only while the app is foregrounded. Visual: the timer lives in the session bar and the exercise card; the page `<title>` is not used (standalone PWAs have no title bar). Screen Wake Lock is requested during a session when supported (iOS 16.4+) so the screen stays on and the timer stays visible; it is released on finish. Haptics via `navigator.vibrate` where available (Android), silently skipped on iOS. What is **not** possible and is documented in the gym checklist: a beep while the phone is locked or another app is open. Fallback: on return to the app, if `endsAt` passed while away, a one-shot "rest done" toast + beep fires.

---

## ADR-15 — Deload mode: one switch, per-session flag

**Decision.** Settings → "Deload this week" toggle stores `{ active: true, since: date }`. While active, new sessions are created with `deload: true`: working-set targets are `ceil(sets × 0.5)`, the target RIR shown is `targetRir + 2`, loads prefill unchanged, warm-ups unchanged, and the session header shows a "Deload" chip. The flag is per session so history remains interpretable after the week ends; progression ignores deload sessions (ADR-13). The toggle auto-offers to turn off after 7 days (toast), never silently.

---

## ADR-16 — Programs are data; "blocks/phases" become program activation

**Decision.** The built-in program disappears from code. Both recovered programs (ADR-03) are stored records like any imported one. A program has `active: boolean`; exactly one is active. v1 blocks (phases with goal, dates, programRef) are carried over as `legacy_blocks` for the drill-in history and the Coach Report's "phase" line, but no new block UI is built in Phase 3. If Shayan wants phases back as a first-class feature, it is a separate slice after the ten in the master prompt.

**Why.** The master prompt's program list + "set active program" is the whole need. Phases added a lot of UI (1,600 lines) for date arithmetic the coach does in JSON anyway.

---

## ADR-17 — What happens to the v1 features the master prompt does not mention (check)

| v1 feature | v2 decision |
|---|---|
| Garmin end-session fields (duration, HR, kcal, zone 4, recovery) | Kept in the session summary sheet as optional fields under a collapsed "Watch data" group; duration prefilled from `startedAt`/`finishedAt`. Included in the Coach Report when present. |
| Measurements (weight, BF %, waist, SMM, photos) | Becomes the Bodyweight log (slice 7). Weight is the primary field; BF/waist/SMM optional; photos **migrated but not re-implemented** in v2 UI (they are the main storage risk and the coach report never used them). Photo bytes remain exportable. |
| Rest-day cardio/walk log | Migrated to `legacy_restDays`; not re-implemented. The Coach Report's "days done" lists training days only. |
| Daily check-in (Garmin wearable JSON paste) | Migrated to `legacy_dailyMetrics`; not re-implemented. |
| Home routine + streak | Migrated to `legacy_homeRoutine`; not re-implemented. |
| Password gate | Replaced by an optional 4-digit PIN lock in Settings, **off by default** after migration. iOS device lock covers the threat model. |
| In-session swap / add exercise | Kept (slice 4: swap, skip, add). |
| Text export in the May 2026 coach format | Replaced by the Coach Report (slice 8). The full JSON export remains. |

**Check.** Each "not re-implemented" row is reversible later because the data is migrated. Tell me which ones you actually use and I will add them as slice 11.

---

## ADR-18 — Testing policy

**Decision.** `domain/` is 100 % covered by Vitest unit tests written alongside the port; the migration has a test that loads a real anonymised v1 blob fixture (Shayan's export, with photos stripped) and asserts the ADR-03 counts; the importer has fixtures for v7 (the master prompt example plus the recovered WAR MODE as a v7 file), v8, and ten invalid files with the expected error messages. `npm test` must pass before every commit (enforced by a `pre-commit` hook via `simple-git-hooks`) and in CI before deploy. UI is tested in the gym against `03-gym-test-checklist.md`, not with a browser test suite.

---

## ADR-19 — v8 program format (superset of v7, auto-detected)

**Decision.** `"version": 8` enables optional per-exercise fields: `targetRir` (default 2), `increment` (kg, overrides the loadType default), `confirmTwice` (bool), `muscles` (array of muscle groups for the weekly hard-set count; v7 files get muscles from a name heuristic ported from v1's `bodyPartOf`, shown as "guessed" until confirmed), `superset` (explicit group id, alternative to the SS-A/SS-B prefix), `warmupScheme` (array of `{pct, reps}`, default `[{50,8},{70,5},{85,3}]`), `restSec` (explicit integer, overrides parsed `rest`). Everything in v7 stays valid in v8 with the same meaning. The exporter always writes v8.

---

## ADR-20 — Coach Report format

**Decision.** One button on the Report screen generates markdown for the selected ISO week (default: the current week, Monday–Sunday; a stepper picks earlier weeks): week range; active program and deload status; per training day: date, day label, duration, then one line per exercise `Name — top set: 60 kg × 10 @ RIR 2 (3 sets)` with skips/swaps noted; a "Progression" section listing each exercise's suggestion for next week; "Weekly hard sets per muscle" table (RIR ≤ 3); "Bodyweight" 7-day average and delta vs the previous week; "Notes" (per-session notes, pain flags, sleep, energy); and watch data when present. Actions: copy to clipboard and download `coach-report-<week>.md`. The exact template is written in `02-architecture.md` with a golden-file test.

---

## Summary of what Phase 2 will specify

TypeScript types for Program, Day, Exercise, Session, SessionExercise, SetLog, BodyweightLog, Settings, CoachReport; the `idb` schema v2 with indexes; the migration algorithm with its dry-run report shape and its test; the import contract with every validation message; the Coach Report template. Then Phase 3 slice 1.

**Open checks for Shayan before Phase 2:** ADR-12 (RIR buttons vs labels), ADR-13 (dropping the three progression modes), ADR-17 (which legacy features to re-implement).

---

## ADR-21 — v2 is built on a `v2` branch; `main` stays the deployable v1 until cutover

**Context.** GitHub Pages serves `main` at the repo root, which is the v1 app Shayan uses in the gym today. Replacing the root `index.html` with Vite's entry on `main` would break the live app on the next push, and "never deploy" plus "keep main deployable" both apply during the autonomous run.

**Decision.** All v2 work lands on branch `v2`. The v1 app is moved (with history, `git mv`) to `legacy/v1/` so the Vite root is clean and the migration script can still read the current `programs.js`. At Phase 4 cutover, `v2` is merged into `main` together with the Pages source switch (ADR-08). Until then `main` is byte-identical to the live site plus the two docs commits.

**Consequences.** `git log main` shows nothing of v2 until cutover; reviewers look at `git log v2`. Nothing in git history is rewritten.

---

## ADR-22 — Linting and formatting deferred

**Decision.** ESLint and Prettier (ADR-07) are not installed in the autonomous run; `tsc --noEmit` with `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals/Parameters` is the gate, enforced by `npm run build`. Adding ESLint is a short task for the polish slice and is tracked in `05-open-issues.md`.

**Why.** Tool-version drift between ESLint 9 flat config and typescript-eslint has cost more than one afternoon elsewhere; the type checker catches the bug classes that matter for this codebase.

---

## ADR-23 — Secondary text tokens lifted to WCAG AA (deviation from the handoff spec)

**Context.** Lighthouse flagged `--text-faint` (Slate `#66707F`, Chalk `#9A958A`) at 3.4:1 and 2.5:1 on the card surface. The spec uses that token for 12–13 px meta text, labels and the tab bar.

**Decision.** Slate: faint `#8792A3`, done `#828C9A`. Chalk: dim `#5E5A52`, faint `#66625A`, done `#7A756B`. Hues unchanged, lightness moved until ≥4.5:1 on `--card`. Tab labels 10 → 11 px.

**Why.** Meta text is read at arm's length under gym lighting; AA is the floor, not a nicety. The token roles and every other spec value stay as designed.

---

## ADR-25 — v2 starts with an empty database; v1 migration switched off (supersedes ADR-03, ADR-11 for cutover)

**Context.** Shayan does not need the v1 history (2026-10-07).

**Decision.** `FEATURES.v1Migration = false` in `src/app/firstRun.ts`. On launch v2 never checks for v1 data and never shows the migration screen; Settings hides "Open migration". With no program stored the app opens on Programs with the import sheet already open; the first import becomes active and the app moves to Train. The migration code, its fixtures, tests and `npm run dryrun` stay in the repo, so flipping the flag brings the screen back. Any v1 blob on the phone is left untouched in the `kv` store and the `localStorage` mirror; Settings still offers "Download v1 backup" and the typed-confirm "Delete v1 data".

**Consequences.** The cutover has no dry run and no migration tap. Rollback to v1 still works because v1's data is untouched (see `06-status.md`).

---

## ADR-24 — "Lighthouse PWA pass" means installability + offline, measured as follows

**Context.** Lighthouse 12 removed the PWA category. The master prompt's acceptance criterion needs a concrete replacement.

**Decision.** Pass = (1) Lighthouse mobile performance ≥ 90, accessibility = 100, best practices = 100, CLS < 0.1; (2) manifest with `id`, `start_url`, `scope`, `display: standalone`, 192/512 `any` and 512 `maskable` icons, `apple-touch-icon`; (3) Workbox precache of every built asset, verified by loading the installed app in airplane mode; (4) Chrome DevTools → Application → Manifest shows no installability errors on the deployed https URL. (1) is automated locally (`vite preview` + headless Chrome) and recorded in `06-status.md`; (2)–(4) are gym-checklist items after cutover because they need https.
