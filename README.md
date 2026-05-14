# Trainloop

Personal workout tracker — single-file React PWA built on the DeLoop architecture pattern.

## What it does
- Push / Pull / Legs split (Sat-Sun-Mon · Wed-Thu) with Tue/Fri rest days
- Working-set logging with **effort scale** (Easy / Good / Limit / Fail) instead of RIR
- Auto-calculated warm-ups (50% / 70% / 85%) for primary lifts
- Per-exercise progression suggestion based on last session
- Garmin modal (duration / HR / kcal / recovery) at end of session
- Stats tab — last 5 sessions per exercise
- Export tab — text summary (coach format) or full JSON, copy-to-clipboard

## Architecture
- **Single `index.html`** — React via CDN + Babel standalone, no build step
- **Triple-layer storage** — IndexedDB primary, localStorage + sessionStorage mirror
- **Single key** `trainloop-data` — one JSON blob (`sessions`, `restDays`, `history`)
- **Password gate** — `shyn` (mirrors DeLoop)
- **PWA** — `manifest.json` + `sw.js` (network-first HTML, cache-first assets)

## Deploy
GitHub Pages auto-deploys from `main` branch root in ~60s.

## Local dev
Just open `index.html` in a browser, or serve the folder with any static server. No build, no install.
