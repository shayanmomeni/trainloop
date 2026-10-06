# 06 — Status (end of second autonomous run, 2026-10-06)

Branch **`v2`**, 13 commits ahead of `main`. Nothing pushed, nothing deployed, no real migration, no data deleted. `main` is still the live v1 (plus the two docs commits).

## What's built (slices 1–10 complete)

| Slice | Summary |
|---|---|
| 1–5 | See the previous status (shell, theme, backup/migration screen, program import, session mode, progression engine). |
| 6 | **History → Body**: bodyweight quick-log, 7-day average + delta vs previous week, 90-day chart, edit/delete; **weekly check-in** (sleep avg, HRV status, fatigue 1–10, back pain 0–10, adherence %, notes) with week stepper; **rest-day cardio** (type + minutes) with weekly total. IndexedDB v3 adds `checkins` and `cardio`; upgrade test proves v2 data survives. |
| 7 | **History → Exercises**: searchable list (best ever, sessions, last date), detail with Best / e1RM / Volume chart and per-session set rows. **History → Week**: sessions, hard sets (RIR ≤ 3, supersets count normally) per muscle vs the active program's planned sets, tap a session to open it in Train. |
| 8 | **Report**: week stepper → Coach Report markdown (week range, each session with duration, top set per exercise load × reps @ RIR plus all sets, skips/swaps/adds, watch data, pain/sleep/energy/notes; progression suggestions for next week; hard sets per muscle table; bodyweight 7-day avg + delta + weigh-ins; weekly check-in; cardio) → Copy / download `.md`. Golden-file test. |
| 9 | **Settings** complete: theme, units, deload, timer sound/vibrate/auto-start, increments + target RIR, backup/restore, optional **PIN lock**, v1 section, danger zone, build stamp. Backup-age reminder on the Train tab. |
| 10 | **Polish**: all controls ≥ 44 px, boot skeleton → CLS 0, AA contrast (ADR-23), `<main>` landmark, favicon, haptic on RIR tap, lazy migration chunk, manifest `id`. **Lighthouse 12 mobile: performance 99, accessibility 100, best practices 100, TBT 0 ms, LCP 1.7 s on throttled 4G.** |
| extra | `npm run dryrun -- <v1-export.json>` runs the migration planner on a real export on the PC (writes nothing). `.github/workflows/deploy.yml` (inert until cutover). One-time cleanup of v1's `trainloop-vNN` caches on first v2 load. `03-gym-test-checklist.md`, `04-changelog.md`. |

## What's tested

`npm test`: **111 tests, 14 files**, green. `npm run build`: strict typecheck + Vite + Workbox, clean. Bundle 87 KB gzipped + 7 KB lazy migration chunk.

New since last time: `checkin` (7-day stats, week lookup, cardio), `db` (v2→v3 upgrade keeps everything incl. `kv`; backup round-trip with/without the new arrays), `analytics` (exercise index, chart series, planned sets per muscle, week summary), `report` (golden snapshot + empty week), `programOverrides`. Browser-verified at 375×812: Body logging, check-in, cardio, exercise detail charts, week view, report generation, PIN set/lock/unlock/remove, Lighthouse runs on the production build.

## What's open

`05-open-issues.md`. Headline: O-1 real dry run, O-2 deploy (both yours), O-3 iOS foreground-only beep, O-5/O-6 gym-feel items.

## Exactly what to test on your phone (slices 6–10)

Same setup as before: `npm run build && npm run preview -- --host`, open `http://<pc-ip>:4173/trainloop/` in Safari (plain http: no SW, no install). Fresh empty v2.

