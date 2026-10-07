# 06 — Status (end of second autonomous run, 2026-10-06)

**Update 2026-10-07:** v2 starts with an empty database (ADR-25). Local `main` now equals `v2`; nothing has been pushed. `origin/main` and the live site are still v1. See the revised cutover plan below.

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

## Cutover plan (revised 2026-10-07, ADR-25: empty start, no migration)

| # | Step | Who | State |
|---|---|---|---|
| 1 | Fast-forward local `main` to `v2` (`git merge --ff-only v2`). `main` holds the Vite app at the root, v1 under `legacy/v1/`. | me | **done, local only** |
| 2 | Switch GitHub Pages source to **GitHub Actions** (clicks below). Must happen **before** the push: with "Deploy from a branch", Pages would serve the raw Vite `index.html`, which needs a build and shows a blank page. | **you** | waiting |
| 3 | `git push origin main`. The Deploy workflow runs tests + build and publishes `dist/`. ~2 min. | you, or me on your go | waiting |
| 4 | Check: Actions tab → "Deploy" run green → `https://shayanmomeni.github.io/trainloop/` shows v2 (dark, Programs tab, import sheet open). | you | — |
| 5 | Phone: delete the old Trainloop home-screen icon, open the URL in Safari, Share → Add to Home Screen. Programs → Choose JSON file → coach's program. Train opens on today. | you | — |
| 6 | Settings → Backup → Download backup once the program is in. Then the gym checklist (`03-gym-test-checklist.md`). | you | — |
| 7 | Optional, any time: Settings → Danger zone → Delete v1 data (typed confirm). v2 never reads it. | you | — |

### Step 2 — exactly what to click

1. Open `https://github.com/shayanmomeni/trainloop` signed in as the owner.
2. Top tab bar → **Settings** (gear icon, far right).
3. Left sidebar, section "Code and automation" → **Pages**.
4. Under **Build and deployment** → **Source**: the dropdown currently says **Deploy from a branch**. Change it to **GitHub Actions**. It applies immediately; there is no Save button.
5. GitHub then shows suggested workflow cards ("Static HTML", "Jekyll", …). **Ignore them — do not click Configure.** The repo already brings its own workflow (`.github/workflows/deploy.yml`) with the push.
6. Leave "Custom domain" and "Enforce HTTPS" as they are.

The live v1 site should keep serving its last deployment until the push replaces it. If it shows a 404 in the minutes between the switch and the push, the push fixes it.

### Rollback

`git branch rollback bda8fd8 && git push origin rollback`, then Pages → Source → **Deploy from a branch** → branch `rollback`, folder `/ (root)` → Save. `main` is not rewritten. v1 then opens its own data: v2 bumped the IndexedDB version to 3, so v1's request for version 1 fails, and v1 falls back to its `localStorage` mirror, which holds the same blob and which v2 never touches.

## Next 3 steps

1. You: step 2 (Pages source switch), then tell me to push, or push `main` yourself.
2. You: steps 4–6 on the phone; first gym session with the checklist.
3. Me, after gym feedback: O-5 (undo toast placement), O-6 (auto-advance scroll), and whether any legacy feature (home routine, daily check-in, photos) comes back as slice 11.
