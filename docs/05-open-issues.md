# 05 — Open issues

Running list of things noticed, deferred or blocked. Updated 2026-10-06 (end of the second autonomous run, slices 6–10 done).

## Blocked on Shayan (hard stops)

- **O-1 Real-data dry run not done.** Only the synthetic fixture has been migrated. Two ways to do it, both write nothing: (a) on the PC, `npm run dryrun -- <v1-export.json>` prints the report and every warning; (b) on the phone after cutover, the migration screen shows the same. Do (a) first. Expected warnings: history buckets orphaned by the v1 program swap, sessions whose exercise ids fell back to position.
- **O-2 Not deployed.** `v2` has never been pushed. The deploy workflow file exists on the branch but is inert until it is on `main`, pushed, and the Pages source is switched to GitHub Actions. Cutover plan in `06-status.md`.

## Platform limits (documented, not fixable)

- **O-3 iOS rest-timer end signal only in the foreground.** No web local notifications, no vibration API, Web Audio suspended in background. Implemented: timestamp countdown (always correct), beep + toast on return if the rest ended while away, Screen Wake Lock during a live session (iOS 16.4+ installed PWA). ADR-14.
- **O-4 Haptics are Android-only.**

## Known rough edges (post-cutover polish)

- **O-5 Undo toast overlaps the RIR row** for 4 s when the entry block is at the bottom of the viewport. Decide after a gym test (move Undo into the session bar, or shorten).
- **O-6 Auto-advance scroll** lands the next card at the viewport top; the sticky expanded header may cover its first line on some heights. Verify on the phone; `scroll-margin-top` is the likely fix.
- **O-7 Warm-up sets toggle only** (no editing). By design.
- **O-8 ESLint/Prettier not installed** (ADR-22).
- **O-10 Two sessions on one date** are supported; History → Week lists both, the Train tab shows the one matching the day pill.
- **O-11 Legacy photos ride along in every backup** (`legacy.measurements`). A "backup without photos" switch is a 10-line change if files get big.
- **O-12 Dev-only HMR console noise** after adding store exports. Not in production.
- **O-13 Bodyweight chart shows only the last 90 days**; migrated May entries are in the list, not the chart. Add a range toggle if wanted.
- **O-14 `rest "0s"` exercises never start a timer**; the next exercise's rest covers the pair. Intended for supersets, but a coach file that uses "0s" on a single exercise gets no timer.
- **O-15 PIN has no recovery path** (by design: no backend). The Security sheet says so.
- **O-16 Spec token deviation** for secondary text contrast (ADR-23). If the Chalk theme now reads too dark, the values are in `tokens.css` and only need to stay ≥ 4.5:1.

## Resolved since the first run

- O-9 (fixtures in the main bundle) → split into a lazy chunk in slice 10.
- Lighthouse CLS 0.148 → 0; contrast and landmark audits → 100.

## Not started

- Phase 4 cutover (needs approval), Phase 5 README/changelog polish after cutover, ESLint (O-8), possible slice 11 for legacy features (ADR-17: rest-day cardio is now covered; home routine, daily Garmin check-in and photos are not).
