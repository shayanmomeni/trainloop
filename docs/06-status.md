# 06 — Status (end of autonomous run, 2026-10-06)

Branch: **`v2`** (8 commits ahead of `main`; `main` is still the live v1 app, ADR-21). Nothing has been pushed or deployed. The real v1 migration has not been run. No existing data or history was touched.

## What's built

| Slice | Done | Where |
|---|---|---|
| Phase 2 | TypeScript domain (types, dates, rest parsing, supersets, muscles, warm-up, **double-progression engine**, deload, volume/PRs, history derivation); IndexedDB v2 schema additive over v1's `kv`; repository; backup contract; **v7/v8 importer**; **v1→v2 migration planner with dry-run report** + fixtures recovered from git | `src/domain`, `src/data`, `docs/02-architecture.md` |
| 1 Skeleton | Vite + React + TS, PWA (precache, auto-update toast, generated icons), **Slate dark default + Chalk light toggle + Auto**, 5-tab bottom nav, 84 KB gzipped, zero CDN | `src/app`, `src/styles`, `public/icons` |
| 2 Backup | Download backup JSON (stamps last-backup), restore from file/paste with format check + replace confirmation; **migration screen**: v1 backup download → dry-run counts and warnings → explicit Apply; "Start fresh" keeps v1; Settings v1 section; typed-confirm Reset app / Delete v1 | `src/features/settings` |
| 3 Programs | Import v7 file or paste (every problem listed with its JSON path; `note`/`notes` both accepted; SS-A/SS-B pairing; duplicate-id rejection), list, set active, day detail with supersets + coach notes, export v8, delete | `src/features/programs`, `public/samples/program-v7-example.json` |
| 4 Session | Day picker + date stepper, lazy session on first set, superset grouping, one open card, coach notes always visible, last session + suggestion + "why" sheet, warm-up check rows from the live load, load/reps steppers (long-press coarse, tap-to-type), **6-button RIR row = save**, undo toast, edit/delete via sheet, **rest timer** (timestamp-based, +30/skip, beep/haptic/toast, wake lock), **auto-advance**, skip, one-off swap (+undo), add exercise, extra sets, finish sheet (duration, sleep, energy, pain, notes, optional watch data), **summary** (sets, duration, PRs, "go up next time"), reopen/edit after finish | `src/features/session` |
| 5 Progression | Engine drives every card and the summary; Settings → progression defaults (increments per load type, target RIR); **per-exercise overrides** (increment, target RIR, confirm-twice) from the card's why-sheet, stored on the program (v8 fields) and pushed into the open session; Settings → Training: **deload switch**, timer auto-start/beep/vibrate | `src/data/programOverrides.ts`, `OverridesPanel.tsx`, `TrainingSection.tsx` |

## What's tested

`npm test`: **99 tests, 10 files**, all green. `npm run build`: typecheck (strict) + Vite + PWA, clean.

- `rest` (ranges, units, zero, garbage) · `supersets` (prefix parse, pairing, explicit v8 groups, display grouping) · `muscles` (24 names) · `warmup` (rounding, floors, schemes) · `progression` (16 cases: qualify rule, increments per load type and override, hold/add-reps, fail −7.5 %, rep-floor guards, heaviest-set anchor, deload exclusion, confirm-twice, per-exercise RIR, bodyweight) · `volume` (hard sets, tonnage, weeks, PRs, rolling average) · `programImport` (master-prompt v7 example verbatim, note/notes, SS pairing, lossless round trip, v8 overrides, 10 error cases, warnings) · `v1-to-v2` (counts, date-based program linking, snapshot-by-id, RIR mapping, swaps/extras, watch/notes/bodyweight/legacy, unmatched history warning, determinism, **real IndexedDB upgrade keeps `kv` byte-equal**) · `sessionLogic` (create incl. deload, log/update/remove, extra sets, skip, swap/undo, add, rest, finish, summary) · `programOverrides`.
- Browser-verified in the built-in browser at 375×812 on the synthetic v1 seed: migration dry run + apply, theme toggle, program paste-import + detail, logging sets, timer, auto-advance, warm-up rows, typed loads, finish + summary, reopen, overrides save.

