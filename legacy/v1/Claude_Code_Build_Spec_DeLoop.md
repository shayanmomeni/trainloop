# Workout Tracker — Build Spec (DeLoop Pattern)

## Context

Personal workout tracker for Shayan. **Use the exact same architecture as DeLoop** — single HTML file, React via CDN, GitHub Pages, IndexedDB storage, password gate, PWA.

**Project name:** `Trainloop` (or whatever — keep it short)
**Repo target:** `github.com/shayanmomeni/trainloop`
**Live URL:** `shayanmomeni.github.io/trainloop`
**Password:** `shyn` (same as DeLoop)
**Color theme:** Same as DeLoop except swap accent from gold to lime
- `bg: #212121`, `cardBg: #2a2a2a`, `border: #3d3d3d`
- `textMain: #ececec`, `textDim: #8e8ea0`, `textMute: #6e6e80`
- `accent: #a3e635` (lime) — change from DeLoop's gold

## Reference Files

You should have two files in this folder:

1. **`workout_tracker.jsx`** — the reference React implementation. Mine this for all UI logic, component patterns, program data, suggestion logic, effort scale, warm-up calculations, day picker, stats tab, export tab. **Port this code to single-file React + Babel like DeLoop**, don't rewrite from scratch.

2. **This file** (`Claude_Code_Build_Spec_DeLoop.md`) — the architectural guidance.

## File Structure (mimic DeLoop exactly)

```
trainloop/
├── index.html           # Everything: HTML + CSS + React + program data
├── manifest.json
├── sw.js
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
└── README.md
```

## How to Port the JSX

The `workout_tracker.jsx` file uses:
- `import React, { useState, useEffect, useCallback } from 'react'`
- `import { ChevronDown, ... } from 'lucide-react'`
- `window.storage` API for persistence

**Replace these as follows:**

| Current | DeLoop-pattern equivalent |
|---|---|
| ES module imports | `const { useState, useEffect, useCallback } = React;` at top |
| `lucide-react` icons | Inline SVG strings OR Unicode symbols. See "Icons" below |
| `window.storage.get/set/list` | DeLoop's `loadAll()` / `saveAll()` helpers (triple-layer: IndexedDB → localStorage → sessionStorage) |
| Tailwind classes | Inline `<style>` block with CSS variables matching DeLoop's theme, plus utility classes if needed |
| `export default function` | `function WorkoutTracker() { ... }` then `ReactDOM.createRoot(...).render(<WorkoutTracker />);` |

Everything else (state logic, suggestion algorithm, warm-up math, effort scale, day picker, exercise card expand/collapse, stats tab, export tab, rest day form, Garmin modal) ports nearly 1:1.

## Storage Schema

Single JSON object stored under one key `trainloop-data`:

```js
{
  version: 1,
  sessions: {
    "2026-05-16:saturday": {
      date: "2026-05-16",
      day: "saturday",
      startTime: 1747401600000,
      exercises: [
        {
          id: "sat-1",
          loadType: "stack",
          warmups: [
            { weight: 25, reps: 8 },
            { weight: 35, reps: 5 },
            { weight: 42.5, reps: 3 }
          ],
          sets: [
            { weight: 50, reps: 8, effort: "good" },
            { weight: 50, reps: 8, effort: "good" },
            { weight: 50, reps: 7, effort: "limit" },
            null  // not yet logged
          ]
        }
      ],
      garmin: { duration: 68, avgHr: 132, maxHr: 168, calories: 380, recoveryHr: 28 }
    }
  },
  restDays: {
    "2026-05-17:tuesday": {
      date: "2026-05-17",
      day: "tuesday",
      activity: "walking",
      duration: 45,
      distance: 4.5,
      steps: 6500,
      avgHr: 105,
      calories: 220,
      homeRoutine: true,
      notes: ""
    }
  },
  history: {
    "sat-1": [
      { date: "2026-05-16", loadType: "stack", sets: [...] },
      { date: "2026-05-23", loadType: "stack", sets: [...] }
    ]
  }
}
```

