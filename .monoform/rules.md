# App Artisans — Agent Decision Rules

> Machine-readable. No narrative. Pure conditionals.
> Every rule has a stable ID and a tier (section 0).
> Inject this into agent context when generating App Artisans UI.
> For token values, reference `tokens.json`.

---

## 0. Rule IDs, tiers and outcomes

- Every rule starts with its ID and tier: `[COL-2 must]`. Cite the ID in reviews, commits, PRs and findings
- A sub-bullet without its own tag belongs to the rule above it. A table belongs to the rule above it
- IDs never change. Never renumber or reuse one. A removed rule's ID is retired. A new rule takes the next free number in its prefix. Section numbers may change; IDs do not
- Retired IDs: `NAV-2`, `SEG-9`
- Prefixes: `COL` colour · `TYP` type · `RAD` radius · `SPC` spacing · `LAY` layout · `BTN` button · `SEG` segmented control · `INP` input · `CRD` card · `LST` list item · `BDG` badge · `MOD` modal · `NAV` navigation · `ICN` icons · `A11Y` accessibility · `MOT` motion · `CPY` copy · `NAM` app naming · `AIC` app icons · `ARC` architecture

### Tiers
- `must` → breaking it is a `fail`. Allowed only by an exception recorded for that app and that rule in `docs/overrides.md` (design system repo)
- `should` → the default. Breaking it with a stated reason (in the output, commit or PR) is a `pass`. Breaking it with no reason is a `fail`
- `may` → a permitted choice. Never a `fail`
- A task asks for something that breaks a `must` rule → do not follow it silently. Name the rule ID and ask. If you cannot ask, follow the rule and say what you did not do

### Precedence
When two rules ask for different things, the first line that decides wins:
1. An exception recorded in `docs/overrides.md` for this app beats the rule it names
2. Higher tier wins: `must` over `should` over `may`. A rule that states an exception to another rule (`SEG-6` to `SEG-1`) takes that rule's tier for this comparison
3. Same tier: an `A11Y` rule beats any other rule
4. Same tier: the more specific rule wins. A named exception beats its default (`RAD-6` over `RAD-1`). A component rule (section 6) beats a foundation rule (sections 1–5)
5. Still tied → do not pick. Record a `conflict` finding and ask

### Outcomes
A review gives every rule that applies one outcome: `pass`, `fail`, `inconclusive` or `n/a`. No scores, no totals.
- Evidence the rule needs is missing → `inconclusive`. Say what is missing and how to get it
  - No rendered page or screenshot → focus, tap-target, motion, mobile-first and long-text rules (`A11Y-4`, `A11Y-5`, `MOT-*`, `LAY-1`, `LAY-4`) are `inconclusive` from source alone
  - No app theme → colour role rules (`COL-*`) are `inconclusive`
  - No screenshot → contrast (`COL-4`) is `inconclusive`
  - Consequence of an action unknown (can it be undone, what is lost) → rules that depend on it (`COL-7`) are `inconclusive`
- Never turn missing evidence into a `pass` or a `fail`. Never invent the missing fact: an app's colours, what an action deletes, a screen you were not shown
- Generating UI and a fact is missing → ask. If you cannot ask, take the plainest choice that breaks no `must` rule and list the assumption in the output
- A check tool's result is evidence. `node tools/check scan` passing is a `pass` only for what it reads (`docs/checker.md`)

### Reviews
How to run a review and write its report: `review.md` (`agent/review.md` in the design system, `.monoform/review.md` in an app).

### Findings
Record a finding in `docs/findings.md` (design system repo) when a rule was broken in shipped work, a rule was unclear, two rules conflicted, a rule was missing, Hafiz corrected a design choice, or a check missed something it should catch. Format and kinds are in that file.

---

## 1. Color

