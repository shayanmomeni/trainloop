# 04 — Changelog

## v2.0.0 (unreleased, branch `v2`, 2026-10-06)

Rebuild on Vite + React + TypeScript. See `01-decisions.md` for the why.

- **Data**: IndexedDB v3 with typed stores (programs, sessions, bodyweight, checkins, cardio, settings, meta, legacy). Sessions carry exercise snapshots; no derived history cache. v1 blob untouched until explicitly deleted.
- **First run**: empty database; opens on Programs with the import sheet open; first import becomes active and moves to Train (ADR-25).
- **Migration (built, switched off)**: dry-run → backup → explicit apply, Beach Body Cut v3 recovered from git. Behind `FEATURES.v1Migration`; v1 data on the phone is left untouched.
- **Programs**: v7 JSON import verbatim (file or paste), v8 superset, `note`/`notes`, SS-A/SS-B supersets, duplicate-id rejection, lossless export.
- **Session**: one-tap RIR logging, warm-up ramp, timestamp rest timer with +30/skip, auto-advance, undo, edit/delete, skip/swap/add, finish with notes and summary (PRs, progression hits).
- **Progression**: double progression with fail/rep-floor guards, per-load-type increments, per-exercise overrides, confirm-twice, deload mode.
- **History**: per-exercise charts (best set, e1RM, volume), weekly hard sets per muscle vs plan, bodyweight 7-day average, weekly check-in, cardio.
- **Coach Report**: weekly markdown, copy + download.
- **Settings**: theme (Slate dark default / Chalk / Auto), increments, target RIR, timer, deload, backup/restore, optional PIN, danger zone.
- **PWA**: bundled (no CDN), precached, generated icons, Lighthouse 99/100/100, CLS 0.

## v1 (main, 2026-05-14 → 2026-08-15)

CDN React + Babel single-page app. Moved to `legacy/v1/`. Last cache version `trainloop-v53`.