1. **Body**: History → Body. Log today's weight. Log two more for earlier dates (change the date field). The 7-day avg and the "vs prev 7" tile update. Tap a row → Edit / Delete.
2. **Check-in**: fill sleep, fatigue, back pain, adherence, HRV, a note → Save. Step ‹ to last week → empty form; step › back → your values.
3. **Cardio**: log 45 min walk for today → weekly total shows. Tap the row → Delete.
4. **Exercises**: after logging a session (slice 4 steps), History → Exercises lists it with best ever. Open it: Best / e1RM / Volume toggle; chart needs ≥ 2 sessions, otherwise "One entry so far".
5. **Week**: hard sets per muscle vs plan bars turn green/amber/red. Tap the session row → Train opens on that date.
6. **Report**: Report → Generate → Copy → paste into Notes and read it: top sets, suggestions, muscle table, bodyweight, check-in, cardio. Download .md → Files.
7. **PIN**: Settings → Security → Set PIN 1234. Kill the app, reopen → PIN screen; wrong PIN shakes a "Wrong PIN"; right PIN enters. Remove PIN.
8. **Backup reminder**: after 3 sessions with no backup, a banner appears on Train; Back up → Settings; after downloading it disappears.
9. **Targets**: every button is comfortably tappable with a thumb; nothing jumps on load; tab labels readable.

## Cutover plan (for approval — nothing below has been executed)

Preconditions: you have tested on the phone over the LAN and are happy; the real dry run (step 1) shows matching set counts and only expected warnings.

1. **Real dry run on the PC.** On the phone (live v1 site): Profile → Data controls → Export all data (JSON) → AirDrop/Files to the PC. Run `npm run dryrun -- trainloop-YYYY-MM-DD.json`. Read the warnings. If any exercise shows as "stub snapshot" or falls back to position, I fix the matching rule and re-run before anything else. Keep that export file; it is also your v1 backup.
2. **Merge.** `git checkout main && git merge --ff-only v2` (fast-forward: `v2` contains `main`). `main` now holds the Vite app at the root and v1 under `legacy/v1/`.
3. **Pages source.** GitHub → repo Settings → Pages → Source: **GitHub Actions** (currently "Deploy from a branch: main / root"). Until this switch, a push would serve the Vite `index.html` without a build — so switch first, then push.
4. **Push** `main`. The workflow runs tests + build and deploys `dist/` to `https://shayanmomeni.github.io/trainloop/`. Takes ~2 minutes. Check the Actions tab is green.
5. **First open on the phone (same Safari origin as v1).** The v1 service worker is replaced by the Workbox one (same `sw.js` path). The app boots, finds the v1 blob in IndexedDB and shows the **migration screen**: tap **Download v1 backup** (second copy), read the dry-run counts (they must match step 1), tap **Apply**. This is the only write, and it is your tap.
6. **Verify**: Train shows WAR MODE v4.1 as active (or import the coach's current v7 and set it active); History → Exercises shows the migrated history; Settings → Backup → download a v2 backup immediately.
7. **Install**: Share → Add to Home Screen; delete the old v1 home-screen icon. Airplane-mode test. Then the gym checklist (`03-gym-test-checklist.md`).
8. **After one clean week**: Settings → Danger zone → Delete v1 data (typed confirmation). v1 is also still in git history and in the two backup files.

Rollback at any point before step 8: `git branch rollback bda8fd8 && git push origin rollback`, then Pages → Source → "Deploy from a branch: rollback / root". `main` is not rewritten. One caveat: once v2 has opened the phone's database it is at IndexedDB version 3, and v1 asks for version 1, so v1's IndexedDB read fails. v1 already handles that: it falls back to its `localStorage` mirror, which holds the same blob and which v2 never touches before "Delete v1 data". The v1 backup file from step 1 or 5 is the last resort (v1 → Profile → Data controls → Import).

## Next 3 steps

1. You: run the real dry run (step 1) and send me the output.
2. Me: fix any matching warnings, then wait for your go on steps 2–4.
3. You: steps 5–7 on the phone with the gym checklist; then we decide on slice 11 (home routine / Garmin check-in / photos) and O-5/O-6 from gym feedback.
