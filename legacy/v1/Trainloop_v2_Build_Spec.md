# Trainloop v2 — Build Spec

**For Claude Code. Drafted 16 May 2026. Coach: Claude.**

You are working on `trainloop/` — Shayan's personal workout tracker. The v1 app exists at `index.html` (single-file React + Babel CDN, IndexedDB storage, password gate, PWA). It works. We are now refactoring for maintainability and adding features needed for long-term use.

**Working principle: not over-engineering. Good enough for one user, easy to edit, easy to debug.**

Work in phases. After each phase, stop and let Shayan test before moving on. Ask before any architectural decision not specified here.

---

## Phase 0 — Audit & Report (READ-ONLY, NO CODE CHANGES)

Before touching anything, read `index.html` end to end and answer these in a single message back to Shayan. Do not start coding until he confirms.

1. **Suggestion logic check.** Find the function that computes "next session suggestion." Confirm or deny: does it actually read the previous session's effort label (EASY/GOOD/LIMIT/FAIL) and adjust?
   - EASY → suggest +increment weight, same rep target
   - GOOD → same weight, push for +1 rep
   - LIMIT → same weight, same reps (you're at the ceiling)
   - FAIL → suggest -5 to -10% weight
   - If logic is missing or wrong, quote the current code and propose the fix (do not apply yet).

2. **Stats tab inventory.** What metrics does the Stats tab currently show? List every chart, number, and per-exercise view that exists. Shayan's screenshot showed only "Sessions Logged" and "Exercises Tracked" — confirm if that's all, or if more appears once data is logged.

3. **Data model.** Document the current schema: how are sessions, exercises, and sets stored in IndexedDB? Key paths, indexes, fields. One paragraph + a code-block sketch.

4. **End-session flow.** Is there currently any "End Session" / "Finish Workout" button? What happens when a session ends? Is there a summary screen?

5. **Edit/delete capability.** Can a user currently fix a mis-logged set or delete a session? If yes, how? If no, confirm.

6. **Storage layer.** Is IndexedDB used directly or via a wrapper (Dexie etc.)? Are localStorage/sessionStorage fallbacks actually wired up?

Once these six are answered, wait for green light before Phase 1.

---

## Phase 1 — Architecture Refactor

Goal: split the monolithic `index.html` into named files Shayan can find and edit without scrolling 2000 lines. **No build step. Still CDN React + Babel.** Multiple `<script type="text/babel">` tags loaded in order.

### Target structure

```
trainloop/
├── index.html              # Shell only: HTML scaffold, CSS, script tags in order
├── manifest.json
├── sw.js
├── src/
│   ├── data/
│   │   ├── programs.js     # Beach Body Cut v3 + future blocks (plain JS exports)
│   │   └── exercises.js    # Exercise metadata: type (stack/plate/dumbbell), gym80 ID, notes
│   ├── lib/
│   │   ├── storage.js      # IndexedDB wrapper + localStorage fallback. ALL persistence goes through this.
│   │   ├── logic.js        # Progression algorithm, warm-up calc, effort → next-weight mapping
│   │   └── utils.js        # Date formatting, ID generation, small helpers
│   ├── components/
│   │   ├── App.js          # Root: tab router, auth gate, active-block context
│   │   ├── TrainTab.js
│   │   ├── StatsTab.js
│   │   ├── ExportTab.js
│   │   ├── ProfileTab.js          # NEW
│   │   ├── MeasurementsTab.js     # NEW
│   │   ├── HomeRoutineTab.js      # NEW
│   │   ├── ExerciseCard.js
│   │   ├── WorkingSet.js
│   │   ├── EndSessionModal.js     # NEW (Garmin entry)
│   │   └── EditDeleteSheet.js     # NEW
│   └── styles.css          # Optional split if Tailwind utility classes get heavy
└── README.md               # Brief: how to edit programs, where data lives, how to debug
```

### Loading order in `index.html`

```html
<!-- Libraries first -->
<script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>

<!-- Data layer -->
<script type="text/babel" src="src/data/exercises.js"></script>
<script type="text/babel" src="src/data/programs.js"></script>

<!-- Lib layer -->
<script type="text/babel" src="src/lib/utils.js"></script>
<script type="text/babel" src="src/lib/storage.js"></script>
<script type="text/babel" src="src/lib/logic.js"></script>

<!-- Components (leaf to root) -->
<script type="text/babel" src="src/components/WorkingSet.js"></script>
<script type="text/babel" src="src/components/ExerciseCard.js"></script>
<script type="text/babel" src="src/components/EndSessionModal.js"></script>
<script type="text/babel" src="src/components/EditDeleteSheet.js"></script>
<script type="text/babel" src="src/components/TrainTab.js"></script>
<script type="text/babel" src="src/components/StatsTab.js"></script>
<script type="text/babel" src="src/components/ExportTab.js"></script>
<script type="text/babel" src="src/components/ProfileTab.js"></script>
<script type="text/babel" src="src/components/MeasurementsTab.js"></script>
<script type="text/babel" src="src/components/HomeRoutineTab.js"></script>
<script type="text/babel" src="src/components/App.js"></script>
```

Each module attaches its exports to a single namespace, e.g. `window.TL.storage`, `window.TL.logic`, `window.TL.components.TrainTab`. Keep it simple — no module bundler.

### What goes where (key examples)

- **Changing the program next month**: Shayan edits `src/data/programs.js` only. That file exports an array of blocks. Active block is the one whose date range covers today, or the last block created.
- **Fixing a storage bug**: only `src/lib/storage.js`.
- **Changing the suggestion rule**: only `src/lib/logic.js`.

Document this in `README.md` so future-Shayan (or future-Claude-Code) doesn't have to hunt.

---

## Phase 2 — Features

### 2.1 Blocks system (foundational — do this first)

Add a `blocks` collection in storage. Each block:

```js
{
  id: "block_2026_05_16",
  name: "Beach Body Cut v3",
  phase: "cut",              // cut | maintenance | bulk | recomp
  startDate: "2026-05-16",
  endDate: "2026-06-12",     // nullable; null = ongoing
  programRef: "cut_v3",      // points to a program in programs.js
  goal: "75kg @ 12% BF",
  notes: ""
}
```

Every session logged gets `blockId` attached. Migration: existing sessions get assigned to `block_2026_05_16` (cut v3).

UI: blocks are managed from the Profile tab (see 2.2). No need to expose creation flow on Train tab.

### 2.2 Profile tab

New tab. Replaces the "SHAYAN · BEACH BODY CUT v3" header text that currently eats space on every screen — remove that header from all other tabs.

Sections:

1. **Identity card** (top): name, age, height, current weight (from latest measurement), current block name + day X of Y.
2. **Block history**: vertical timeline. Each block shows name, dates, phase, goal, summary stats (total sessions, total sets, weight delta if measurements span the block). Tap a block → drill-in showing all sessions in that block with edit/delete affordance.
3. **Manage blocks**: "+ New block" button. Form for fields above. Edit/end existing block.
4. **Data controls** (bottom): "Export all data (JSON)", "Import data (JSON)", "Clear all data" (with double confirm).

### 2.3 Measurements tab

New tab. Weekly body data entry. Fields per entry:

- Date (defaults to today)
- Weight (kg)
- Body fat % (optional)
- Skeletal muscle (kg, optional)
- Waist at navel (cm)
- Photo (optional, stored as base64 in IndexedDB — single front shot, optional side)
- Notes

Views:

- Latest entry summary at top
- Line chart: weight over time (use a tiny lib like `chart.js` via CDN, or hand-rolled SVG — your call, but no heavy deps)
- Line chart: waist over time
- List of all entries, tap to edit/delete

### 2.4 Home routine tab

New tab. The 12-min daily routine from the program. Hardcoded list (lives in `src/data/programs.js` under `homeRoutine`):

1. Couch Stretch — 90 sec each side
2. Pigeon Pose — 60 sec each side
3. Glute Bridge — 2 × 15
4. Dead Bug — 2 × 10 each side
5. Cat-Cow — 10 reps
6. Wall Sit (optional) — 30–60 sec

UI: today's date at top. Each exercise is a row with a checkbox. Mark done → saves with timestamp. Bottom: current streak (consecutive days with at least items #1 and #4 completed — those are the priority).

Optional small touch: show a 7-day dot grid above the list (green dot = day completed, gray = missed).

### 2.5 Garmin manual entry — End Session modal

After the last set of a session is logged, show a "Finish Workout" button at the bottom of Train tab. Tapping it opens a modal:

```
WORKOUT SUMMARY — Saturday, 16 May 2026

Duration         [auto-calculated from first to last set timestamp, editable]   min
Avg HR           [    ]   bpm
Max HR           [    ]   bpm
Calories         [    ]   kcal
Time in zone 4+  [    ]   %    (optional)
Recovery hours   [    ]   hr   (optional)

Notes (optional)
[                                                          ]

  [ Save ]   [ Skip Garmin data ]
```

Save these fields onto the session record:

```js
session.garmin = {
  durationMin, avgHr, maxHr, kcal, zone4Pct, recoveryHr, notes
}
```

Stats tab uses these to surface trends (see 2.6).

### 2.6 Stats tab — expanded

After audit, propose a target layout. At minimum it must show:

- **Per-exercise progression**: line chart of top-set weight × reps over time, one chart per exercise, filtered to the active block by default with a toggle to "all time."
- **Volume by week**: total sets per body part for the active block.
- **Session intensity trend**: avg HR + duration over time (from Garmin data).
- **Rest discipline check** (from Garmin): for sessions with ≥12 working sets and duration < (sets × 2 min), flag as "rushed." This directly addresses Shayan's known issue.
- **Effort distribution**: % of sets at EASY / GOOD / LIMIT / FAIL for the active block. Too many EASY = under-loading. Too many FAIL = too aggressive.

Use the simplest viable charts. SVG hand-rolled is fine if you don't want a lib.

### 2.7 Edit / delete records

Long-press (or swipe-left on touch) on any logged set, session, measurement, or home-routine entry → bottom sheet with "Edit" and "Delete". Delete shows a confirm. Editing a set re-opens the working-set form pre-filled.

Implement once as a generic `<EditDeleteSheet>` component that takes `{ recordType, recordId, onEdit, onDelete }`.

---

## Phase 3 — Design Pass

**Before writing any UI, read `/mnt/skills/public/frontend-design/SKILL.md`.** Apply its guidance.

Specific fixes Shayan called out from screenshots:

1. **Remove top header** ("SHAYAN · BEACH BODY CUT v3") from Train / Stats / Export tabs. Identity lives in Profile only. Each tab gets a clean title row: "PUSH — Chest Day" already does this well on Train; replicate that minimalism elsewhere.
2. **Expanded exercise card is too tall.** Compact the working-set UI: stack weight/reps on one row with steppers, effort buttons as a horizontal inline pill row (icons + short label, not full cards). Target: full working-set entry visible without scrolling on a 380px-wide phone.
3. **Effort buttons too big.** Make them a single horizontal row, ~56px tall total. Selected state = filled with that color; unselected = outlined.
4. **Lime accent contrast.** Current `#a3e635` on `#212121` reads soft. Test `#bef264` or `#d9f99d` for the primary accent on dark; keep `#a3e635` for filled buttons only. Verify WCAG AA contrast on body text.
5. **Tab bar**: confirm icons are clear at small size. Add Profile, Measurements, Home routine — that's 6 tabs total. If 6 is too many on narrow screens, group: bottom bar shows Train / Stats / More, and More opens a sheet with Profile / Measurements / Home / Export. Decide based on what fits cleanly.
6. **Card density**: increase line-height in metadata rows ("Target: 4×6-10 Rest: 2-3 min"), they currently feel cramped.

Do not redesign brand identity. Lime + dark gray stays.

---

## Phase 4 — Self-check page

Add `selfcheck.html` (or a hidden route `?selfcheck=1`). When loaded, runs these checks in order and shows a pass/fail list:

- [ ] Storage write/read roundtrip (write a dummy session, read it back, delete it)
- [ ] Password gate redirects unauth → login
- [ ] Active block resolves correctly for today's date
- [ ] Last session for "3042 Dual Incline Chest Press" loads (or "no prior session" message)
- [ ] Export produces valid JSON that re-imports cleanly
- [ ] Service worker is registered
- [ ] All required IndexedDB stores exist

Output: simple list, green check or red X, with the error message inline. Total dev time: ~1 hour. Shayan runs this after any deploy.

---

## Acceptance checklist (after all phases)

- [ ] `index.html` is under 200 lines (shell only)
- [ ] Editing `src/data/programs.js` is enough to add the next block's workouts
- [ ] All five new tabs work and persist data
- [ ] Garmin modal appears at end of session, data is saved, Stats reflects it
- [ ] Any logged record can be edited or deleted
- [ ] Self-check page passes on a fresh device
- [ ] README explains the file layout in under 30 lines
- [ ] No new dependencies beyond what `index.html` already loads, unless explicitly justified

---

## Notes for Claude Code

- Stay inside the existing DeLoop architectural pattern. No build tools, no TypeScript, no module bundler.
- When in doubt, prefer fewer features done well over more features half-done.
- Commit per phase so Shayan can roll back if a phase regresses something.
- Ask before adding any new CDN library. SVG hand-rolling is fine for small charts.
- The Garmin numbers and rest-discipline check are not cosmetic — they directly address a real coaching insight from Shayan's Wed 14 May session data (32 min for 16 sets = under-rested). Build that trend visualization well.

End of spec.