- [COL-1 must] MONOFORM has a **colour palette** (`tokens/color.palette.tokens.json`): every colour the apps use, in groups (grey, purple, red, green, amber), named group and hex such as `grey-7A7670`. A theme may use only palette colours, and a new colour is added to the palette first. Each app chooses which palette colours fill its roles, and one colour can fill different roles in different apps. Every app theme fills the same role names: `bg`, `surface`, `border`, `text-primary`, `text-secondary`, `text-disabled`, `accent`, `on-accent`, `warn`, `error`, `overlay`. Resolve `color.{mode}.<role>` from the active app theme (`tokens.json` → `color.themes`)
- [COL-2 must] Never hard-code a hex in a component. Reference the role
- [COL-3 must] `accent`, `warn`, `error` are optional per app. Buttons do not read `accent` (see Button)
- [COL-4 must] Contrast has no tiers and no tool. It is judged by eye as each app is made.
- [COL-5 must] Fill labels: text on `accent`, `warn`, `error` fills uses `on-accent`, always weight 500
- [COL-6 must] `text-disabled` is for disabled controls and labels only. Never put real information in it. There is no "muted", "faint" or "dimmed" text tier
- [COL-7 must] `error` → use ONLY for: destructive actions, validation errors, critical alerts. Do NOT use for warnings, info, empty or loading states
- [COL-8 must] `warn` → cautions. Always add an icon or the word; never colour only
- [COL-9 must] No gradients — none, ever
- [COL-10 must] No shadows — none, ever. No glows, no drop-shadows, no `filter: drop-shadow`
- [COL-11 must] Depth order: color fill first → 1px border second. Floating elements (modals, dropdowns) use surface fill, border and the overlay
- [COL-12 must] No decorative fills or elements — every visual element must serve a function

---

## 2. Typography

- [TYP-1 must] Font: **JetBrains Mono** for all text — one variable file, `fonts/JetBrainsMono-VF.woff2`. No Google Fonts loading, no other fallbacks. Exceptions: large display text → Silkscreen (`TYP-8`); Arabic script → Noto Sans Arabic (ZKR-Countr).
- [TYP-2 must] Weights: **400 / 500 / 700 only.** Never 100, 200, 300, 600, 800. `font-synthesis: style`: weights are never faked; the browser may slant the roman for taglines and quotes because no italic file ships.
  - 400 → body and UI text
  - 500 → app names, labels, nav items
  - 700 → brand name, headings, small labels
