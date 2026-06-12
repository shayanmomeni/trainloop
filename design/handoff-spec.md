# TrainLoop v2 — Handoff Spec (Chalk)

Companion to `TrainLoop V2 Chalk.dc.html` (interactive prototype), `TrainLoop Design System Chalk.dc.html` (rendered tokens + components) and `Effort Row Real Size.dc.html` (1:1 legibility check). This document is the implementation contract for Claude Code.

Theme decision: **light ("Chalk")**, chosen for legibility in brightly-lit gym halls (dark UIs on glossy screens become mirrors). Token *names* map 1:1 to the approved dark counter-proposal ("Slate"), so adaptive dark mode is a `prefers-color-scheme` values swap — ship Chalk first, add Slate later without touching markup.

---

## 1. Tokens

### 1.1 Color — replace the contents of `:root` in `src/styles.css`

| Token | Chalk (ship now) | Slate (adaptive, later) | Role |
|---|---|---|---|
| `--bg` | `#F2F0EA` | `#1A1F29` | App background (warm stone / navy slate — never pure black or white) |
| `--card` | `#FBFAF7` | `#232A36` | Resting card / list row |
| `--card-raised` | `#FFFFFF` | `#2A3240` | Expanded card, bottom sheets, toasts |
| `--card-sunken` | `#EEECE5` | `#161B23` | Completed exercise card |
| `--bar` | `#FFFFFF` / `#F7F5F0` | `#1F2530` / `#171C25` | Session bar / tab bar |
| `--border` | `rgba(29,28,25,0.09)` | `rgba(255,255,255,0.07)` | Hairline on every card |
| `--border-strong` | `rgba(29,28,25,0.14)` | `rgba(255,255,255,0.12)` | Ghost buttons, inputs |
| `--ink` | `rgba(29,28,25,*)` | `rgba(255,255,255,*)` | Alpha-tint base for insets/tracks (3–6%) |
| `--text` | `#1D1C19` | `#EDF0F5` | Primary text |
| `--text-dim` | `#6E6A61` | `#9AA5B5` | Secondary text |
| `--text-faint` | `#9A958A` | `#66707F` | Labels, meta, inactive tabs |
| `--text-done` | `#A39E93` | `#7C8694` | Completed card titles |
| `--accent` | `#0E7569` (petrol) | `#A78BFA` (violet) | **Only**: primary action, progress fill, Next chip, suggestion line, streak, workout calendar cells |
| `--accent-ink` | `#FFFFFF` | `#1A1F29` | Text on accent fills |
| `--selected` | `#1D1C19` (ink pill) | `#EDF0F5` | Selected day / range pill bg; text = `--bg`-side |
| `--info` | `#1D6FE8` | `#6CB2FF` | Easy, rest days, Custom chip |
| `--success` | `#128A45` | `#3FD68F` | Good, volume ≥100% |
| `--warning` | `#B96E00` | `#FFC559` | Limit, volume 70–99%, Cut chip |
| `--danger` | `#D9342B` | `#FF7A76` | Fail, volume <70%, destructive |

**Tint rule:** a role's tint is always `rgba(role, alpha)` behind the role at 100% — never a second hue. Chalk alphas: button fill `.06–.10`, chip fill `.10–.14`, effort border `.40–.45`, open-card border `.40`. (Slate uses the same recipe at `.10–.13` fills.)

**Accent collision rule:** the accent hue family (teal on Chalk, violet on Slate) never overlaps the four effort hues. Don't introduce teal/violet data colors.

**Effort mapping (unchanged semantics, retuned hues):**
EASY → `--info` · GOOD → `--success` · LIMIT → `--warning` · FAIL → `--danger`.
All four ≥ 4.5:1 on `--card-raised`; separable by lightness as well as hue (CVD-safe). Verified at real size in `Effort Row Real Size.dc.html`.

### 1.2 Type

