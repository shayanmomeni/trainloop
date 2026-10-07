# Trainloop

Personal offline-first workout-logging PWA (one user). **v2** is a Vite + React + TypeScript rebuild on the `v2` branch; the live v1 app (CDN React + Babel, `main` branch, moved to `legacy/v1/`) stays deployable until cutover.

## Commands

```bash
npm install            # once
npm run dev            # http://localhost:5173/trainloop/  (?devseed=v1 writes a synthetic v1 blob to test the migration screen)
npm test               # vitest, 99 tests
npm run typecheck      # tsc --strict
npm run build          # typecheck + vite build + service worker → dist/
npm run preview -- --host   # serve dist/ on the LAN for phone testing (http: no SW / install)
npm run icons          # regenerate public/icons/*.png from icon.svg
npm run extract:v1-programs # re-extract the recovered v1 program fixtures from git
npm run dryrun -- export.json  # dry-run the v1→v2 migration on a real v1 export (writes nothing)
```

Deploy is **not** wired to run automatically yet (see `docs/01-decisions.md` ADR-08 and the hard stops in `docs/06-status.md`).

## Layout

```
src/domain/     pure TypeScript: types, progression engine, warm-up, supersets, rest parsing, volume/PRs
src/data/       idb schema v2, repository, store, program importer (v7/v8), v1→v2 migration planner
src/features/   screens: session (Train), programs, history, report, settings
src/ui/         primitives: Stepper, Sheet, Toast, Icon, files, sound
src/styles/     tokens.css (Slate dark default, Chalk light), base.css
public/         icons, samples/program-v7-example.json
docs/           00-audit, 01-decisions (ADR log), 02-architecture, 05-open-issues, 06-status
legacy/v1/      the v1 app as deployed on main
```

## Program JSON

Import the coach's v7 file unchanged (Programs → Import). `note` and `notes` both work; `SS-A `/`SS-B ` name prefixes pair supersets; absent weekdays are rest days. v8 adds optional `targetRir`, `increment`, `confirmTwice`, `muscles`, `warmupScheme`, `superset`, `restSec`. Export always writes v8.

## Data safety

Everything is in IndexedDB `trainloop-db` (version 3). v2 starts empty and opens on Programs → Import. A v1 blob on the device (the `kv` store) is never read or modified; Settings can download or delete it. The v1→v2 migration is built but switched off (`src/app/firstRun.ts`, ADR-25). Settings → Backup downloads the full v2 JSON; Restore replaces v2 data only.

## Deploy

Push to `main` → `.github/workflows/deploy.yml` runs tests, builds, and publishes `dist/` to GitHub Pages. Requires the repo's Pages source to be "GitHub Actions".