- [TYP-3 must] Sizes: **rem only**, from the scale (1rem × 1.2ᵗ, rounded to a whole pixel at 16px; t-shirt names): `s` 0.8125 · `m` 1 · `l` 1.1875 · `2xl` 1.4375 · `4xl` 1.75 · `5xl` 2.0625. No other sizes, no px. `xs`, `xl` and `3xl` are gone. On iOS the same numbers are points. Exceptions: 1px borders, 9999px pills; text fitted to the screen (ZKR-Countr's phrase) takes any size between a set minimum and maximum.
- [TYP-4 must] `s` is for labels/metadata only: weight 700, `text-primary`.
- [TYP-5 must] Line height comes from the size token (rem). No unitless or px overrides.
- [TYP-6 must] Tracking (t-shirt names): `m` = 0 default · `l` = 0.05em uppercase `s` labels only · `s` = -0.01em on `4xl` and up only. Nothing else.
- [TYP-7 must] No italics in UI — italics only in taglines and block quotes
- [TYP-8 must] **Silkscreen** (`--font-display`, `fonts/Silkscreen-Regular.woff2`) is a pixel face for large display text and figures only. Never body text, labels, buttons or inputs, and no Arabic. Lowercase draws as small capitals, and `0` and `O` look the same. Our copy widens the `1` so all digits are one width (`tools/fonts/silkscreen.py`).
  - Size: `display-s` 2 · `display-m` 3 · `display-l` 4 · `display-xl` 5rem, never below 2rem. A fluid size is rounded to the pixel grid: `round(down, <size>, 0.5rem)`
  - Weight 400 only. Tracking `m` (0). Line height from the display token; a fluid size may set its own
  - These sizes and weight replace `TYP-2`, `TYP-3` and `TYP-5` for Silkscreen

---

## 3. Border Radius

- [RAD-1 must] Default: **radius 0** — sharp edges everywhere, no exceptions
- [RAD-2 must] Toggles: radius 0 — square, not pill
- [RAD-3 must] Buttons: shape follows content — rectangle (radius 0) when the button contains text, circle (radius 9999) when it is icon-only. See Button.
- [RAD-4 must] Inputs: radius 0 — always
- [RAD-5 must] Cards, modals, panels: radius 0 — always
- [RAD-6 must] **Radius 9999 is allowed on exactly two things:** badges/tags (pills) and icon-only buttons (circles). Nothing else.

---

## 4. Spacing

- [SPC-1 must] Use tokens only, in **rem** (name = multiple of 0.25rem): `0.5` 0.125 · `1` 0.25 · `2` 0.5 · `3` 0.75 · `4` 1 · `6` 1.5 · `8` 2 · `10` 2.5 · `16` 4. Same scale for padding, margin and gap.
- [SPC-2 must] Control height (buttons, inputs, toggles, nav): `xs` 1.5rem · `s` 2rem · **`m` 2.5rem (default)** · `l` 3rem. Use `min-height`, border-box.
- [SPC-3 must] Tap target: every control has a touch area of at least 2.75rem (44px), whatever its visible height. `xs` (e.g. Reset) keeps its small look but extends the hit area with padding or a pseudo-element.
- [SPC-4 must] px only for: 1px borders, 2px selected border, 4px wordmark border, 9999px pills, pixel-grid icon boxes.
- [SPC-5 must] Viewport: `height: 100vh; height: 100dvh;` for the app shell, `svh` for max-height caps, never `vh` alone on mobile. `dvh` ignores the on-screen keyboard — bottom inputs pin to the visual viewport.
- [SPC-6 should] Default to spacious — go dense only when content demands it
- [SPC-7 should] Prefer whitespace over dividers

---

## 5. Layout

- [LAY-1 must] **Mobile first** — design small screen first, scale up
- [LAY-2 must] One job per screen — if a screen is doing two things, split it
- [LAY-3 must] Keyboard-first — all actions achievable without a mouse
- [LAY-4 must] Text that comes from data wraps or truncates. At its longest realistic value on a 320px screen it never overflows, overlaps or pushes a control out of reach
- [LAY-5 should] Truncated text can be read in full somewhere. Never truncate numbers, amounts or dates

---

## 6. Components

### Which component
Read this before building any control. If no row fits, ask; do not write your own component (`BTN-3`, `SEG-12`, `MOT-8`). This table points to rules and adds none of its own. Cite the rule, not the table.

| Component | Use for | Not for → use instead |
|---|---|---|
| `Button` | An action with a text label: save, create, delete, submit (`BTN-4`). One `primary` per view (`BTN-1`) | Going to another page → a link (`<a>`) (`BTN-9`). Picking one of 2–5 options → `Segmented` (`SEG-1`). An icon with no label → `IconButton`, only for the icon-only list; any other icon needs a label or a caption (`BTN-5`) |
| `IconButton` | An action shown by an icon alone, only for the icons in the icon-only list (`BTN-5`). A toggle is one button that swaps its icon and `aria-label` (`BTN-5`) | Any other icon → `Button` with `icon` and a label, or a caption (`BTN-4`, `BTN-5`). Two buttons for one on/off state → one toggle (`BTN-5`) |
| `Segmented` | Picking exactly one of 2–5 short text options, all visible, applied at once (`SEG-1`, `SEG-3`). None selected is allowed (`SEG-6`) | On/off → a toggle button (`SEG-1`). More than 5 options → a select or list (`SEG-1`). Switching a whole screen or panel → tabs (`SEG-11`). Navigation → links in a `<nav>` (`SEG-1`, `BTN-9`, `NAV-5`) |
| `TerminalStep` | A panel, bar, dialog, toast, row or cell appearing or leaving (`MOT-5`, `MOT-6`, `MOT-9`). Wrap each action inside in `TerminalStepAction` (`MOT-16`). `exit="out"` for permanent or large things, `exit="pop"` for small or transient ones (`MOT-8`, `MOT-9`) | Hover or colour change → no transition (`MOT-11`). Press → built into `Button` (`MOT-18`). Changing size → do not animate it (`MOT-12`). Your own keyframes → never (`MOT-8`) |
| `Icon` | Drawing any icon from the MONOFORM set (`ICN-1`, `ICN-7`) | Logos and brand marks → their own file (`ICN-6`). A missing icon → ask for it to be added to the set (`ICN-2`) |

### Button
A button is **style × size × content**. Pick one of each.

- [BTN-1 must] **Style:** `primary` (solid), `secondary` (1px border), `ghost` (no border). One primary per view max. **Colour is not tied to the app's roles.** Primary fill = `text-primary`, label = `bg`; secondary border = `border`; hover on secondary/ghost swaps to `surface` (a variable); primary has no hover change. An app that wants other colours sets the Button variables (`--mf-button-primary-bg`, `--mf-button-primary-fg`, `--mf-button-fg`, `--mf-button-border-color`, `--mf-button-hover-bg`) and documents the choice in its own notes. It does not override `.mf-button` rules.
- [BTN-2 must] **Size** = control height: `xs` 1.5rem · `s` 2rem · **`m` 2.5rem (default)** · `l` 3rem. Min tap target 2.75rem, always: extend with padding, the caption, or a centred `::after` at `max(100%, 2.75rem)` (needs `position: relative`). Small controls placed side by side may have overlapping hit areas; keep gaps ≥ 0.5rem.
  - Label type: `xs`/`s` → type `s`, weight 700 · `m` → type `m`, weight 500 · `l` → type `l`, weight 500. Never 600.
  - Horizontal padding: `xs` 0.5rem · `s` 0.75rem · `m` 1rem · `l` 1.5rem. Gap between icon and label: `2` (0.5rem).
  - Icon size: 11px at `xs`, 22px at `s`/`m`/`l` (whole multiples of the 11px pixel grid). Decided by Hafiz, 14 Nov 2026: 11px was too small to use at `s`.
  - [BTN-3 must] In code: `Button` and `IconButton` from `@monoform/ui` (`.monoform/ui/`). Do not write your own button.
- [BTN-4 must] **Shape comes from what is inside the button.** Style does not change it.
  | Inside the button | Shape |
  |---|---|
  | Label | Rectangle, radius 0 |
  | Label + icon (label is the main thing) | Rectangle, radius 0 |
  | Icon only | Circle (radius 9999), 1:1 at the control height |
  | Icon + caption (icon is the main thing) | Circle holding **only the icon**; the caption sits outside, below or beside, linked with `<label for>` so it is part of the tap target |
  - If the button box contains text, it is a rectangle. No exceptions.
- [BTN-5 must] **Icon-only is allowed only for these icons.** Universal: close, check, plus, minus, back/forward arrow, delete, copy, maximize/minimize, arrow-down, and enter (submit) **only when it is the submit button attached to an input**. App controls (decision of 13 Nov 2026): `undo`, `edit`, `sound` / `muted` (one sound on/off toggle), `sun` / `moon` (one theme toggle) and `playlist`. Every other icon needs a label or a caption. No captions are needed for the listed ones.
  - **A toggle's icon changes with its state** (`sound` when sound is on and `muted` when off; `moon` and `sun` for the theme) and its `aria-label` changes with it. One button, never two side by side
  - **Every icon-only button keeps its `aria-label` and a hit area of at least 2.75rem**, whatever the listed icon
- [BTN-6 must] **Border** 1px. **Disabled:** opacity 0.4, no pointer cursor. **Focus:** no indicator (`A11Y-4`). No shadow, no gradient.
- [BTN-7 must] Accessibility: native `<button>`; `aria-label` on icon-only; caption linked with `<label for>`; disabled uses the `disabled` attribute.
- [BTN-8 should] Labels: verb-first → `Create Note` not `Note Creation`. Press and enter animation belong to the motion section.
- [BTN-9 should] A button does an action. Going to another page is a link (`<a>`), not a button.

### Segmented control
[SEG-1 must] Pick exactly one of 2–5 options, all visible, effect immediate. Not for on/off (toggle button), not for navigation, not for more than 5 options (use a select or list).

- [SEG-2 must] **Shape:** rectangle, radius 0. One 1px outer border and 1px dividers between segments, all `text-primary`
- [SEG-3 must] **Content:** text labels only. No icon-only segments (an icon-only control is a circle, which cannot sit inside a rectangle group)
- [SEG-4 must] **Size:** same `xs` / `s` / `m` / `l` control heights, label type and weights as Button. Segments are equal width (the widest label sets it); each segment is at least 2.75rem wide and its hit area is at least 2.75rem tall (extend vertically with an invisible area at `xs` / `s`)
- [SEG-5 must] **Selected:** fill `text-primary`, label `bg`. **Unselected:** transparent, label `text-primary`. Same weight in both states so nothing shifts. Works with no accent
- [SEG-6 may] **None selected** is a valid state (presets whose value was typed instead)
- [SEG-7 must] **Disabled:** opacity 0.4, no pointer cursor
- [SEG-8 must] **Focus:** no indicator (`A11Y-4`)
- [SEG-13 must] **Motion:** the highlight steps to the new segment (`MOT-20`), whether it was tapped, chosen with arrow keys or set by code. Built into `Segmented`
- [SEG-10 must] **Build:** native radio inputs sharing one `name`, each inside a `<label>`, in a wrapper with `role="radiogroup"` and an accessible name (a visible label or `aria-label`). One tab stop, arrow keys move and select. Never `aria-pressed` buttons for this
- [SEG-11 must] Switching a whole screen or panel is tabs, not this component
- [SEG-12 must] In code: `Segmented` from `@monoform/ui` (`.monoform/ui/`), controlled (`value`, `onChange`), 2 to 5 options, `aria-label` or `aria-labelledby` required by the types. Do not write your own.

---

### Input
- [INP-1 must] bg: `color.{mode}.surface`
- [INP-2 must] border: `1px solid color.{mode}.border`
- [INP-3 must] focus: no indicator (`A11Y-4`). The border does not change on focus; the caret shows where you type
- [INP-4 must] font: JetBrains Mono, `m` (1rem)
- [INP-5 must] height: control `m`
- [INP-6 must] padding: `0 0.75rem` (3)
- [INP-7 must] Label position: above the input, static — no floating labels
- [INP-8 must] Label linked with `for`/`id`; error text linked with `aria-describedby`

### Card / Panel
- [CRD-1 must] bg: `color.{mode}.surface`
- [CRD-2 must] border: `1px solid color.{mode}.border`
- [CRD-3 must] padding: `4` (1rem) or `6` (1.5rem)
- [CRD-4 must] No shadow

### List Item
- [LST-1 must] padding: `2 4` (0.5rem 1rem)
- [LST-2 must] hover: bg swaps between `bg` and `surface` (a row on `bg` hovers to `surface`; a row on `surface` hovers to `bg`)
- [LST-3 must] selected: left border `2px solid` accent (no accent: `text-primary`) only

### Badge
- [BDG-1 must] radius: 9999 (pill). Not interactive; the only non-button element with radius 9999
- [BDG-2 must] default: bg `color.{mode}.surface`, 1px border, text `color.{mode}.text-secondary`, size `s` (0.8125rem), weight 700
- [BDG-3 must] accent: bg `accent`, text `on-accent`
- [BDG-4 must] padding: `0.5 2` (0.125rem 0.5rem)

### Modal
- [MOD-1 must] bg: `color.{mode}.surface`, border: `1px solid color.{mode}.border`, radius: 0
- [MOD-2 must] max-width: 30rem
- [MOD-3 must] Must be closable with Esc; focus moves into the modal and returns to the opener on close
- [MOD-4 must] Use native `<dialog>`; it needs an accessible name (`aria-labelledby` on its title)

### Navigation / Toolbar
- [NAV-1 must] bg: `color.{mode}.bg` (not surface)
- [NAV-3 must] height: control `m` or `l`
- [NAV-4 must] Max 4 items
- [NAV-5 must] `<nav>` with an accessible name; current item marked `aria-current`
- [NAV-6 must] No line under a top bar: no bottom border, rule or divider. Whitespace separates it from the page (`SPC-7`). Replaces the retired `NAV-2`, which asked for a 1px line. Decided by Hafiz, 24 Dec 2026: no app draws one

### Icons
- [ICN-1 must] Set: `icons/` (31 icons, 11×11 pixel grid). Source of truth is `icons/icons.json`; use `.monoform/icons/sprite.svg` (`<use href="…#mo-icon-<name>">`) or `.monoform/icons/svg/<name>.svg`. Names and functions are in `agent/icons.json`
- [ICN-2 must] Never draw, import or substitute an icon: no Lucide, Heroicons, emoji or text glyphs (↺ ↥ ✕) as icons. Need one that is missing → ask for it to be added to the set
- [ICN-3 must] Grid: 11×11, `fill: currentColor`, `shape-rendering: crispEdges`, no stroke, no `preserveAspectRatio="none"`. Default render is 2px per cell (22px = 1.375rem). Only whole-pixel cells: 1, 2 or 3px per cell (11, 22, 33px). Never fractional scale
- [ICN-4 must] Colour is the text role of the context (`text-primary`, `text-secondary`, `text-disabled`; `on-accent` on accent fills). Icons never take their own colour
- [ICN-5 must] An icon never stands alone: icon-only buttons need `aria-label`; the SVG is `aria-hidden`. Hit area stays 2.75rem regardless of icon size
- [ICN-6 must] Logos and brand marks are not icons: they sit outside the grid and keep their own file
- [ICN-7 must] In code: `Icon` from `@monoform/ui` (`<Icon name="plus" size={22} />`, sizes 11, 22, 33). It draws the path from `.monoform/ui/icons.ts`, so there is no file to serve and nothing to copy
- [ICN-8 must] Meaning is fixed: one function → one icon (`plus` adds, `x` closes, `trash` deletes, `check` confirms). Do not reuse an icon for another function

---

## 6a. Accessibility

[A11Y-1 should] Part of the spec, not an extra. Use the native element first (`<button>`, `<dialog>`, `<label>`, `<input>`), which already carries most roles and keyboard behaviour. ARIA only fills gaps.

- [A11Y-2 must] **Every interactive control has an accessible name.** Icon-only buttons need `aria-label`; icon + caption buttons link the caption with `<label for>`.
- [A11Y-3 must] **Keyboard:** everything reachable and operable by keyboard, in visual order. Esc closes modals and returns focus to the control that opened them.
- [A11Y-4 must] **No focus indicator, in any app.** No ring, border, fill or other change when a control gets focus. `.monoform/theme.css` removes the browser's ring everywhere; do not add one back. A selected state (a chosen row or segment) is not a focus indicator and stays visible. Product decision (Hafiz, 22 Dec 2026), a known departure from WCAG 2.4.7: keyboard users cannot see which control has focus. Do not report it as a finding.
- [A11Y-5 must] **Touch:** minimum hit area 2.75rem, whatever the visible size.
- [A11Y-6 must] **Colour is never the only signal** (selected, error, disabled also change shape, weight, border or text).
- [A11Y-7 must] **Motion:** `prefers-reduced-motion` turns every animation off; the marquee slows to 3× duration instead. Moving content that runs over five seconds can be paused (hover, focus, tap)
- [A11Y-8 must] **Language and direction:** Arabic-script text carries `lang="ar"` and `dir="rtl"`; set on the element, not the page.
- [A11Y-9 must] **Forms:** every input has a visible label above it, linked with `for`/`id`; errors are text, linked with `aria-describedby`.
- [A11Y-10 must] **Components that announce changes** (counters, live results) use `aria-live="polite"`, never `assertive` unless it is an error.

---

## 6b. Motion

[MOT-1 must] Stepped motion: every animation is a sequence of hard jumps, never a curve, except while a finger presses or holds (`MOT-18`, `MOT-19`). For things that appear and leave there is one type, **Terminal Step**, with three configurations: **In** (appear), **Out** (leave: permanent or large things) and **Pop** (leave: small or transient things, called Terminal Pop).

[MOT-2 must] **Terminal Step In** — how things appear. The decorative background layer grows through four stages (width 2 / 28 / 55 / 82 / 100%, height 6 / 25 / 50 / 78 / 100%), each one a hard jump (`steps(1, end)` between keyframes). Text and hit areas stay at their final size. The text appears in one step as the layer finishes (at the duration: 130ms or 220ms), then each action pops in (scale 0.5 → 1, 40ms, `steps(2, end)`, the first starting at the duration, the second 20ms later). A 1px outline at 50% shows while growing.

Terminal Step In and Out take two variables:
- [MOT-3 must] **Direction** — where it grows from: `center`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left` or `bottom-right` (sets `transform-origin` to 50% 50%, 50% 0, 50% 100%, 0 50%, 100% 50%, 0 0, 100% 0, 0 100%, 100% 100%). The command bar is `bottom`. Terminal Step Out shrinks back to the same point
- [MOT-4 must] **Speed** — chosen by the object's size, never by hand: `l` 220ms or `s` 130ms (below)

[MOT-5 must] **Terminal Step Out** — Terminal Step In played backwards over the same duration. Text and actions hide at once, then the layer shrinks and the last frame is hidden (`opacity: 0; visibility: hidden`), so no stub is left on screen. Use it for **permanent or large** things: the command bar, Focus mode, side panels.

[MOT-6 must] **Terminal Pop** — how things are dismissed or deleted. Swell in two steps (40ms), hold one bigger frame (65ms), then gone: 105ms total. Use it for **small and transient** things: modal, note, message bar, toast, cell. The growth is `min(0.18, 0.5rem ÷ longest side)`: a cell swells to 1.18, a 15rem modal grows about 0.5rem in total. Clearing many items cascades them over a random 0–120ms.

- [MOT-7 must] **Speed follows size:** `l` = 220ms for surfaces spanning the full width or height of the screen (command bar, Focus mode, bead ring); `s` = 130ms for everything else (cells, buttons, dialogs, panels, bars, rows)
- [MOT-8 must] **In code:** `TerminalStep` and `TerminalStepAction` from `@monoform/ui` (props: `open`, `speed`, `direction`, `exit` = `out` or `pop`). Use them instead of writing keyframes
- [MOT-16 must] **Wrap each action** inside a `TerminalStep` in `TerminalStepAction` (`order` 1 or 2), so it pops in after the text (`MOT-2`). An action left unwrapped still shows, with the text, but skips the pop
- [MOT-9 must] **Entrances play, exits depend on the thing:** permanent or large → Terminal Step Out, small or transient → Terminal Pop
- [MOT-10 must] **Beads (ZKR-Countr):** 9° per count, stepped over `l` with `steps(3, end)`. No smooth rotation
- [MOT-11 must] **No easing keywords and no curves of your own.** `ease`, `ease-in`, `ease-out`, `ease-in-out` are banned. The one curve is `var(--motion-curve)`, only for press and drag (`MOT-18`, `MOT-19`). Hover, colour and value changes have no transition
- [MOT-12 must] **Animate only** `transform`, `clip-path`, `opacity`, `visibility`. Never width, height, margin, padding or position. Layout and hit targets are always at final size
- [MOT-13 must] **A press or keystroke finishes an entrance at once**
- [MOT-17 must] **Which motion.** What happens decides it, never what caused it: a finger, a pointer, a key or code all move the same way. Ask in this order; the first yes wins:
  1. Is it only a new value in text or a number? → no motion, it changes at once
  2. Is it a button being pressed, or an item held by a finger or pointer (and the items making room for it)? → smooth (`MOT-18`, `MOT-19`)
  3. Anything else that moves → stepped, including a choice between options
- [MOT-18 must] **Press:** a button reacts when the finger lands (finger, pointer, Space or Enter): it shrinks to `scale 0.97` over `--motion-press` (160ms) with `--motion-curve`, and secondary and ghost buttons also fill. It acts on lift (`click`), never on `pointerdown` or `touchstart`, and sliding away before lifting cancels. This holds for every button, counters included: an unintended action is worse than a late one. Built into `Button`; a disabled button does nothing
- [MOT-19 must] **Drag and drop:** smooth while held, stepped once let go. The item stays under the exact point it was grabbed, with no jump to its centre, and follows with no animation; items making room move by `transform` over `--motion-drag` (200ms) with `--motion-curve`. On release it clicks into its place by `transform` in `steps(2, end)` over `s`, with no momentum or throw, and it can be caught again while it settles. Past either end of a list it follows with growing resistance, never more than 1.75rem, then clicks back. A move by key has no hold, so it is stepped (`MOT-20`)
- [MOT-20 must] **Stepped travel:** something that stays on screen and moves but is not held (a selection highlight, rows closing a gap) moves by `transform` in `steps(3, end)` over `l`
- [MOT-14 must] **Marquee:** the one continuous animation and the only place `linear` is allowed: `linear infinite alternate`, duration `max(6s, distance ÷ 25 + 4s)`. It pauses on hover, keyboard focus and tap (tap toggles)
- [MOT-15 must] **Reduced motion:** everything off, straight to the resting state. The marquee slows to 3× its duration and is never turned off

---

## 7. Copy

- [CPY-1 should] Direct — no preamble, say what it does
- [CPY-2 should] Plain — no jargon, simple but not simplistic
- [CPY-3 should] Every word must earn its place
- [CPY-4 should] Placeholders: action-oriented → `Type and press Enter` not `What's on your mind?`
- [CPY-5 should] Error messages: calm, not cold → `Invalid input. Use numbers only.` not `Error: Invalid input.`
- [CPY-6 should] Empty states: explain the action, trigger next step → `Press N to create your first note.`
- [CPY-7 should] Tone modes:
  - Neutral → CMD-Note, DTS-Calc, core system UI
  - Warm → empty states, onboarding, ZKR-Countr
  - Expressive → delight moments only, non-critical surfaces — still sharp, no emoji fluff
- [CPY-8 should] A count agrees with its noun at 0, 1 and many → `1 note`, `2 notes`, never `1 notes`

---

## 8. App Naming

- [NAM-1 must] Format: `/ALLCAPS-TitleCase` — e.g. `/CMD-Note`, `/DTS-Calc`, `/ZKR-Countr`
- [NAM-2 must] Always include leading `/` in prose and UI
- [NAM-3 must] Never: `cmd-note`, `CMDNote`, `CMD note`
- [NAM-4 should] Descriptions: one clause, no period

---

## 8a. App icons

The home-screen, PWA, favicon and store icon of an app. Not the UI icon set (section 6, Icons). Full spec: `docs/app-icons.md`. Decision of 14 Dec 2026.

- [AIC-1 must] **Ground:** a full-bleed square in the app's `bg` colour (DTS-Calc: its red ground). No radius (the OS rounds the corners), no shadow, no gradient, no border
- [AIC-2 must] **Glyph:** one pixel glyph in the app's `text` colour or its signature colour, on a **12×12 grid**. It sits inside cells 2–9 (the 8×8 glyph box), is at least 6 cells on its long side, and stays inside the maskable safe circle (radius 4.8 cells from the centre)
- [AIC-3 must] **What the glyph shows:** the app's one job (`>_` for commands, a counter ring for counting). Never the app name or letters in type: JetBrains Mono does not survive 16px
- [AIC-4 must] **Favicon:** the same glyph **redrawn** on a 10×10 grid for 16 and 32px. Never a scaled-down 12×12
- [AIC-5 must] **Manifest:** `background_color` equals the icon ground, so the launch splash matches the icon. `theme_color` follows the app's UI, not the icon
- [AIC-6 must] **PNGs are generated** from `icon.svg` with `node <design-system>/tools/icons/app-icons.mjs <app-dir>`, never drawn by hand
- [AIC-7 must] **Store apps** also ship `icons/app-store-1024.png` (opaque, generated). No dark, tinted or layered variants
- [AIC-8 must] Check with `node <design-system>/tools/check icons <app-dir>` (add `--store` for an App Store app)

---

## 9. Architecture (code output)

- [ARC-1 must] Dependency direction: `UI → application → infrastructure`; domain imports nothing
- [ARC-2 should] One hook = one concern — no God hooks
- [ARC-3 must] Domain logic is pure — no I/O, no framework imports
- [ARC-4 must] UI imports hooks only, never infrastructure directly
- [ARC-5 should] Use named constants — no magic numbers in code
- [ARC-6 should] `lib/services` is the composition root

---

## 10. Validation Checklist

Before outputting any UI, verify:
- [ ] JetBrains Mono throughout; Silkscreen only for large display (`TYP-1`, `TYP-8`)
- [ ] Correct bg/surface tokens for the mode (`COL-1`)
- [ ] accent used sparingly; every colour is a role, never a hex (`COL-2`)
- [ ] error token used only for destructive / validation / critical (`COL-7`)
- [ ] radius 0 everywhere; 9999 only for badges and icon-only buttons (`RAD-*`)
- [ ] no gradients, no shadows or glows, no decorative elements (`COL-9`, `COL-10`, `COL-12`)
- [ ] mobile-first layout (`LAY-1`)
- [ ] accessible names, keyboard focus order, no focus indicator, 2.75rem tap targets (`A11Y-*`)
- [ ] motion: chosen by `MOT-17`, no easing keywords, Terminal Step In/Out or Terminal Pop, reduced motion handled (`MOT-*`)
- [ ] icons come from the MONOFORM set at whole-pixel scale; no outside icons or text glyphs (`ICN-*`)
- [ ] app icon: own ground, 12×12 pixel glyph, 10×10 favicon, manifest `background_color` matches; `node tools/check icons <app>` passes (`AIC-*`)
- [ ] one job per screen (`LAY-2`)
- [ ] `node tools/check scan <app>` reports nothing over baseline (docs/checker.md)
- [ ] copy is direct, plain, verb-first (`CPY-*`, `BTN-8`)
- [ ] app name uses `/CMD-Style` format if referenced (`NAM-*`)
- [ ] every rule that applies has an outcome; missing evidence is `inconclusive`, not a guess (section 0)
