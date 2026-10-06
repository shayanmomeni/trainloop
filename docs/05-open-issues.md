# 05 — Open issues

Running list of things noticed, deferred or blocked during the build. Numbered so the status doc and commits can point at them. Updated 2026-10-06 (end of the autonomous run, slices 1–5).

## Blocked on Shayan (hard stops)

- **O-1 Real-data dry run not done.** The migration has only run on the synthetic v1 fixture. It must be run on Shayan's phone (the migration screen does this automatically and writes nothing) and the warnings read before Apply. Expected warnings: history buckets for exercises the v1 program swap orphaned, sessions whose exercise ids don't match by id and fell back to position.
- **O-2 Not deployed.** `v2` has never been pushed. Testing on the phone before cutover means running `npm run preview -- --host` on the PC and opening `http://<pc-ip>:4173/trainloop/` in Safari (plain http: the service worker and Add-to-Home-Screen do not work there, everything else does). See 06-status.md.

## Platform limits (documented, not fixable)

- **O-3 iOS rest-timer end signal only in the foreground.** No local notifications for web apps, no `navigator.vibrate`, Web Audio suspended in background. Implemented: timestamp-based countdown (always correct after backgrounding), beep + toast on return if the rest ended while away, Screen Wake Lock during a live session (iOS 16.4+ installed PWA only) so the screen stays on and the timer stays visible. ADR-14.
- **O-4 Haptics are Android-only.** `navigator.vibrate` is a no-op on iOS; the toast is the feedback.

## Known rough edges (polish slice)

- **O-5 Undo toast overlaps the RIR row** for 4 s when the expanded card's entry block sits at the bottom of the viewport. Options: move Undo into the session bar, or shrink the toast duration to 2.5 s. Decide after a gym test.
- **O-6 Auto-advance scroll** uses `scrollIntoView({block:'start'})`; the next card lands under the sticky header offset on some viewports. Verify on the phone; may need `scrollMarginTop`.
- **O-7 Warm-up sets can be toggled but not edited.** By design (v1 behaviour); if a different warm-up load is wanted, log it as an extra working set or ignore.
- **O-8 ESLint/Prettier not installed** (ADR-22). `tsc --strict` is the only static gate. Add in the polish slice.
- **O-9 Recovered program fixtures ship in the bundle** (~40 KB raw) because the migration embeds them. Could be lazy-loaded; irrelevant at 84 KB gzipped total.
- **O-10 Two sessions on one date** (different day templates) are supported by the model and the Train tab, but the History screen (slice 7) must list both.
- **O-11 Legacy measurement photos** are migrated into `legacy.measurements` and included in every backup file, so backups carry the photo bytes. Fine for now; a "backup without photos" option is a 10-line change if files get big.
- **O-12 Dev-only console noise**: Vite HMR logs a stale "does not provide an export" error after `store.ts` gains an export while a screen is open. Harmless; a full reload clears it. Not present in production builds.

## Decisions made on the fly (recorded as ADRs)

- ADR-21 v2 branch / main stays v1 · ADR-22 lint deferred.
- Zero rest (`"0s"`, `"none"`) is valid and means "no timer" (superset partner); the importer rejected it at first and the recovered v3 program needed it.
- Muscle heuristic checks rows/pulldowns before chest so "Chest-supported Row" is back.

## Not started (slices 6–10, Phase 4–5)

- Deload mode UI exists (Settings switch) and the engine honours it; the per-session "Deload" chip exists. Slice 6 is therefore mostly done; what remains is the "turn off after 7 days" nudge test and gym verification.
- Slice 7 History & analytics, slice 8 Coach Report, slice 9 full Settings (PIN lock), slice 10 polish + Lighthouse.
- Phase 4 real migration + deploy + gym checklist (`03-gym-test-checklist.md`), Phase 5 README/changelog.