| Style | Spec | Used for |
|---|---|---|
| Screen title | 30px / 800 / −0.6px | Legs A, Stats, Profile… |
| Sheet title | 21px / 800 / −0.3px | Finish workout, New phase |
| Card title | 17px / 700 | Expanded exercise name |
| List title | 16px / 700 | Collapsed exercise name |
| Section / button | 15px / 700–800 | Card section heads, buttons |
| Body | 14px / 400 / `--text-dim` | Notes, descriptions |
| Meta | 13px / 400 / `--text-faint` | Card meta line, hints |
| Label | 12px / 600 / `--text-faint` | Field labels — **sentence case, never all-caps** |
| Data hero | mono 24px / 700 | Entry weight/reps values |
| Data row | mono 16px / 600 | Saved set rows, last session |
| Data stat | mono 22px / 700 | Stat cards |
| Chip | 11px / 700 (mono for machine codes) | All chips |

Font stacks: UI `-apple-system, 'SF Pro Text', system-ui, sans-serif` · data `ui-monospace, 'SF Mono', Menlo, monospace`. All-caps removed app-wide; only gym80 machine codes stay uppercase (codes, not labels).

### 1.3 Spacing, radii, elevation

- Base 4px. Screen gutter **16**, card padding **16**, card gap **10**, control gap **8**, label→control **6**.
- Radii: chip **6**, control/button **10–13**, control cluster/inset **14**, button-lg **15**, card **20**, sheet top **28**, pills **999**.
- Elevation on Chalk = background step (`--card-sunken` → `--card` → `--card-raised`) **plus one soft shadow reserved for the open card**: `0 10px 28px rgba(29,28,25,0.07)`. No other shadows. (Slate: background steps only, no shadows.)
- Touch: minimum 44×44. Steppers 50×56, effort buttons 56 tall (62 variant approved if requested), list rows ≥44.

### 1.4 Motion

- Press: `scale(.96–.98)`, 120 ms. No hover states anywhere (PWA, touch-only).
- Saved-set pop: `scale(.94)→1` + fade, 300 ms ease, plus toast pill (slide-up + fade, 250 ms, auto-dismiss 1.9 s) and `navigator.vibrate(10)`.
- Card auto-collapse after final set: 750 ms delay, then expand next untouched exercise.
- Chevrons/collapsibles: 200 ms. Nothing exceeds 300 ms.

---

## 2. Component anatomy & states

### 2.1 Exercise card
- **Untouched (collapsed):** `--card` bg, hairline border, 34px index badge (`--ink` 5% bg, `--text-dim`), name 16/700, machine-code chip, meta line `0/4 sets · 4 × 6–10 · rest 90 s` in `--text-faint`, chevron-down.
- **Next:** untouched + `Next` chip (accent tint `.10`). Exactly one card carries it: the first incomplete exercise.
- **Expanded:** bg `--card-raised` (white), border `rgba(accent,.40)`, the one soft shadow — the only lifted card on screen. **Header is `position:sticky; top:0`** with opaque bg (fixes the scroll-break bug); contains badge (accent tint), name, code, sets-logged line, ghost `Swap` button, chevron-up. Body: coaching note → last-session inset (label 12, mono detail + 4 effort dots, accent suggestion line with ⓘ) → warm-up check rows → saved set rows → entry block.
- **Completed (collapsed):** bg `--card-sunken`, badge ✓ accent tint, title `--text-done`, meta `4 sets done · top 52.5 kg × 10`. REPLACE lives in the expanded header as `Swap` — collapsed rows stay clean.

### 2.2 Working-set entry
Label row `Set 2 of 3` (14/700) + `rest 90 s after` right-aligned. Weight + reps stepper clusters (inset bg `#F5F3EE` ≈ ink 4%, hairline, radius 14, h 56): − / mono value 24/700 / +. Steppers: short tap ±step (1.25 plate, 2.5 stack), long-press ±5 kg / ±1 rep repeat; tapping the value opens the numeric keypad. Plate loads show `= 105 kg total on the machine` under the cluster; bodyweight hides the weight cluster entirely.

### 2.3 Effort row — **effort = save**
Four 56px buttons (grid, 8px gap): tint fill `.06–.07`, border `.40–.45`, label 15/800 in role color. **Tapping an effort logs the set immediately** — no separate confirm. Pressed state: fill deepens to `.18`, border solid, `scale(.94)`. Feedback: saved row pops in + toast + haptic.