## What's open

See `05-open-issues.md`. Headline: **O-1** real-data dry run, **O-2** not deployed, **O-3** iOS foreground-only timer signal, **O-5** undo toast placement.

## Exactly what to test on your phone

The app is not deployed (hard stop), so test over the LAN. On the PC:

```bash
npm run build && npm run preview -- --host
```

Open `http://<your-pc-ip>:4173/trainloop/` in Safari on the iPhone (same Wi-Fi). Over plain http the service worker and "Add to Home Screen" won't work; everything else does. This is a **fresh, empty** v2 — it does not see your real v1 data (that lives in the Safari origin of the GitHub Pages site).

1. **Theme**: Settings → Dark / Light / Auto. Check legibility of the RIR row colours in both.
2. **Import**: Programs → Import → Choose JSON file → pick the coach's v7 file (or `public/samples/program-v7-example.json` from the PC). Confirm: notes show, SS-A/SS-B appear as one "Superset" group, rest "2-3min" shows as "3 min". Set it active.
3. **Train → today**: the correct day opens (or Rest). Expand exercise 1. Read the coach note. Tap the load value, type a number, confirm the warm-up rows fill (50/70/85 %). Tap a warm-up row to check it.
4. **Log a set**: set load/reps with the steppers (long-press − / + for big steps), tap an RIR button. Expect: saved row appears, toast with Undo, session bar with "1 of N" and a rest countdown. Tap +30, tap ✕ to skip rest.
5. **Timer in background**: log a set, lock the phone or switch apps for 30 s, come back. The countdown must show the right remaining time; if it ended while away you get one beep + "Rest done". Beep only sounds while the app is open on screen (iOS).
6. **Auto-advance**: log the last set of an exercise; 0.75 s later the card collapses and the next one opens and scrolls into view. Check the new card isn't hidden under the sticky header (O-6).
7. **Undo / edit / delete**: Undo on the toast; tap a saved row → Edit (changes values) and Delete.
8. **Skip / swap / add**: Skip an untouched exercise; Swap one (keeps sets/reps), Undo swap; + Add exercise at the bottom.
9. **Finish**: tap Finish, fill sleep/energy/notes, Finish workout. Summary card shows sets, duration, PRs, "go up next time". Tap Reopen, change a set, Finish again, confirm no auto-advance while editing a finished session.
10. **Next session suggestion**: on the next day of the same exercise (step the date forward with ›, pick the same day pill) the card shows "Last · date" and the suggestion line; tap ⓘ, read the reasoning, try "This exercise only" overrides.
11. **Deload**: Settings → Training → Deload on; step to a new date; cards show half the sets and "target … @ RIR 4"; the header has a Deload chip.
12. **Backup**: Settings → Download backup. Open the file in Files, check it has `formatVersion: 2`. Restore it; counts should match.
13. **Danger zone**: Reset app → type RESET. App returns to empty.

What I most want to hear back: RIR-row size with sweaty thumbs (ADR-12 check), whether the 6 buttons beat the old 4 labels, timer behaviour on lock, and the auto-advance scroll position.

## Next 3 steps

1. **Real dry run (O-1).** On the phone, in the live v1 site's Safari origin, we need the v1 export: v1 → Profile → Data controls → Export all data (JSON). Drop that file (photos stripped) into `src/data/migrations/fixtures/` as a test fixture, run `planMigration` on it, read every warning, fix matching rules if any exercise falls back to position. Only then plan the cutover.
2. **Slices 6–8**: deload nudge test + gym verification (6), History & analytics with bodyweight log (7), Coach Report markdown with golden-file test (8).
3. **Phase 4 cutover plan**: merge `v2` → `main`, switch Pages source to GitHub Actions (ADR-08), deploy, open the live site → migration screen → backup → dry run → Apply (Shayan's tap), then `03-gym-test-checklist.md`.