Use the same `loadAll()` / `saveAll()` pattern from DeLoop (triple-layer write, single-key namespace). On every state change that touches data, call `saveAll(state)`.

## Auth (Copy from DeLoop)

Exact same pattern:
- On load, check `localStorage.getItem('trainloop-auth') === 'ok'`
- If not, show password screen
- On password match (= `'shyn'`), set `localStorage.setItem('trainloop-auth', 'ok')` and proceed
- Add a logout button somewhere subtle (settings tab or long-press header)

## Icons (Important)

The JSX uses `lucide-react`. Don't import a library — use these inline SVG components instead. Define once at top of script:

```jsx
const Icon = ({ name, size = 18 }) => {
  const icons = {
    check: 'M20 6L9 17l-5-5',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    chevronDown: 'M6 9l6 6 6-6',
    chevronUp: 'M6 15l6-6 6 6',
    x: 'M18 6L6 18M6 6l12 12',
    flame: 'M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 002.5 2.5z',
    info: 'M12 2a10 10 0 100 20 10 10 0 000-20zM12 8v4M12 16h.01',
    trendUp: 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
    edit: 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 113 3L12 15l-4 1 1-4 9.5-9.5z',
    activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
    barChart: 'M12 20V10M18 20V4M6 20v-4',
    download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
    clipboard: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
    coffee: 'M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z',
    footprints: 'M4 16v-2.38c0-2.43.79-4.62 2.31-6.31C7.83 5.62 9.5 4 12 4s4.17 1.62 5.69 3.31C19.21 9 20 11.19 20 13.62V16',
    heart: 'M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z',
    calendar: 'M19 4H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zM16 2v4M8 2v4M3 10h18'
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  );
};
```

Then use as `<Icon name="check" size={16} />` instead of `<Check size={16} />`.

## CSS Approach

Since there's no Tailwind, write a small set of utility classes in an inline `<style>` block. DeLoop already has this pattern. Match colors via CSS variables.

Sample:
```html
<style>
  :root {
    --bg: #212121;
    --card: #2a2a2a;
    --border: #3d3d3d;
    --text: #ececec;
    --dim: #8e8ea0;
    --mute: #6e6e80;
    --accent: #a3e635;
    --amber: #fbbf24;
    --blue: #3b82f6;
    --red: #ef4444;
  }
  body { background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", sans-serif; margin: 0; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 16px; }
  .btn-primary { background: var(--accent); color: #000; font-weight: 700; padding: 12px 16px; border: none; border-radius: 8px; cursor: pointer; }
  .btn-primary:disabled { background: #2a2a2a; color: var(--mute); }
  .stepper-btn { width: 40px; height: 40px; background: var(--card); border: 1px solid var(--border); border-radius: 8px; color: var(--text); }
  /* ... etc */
</style>
```

## Program Data

Port the `PROGRAM` constant verbatim from `workout_tracker.jsx`. It's a JS object with day keys (`saturday`, `sunday`, etc.) each containing an exercises array. Drop it as a `const PROGRAM = { ... }` at the top of the script block. ~150 lines.

## PWA (Copy from DeLoop)

- `manifest.json`: name "Trainloop", short_name "Trainloop", display "standalone", theme_color "#212121", lime accent color
- `sw.js`: cache index.html + manifest + icons, network-first for the main page (so updates land), cache-first for icons
- Add `<link rel="manifest" href="manifest.json">` and register sw in index.html
- Icon assets: 192x192 and 512x512 PNG, dark with lime accent (a simple dumbbell or "TL" monogram works)

## Features (in build order)

### Phase 1 — MVP, build first
1. HTML scaffold + password gate (copy from DeLoop)
2. Load/save helpers (port from DeLoop, namespace as `trainloop-data`)
3. Program data + day picker tabs
4. Exercise card with collapse/expand
5. Working set logging (weight + reps + effort + save)
6. Persistence — save on every change
7. Warm-up rows for exercises with `warmup: true`
8. Progression suggestion (port `suggestNext` from JSX)
9. Rest day form (Tue/Fri)
10. Garmin modal at end of session