### 2.4 Bars & sheets
- **Session bar:** appears after first logged set, above tab bar. `--bar` bg + top hairline. `9 of 21 sets` + mono elapsed + 4px accent progress track + accent `Finish` pill (h 44, white text).
- **Tab bar:** 5 items, icon 22 + label 10/700; active `--accent`, inactive `--text-faint`. Bottom padding = `env(safe-area-inset-bottom)`.
- **Bottom sheet:** `--card-raised`, radius 28 top, grabber 36×4 (ink 18%), scrim `rgba(29,28,25,0.45)`, `max-height:88%`, bottom padding 34px + safe-area. **One sheet layer max** — a sheet never spawns another.

### 2.5 Other components
Day picker (selected = **ink pill, white text** — accent stays reserved; rest days = blue dot) · date stepper (40px ghost arrows, accent `Today` pill when off-today) · chips (machine mono/neutral, Next/Active accent tint, Cut warning, Custom info, Built-in neutral) · calendar cells (workout = accent tint `.16` + accent text, in-progress = 1.5px accent outline, rest = info tint `.08`, empty = ink 3%) · volume bars (6px track ink 6%, fill+value in success/warning/danger by ≥100/70–99/<70%) · progression rows (28px trend badge ↑→↓ in success/neutral/danger tint, mono delta, expandable history) · collapsible section (16px header row, chevron rotates 180°, 200 ms).

---

## 3. Migration map (current `src/styles.css` → Chalk)

| Current | Action |
|---|---|
| `--bg: #212121` (dark) | → **theme flip**: `#F2F0EA`. Audit every hard-coded dark-bg assumption |
| `--card-bg` | → `--card: #FBFAF7`; add `--card-raised`, `--card-sunken`, `--bar` |
| `--accent: #a3e635` (lime) | → **deleted**. New `--accent: #0E7569` with the narrow role list in §1.1. Strip accent from: day picker, section headings, warm-up cards, working-set borders, calendar chrome |
| `--text-main` / `--text-dim` | → `--text: #1D1C19` / `--text-dim: #6E6A61`; add `--text-faint`, `--text-done` |
| Effort colors (blue/green/yellow/red on dark) | → deepened light-bg set: `#1D6FE8` / `#128A45` / `#B96E00` / `#D9342B` |
| All `text-transform: uppercase` on labels | Delete; sentence case 12/600 `--text-faint` |
| Warm-up gold cards + `WARM-UP DONE` buttons | → 44px check rows inside the expanded card |
| `Pick effort to save` row | Delete — effort tap saves (§2.3) |
| REPLACE on collapsed cards | Move into expanded header as ghost `Swap` |
| Modal positioning | → single bottom-sheet pattern with safe-area padding (§2.4) |
| Font sizes ≤11px on meta | Bump to §1.2 scale (13 meta / 12 labels minimum) |
| `box-shadow` usage | Remove all except the open-card shadow (§1.3) |

**Adaptive dark (phase 2):** wrap the Slate column of §1.1 in `@media (prefers-color-scheme: dark)` overriding the same custom properties. No markup changes. Also set `<meta name="theme-color">` per scheme.

**PWA must-keeps:** `viewport-fit=cover`; pad header with `env(safe-area-inset-top)`, tab bar with `env(safe-area-inset-bottom)`; no `:hover` styles; `display: standalone`; status-bar style `default` (dark text on light); IndexedDB and all feature logic untouched — this is a CSS/markup-layer redesign.

---

## 4. Why (one paragraph)

Commercial gym halls are bright, and a glossy phone running a dark UI is a mirror — so the theme decision is light, argued from physics rather than fitness-app convention. Warm stone instead of clinical white keeps it comfortable for a 70-minute session; petrol does exactly one job (your progress, your next action) and lives in the only hue family the effort data never uses. The most-used interaction (log a set) is one tap — the effort button *is* the save button — rewarded with a pop, a toast, and a haptic tick. Card states read at arm's length by surface depth (sunken / resting / raised-with-shadow), and the sticky expanded-card header makes long cards survive scrolling.