### Phase 2 — Tabs + export
11. Stats tab (port from JSX)
12. Export tab — text summary + JSON, copy-to-clipboard button
13. PWA manifest + service worker

### Phase 3 — Polish
14. Effort info modal with the 5 scenarios (port from JSX)
15. Edit saved set (pencil icon)
16. Settings/logout button

## Effort Scale (KEEP EXACTLY AS-IS)

After every working set, user picks one of 4 buttons:
- **EASY** (blue) — 3+ reps in tank
- **GOOD** (lime) — 1-2 reps in tank ← target
- **LIMIT** (amber) — 0 reps in tank
- **FAIL** (red) — broke form or missed rep

This replaces "RIR" terminology. The user finds RIR confusing; the labeled buttons solve it.

## Export Format (CRITICAL — coach needs this format)

Text Summary export must produce exactly:

```
SHAYAN — WEEKLY EXPORT (YYYY-MM-DD)
==================================================

2026-05-16 (SATURDAY)
  3042 Dual Incline Chest Press: 50kg×8(G), 50kg×8(G), 50kg×7(L), 50kg×7(L)
    warm-ups: 25×8, 35×5, 42.5×3
  3041 Dual Chest Press: 40kg×10(G), 40kg×10(G), 40kg×9(L)
  ...
  GARMIN: 68min · avg HR 132 · max 168 · 380 kcal · recovery 28hr

REST DAYS:
--------------------------------------------------
2026-05-17: walking, 45min, 6500 steps, avg HR 105, 220 kcal · home routine: YES
```

Effort codes: E=easy, G=good, L=limit, F=fail. Weight format: `Xkg` for stack, `Xkg/side` for plate, `Xkg/hand` for dumbbell, `BW` for bodyweight.

Copy button uses `navigator.clipboard.writeText()`.

## Deployment Workflow (same as DeLoop)

```bash
git add .
git commit -m "vX: description"
git push
```

GitHub Pages auto-deploys in ~60 seconds.

Enable Pages: Repo settings → Pages → Source: `main` branch, root folder.

## Testing Checklist

- [ ] Password gate works (wrong password fails silently or shows error)
- [ ] All 5 training days load exercises from PROGRAM
- [ ] Rest days (Tue/Fri) show cardio form
- [ ] All 4 weight modes work (stack/plate/dumbbell/bodyweight)
- [ ] Warm-up weights auto-calculate from working weight, recalc on change
- [ ] Working sets save and persist after refresh
- [ ] Refresh page → state restores from storage
- [ ] Progression suggestion appears after 1st session
- [ ] Stats tab shows recent sessions per exercise
- [ ] Export Text Summary matches exact format above
- [ ] Copy to clipboard works on iPhone Safari
- [ ] PWA installs to iPhone home screen
- [ ] Add to home screen → app opens standalone (no Safari UI)
- [ ] Color theme matches DeLoop (dark + lime accent)

## Things to Watch Out For

1. **iPhone Safari date handling** — use ISO strings, not Date objects, for storage. Same as DeLoop.
2. **Service worker caching** — be careful with cache invalidation. Use `Cache-Control: no-cache` on `index.html` or bump SW version on each deploy.
3. **Babel standalone is heavy (~600KB)** — for a single-user gym app this is fine, but be aware.
4. **iOS doesn't show install prompt** — user has to "Add to Home Screen" manually via share menu. Add a one-time hint about this.
5. **Triple-storage write** — same as DeLoop, the save function writes to IndexedDB primarily, then mirrors to localStorage and sessionStorage as fallback. This is paranoid but the DeLoop pattern has it for a reason — Safari has cleared IndexedDB in some PWA edge cases.

## Final Note

This is meant to take **1-2 hours with Claude Code**, not 8-12. The reason:
- All the React logic is already written in `workout_tracker.jsx`
- The DeLoop scaffold is proven and copy-pasteable
- No backend = no API design, no auth tokens, no DB schema, no deployment config beyond GitHub Pages

If you find yourself building more than that, you're probably re-deriving something that's already in the JSX file. Stop and re-read it.
