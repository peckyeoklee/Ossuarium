# Design: ui

## Files
| File | Role |
|---|---|
| `ui/tokens.css` | CSS custom properties (`--sk-*`), the three accents, base `body` styles, focus ring, reduced motion. Starts with the Google Fonts `@import`. |
| `ui/components.css` | Component styles (`.sk-*` classes) and the print rules. |
| `ui/theme.ts` | `ACCENTS`, `Accent`, `setAccent(el, accent)`, `isAccent`, typed `var(--sk-…)` names (`color`, `font`, `text()`, `space()`, `radius`), `FONT_URL`. |
| `ui/iso.ts` | Pure isometric projection. No DOM, no React. |
| `ui/price.ts` | `money`, `formatDay`, `formatTime`, `priceWords`, `HOW_LABEL`, `linesFor`. Pure. |
| `ui/Button.tsx`, `Card.tsx`, `Stepper.tsx`, `PhotoPicker.tsx`, `PriceInfo.tsx`, `HowBadge.tsx`, `IsoDiagram.tsx`, `ManualView.tsx` | One component each. |
| `ui/index.ts` | Barrel. Importing it also imports `tokens.css` and `components.css`. |
| `ui/fixtures.ts` | `batManual` and `batManualNoModel`: a hand-written cardboard bat `Manual`, seeded demo prices only. |
| `ui/preview/` | The preview page (`npm run ui:preview`, `npm run ui:build`). |
| `ui/scripts/screens.mjs` | Playwright screenshots and browser checks, run through `npx -p playwright@1.57.0` (not a repo dependency). |
| `ui/tsconfig.json` | Type-checks `ui/` plus `core/types.ts` only: `npx tsc --noEmit -p ui/tsconfig.json`. |

## Tokens
- Base: `--sk-bg #0e0c0a` (warm near-black stone), surfaces `#1b1814` / `#23201b`, thin borders `--sk-line #3a332b`, text `--sk-bone #ede5d3`, muted `--sk-dust #a99f8d`.
- Paper (the manual): `--sk-paper #fdfcf8`, `--sk-ink #141210`, earlier-part line art `--sk-art-old #b8b4ad`, side shading `--sk-art-shade-1/2`.
- Accents, set by `[data-accent]`: each defines `--sk-accent`, `--sk-accent-strong`, `--sk-accent-ink` (text on the accent), `--sk-accent-soft` (tint) and `--sk-accent-on-paper` (a darker shade readable on white).
  - `bone` `#e9dfc8`, `candle` `#e9b34a`, `pumpkin` `#f27a2c`.
- Fonts: Fraunces (display), Instrument Sans (body), JetBrains Mono (code), with system fallbacks.
- Type scale `--sk-text-xs … 4xl` (3xl and 4xl are fluid with `clamp`), spacing `--sk-space-1 … 8` (0.25 rem to 4.5 rem), radius `sm 6px / md 10px / lg 16px / pill`.
- Focus: `:focus-visible` gets `--sk-focus-ring` (2 px gap, 2 px accent). On paper the ring is ink.
- Reduced motion: durations become 0 and animations are cut to one 0.01 ms frame.

Privacy note: `tokens.css` asks Google Fonts for the three fonts. An app that must make no third-party request (Paper Haunt's child-privacy rule) can import components from their own files and a copy of the tokens without the `@import`; the fallbacks keep the layout.

## Component APIs
- `Button({ variant?: "primary" | "ghost" | "quiet", size?: "sm" | "md" | "lg", icon?, href?, disabled?, ...button or anchor attributes })`. With `href` it renders `<a>`; a disabled link drops `href` and sets `aria-disabled`.
- `Card({ as?: "div" | "section" | "article", eyebrow?, title?, actions?, tone?: "plain" | "raised" | "accent", children })`.
- `Stepper({ steps: string[], current: number, onSelect?(i), label? })`. A `<nav><ol>`; `aria-current="step"` on the current item; done steps become buttons when `onSelect` is given; at 560 px or narrower only "Step n of m: name" shows.
- `PhotoPicker({ samples: { id, label, src, alt? }[], selected?: string | null, onSample(id), onFile?(file), accept?, maxBytes?, label? })`. Samples are `aria-pressed` buttons. Upload is a visually hidden `<input type="file">` behind a drop zone label; drag and drop takes the first file. It checks `image/*` and size, previews with an object URL (revoked on change) and sends nothing. Omit `onFile` to hide upload.
- `PriceInfo({ price?: Price, sources?: { label?, price }[], label?, align?: "start" | "end" })`. Renders nothing without a price. The ⓘ button has `aria-expanded`, `aria-controls` and an accessible name; the popover is a `role="dialog"` span with `hidden` when closed. Escape closes it and returns focus; a pointer-down outside closes it.
- `HowBadge({ how: GetHow })`: "You own it", "Buy", "Make", "Missing", each with a glyph so they differ in black-and-white print.
- `IsoDiagram({ solids, highlight?, explode?, variant?: "step" | "hero" | "thumb", callout?, title })`. An `<svg role="img">`; empty solids give a "Diagram unavailable" placeholder.
- `ManualView({ manual: Manual, accent?: Accent, partLabel?(id), onPrint?(), hideToolbar? })`.

## ManualView layout
1. Toolbar (screen only, `.sk-no-print`): "Flat-pack manual · N steps" and a Print button (`onPrint` or `window.print()`).
2. Cover sheet: "Flat-pack manual" kicker, title in the display font, hero drawing of the scene with the most solids (the last step's), then "In the box" with parts, pieces (sum of copies) and steps, and a line such as "3 to make · 1 to buy · 1 you own · 1 missing". All counts come from the `Manual`; no totals are invented (the manual has no total; apps show `plan.totalCents` themselves).
3. "In the box" sheet: one tile per `BoxLine` with a thumbnail of copy 0 of that part, "×copies" when more than one, a `HowBadge`, the note, and the price (`money(cents)`, or "no price found"). The ⓘ lists every `ShoppingLine` whose `partIds` include the part. Then "Materials and shopping": one row per `Manual.materials` line with qty, label, the parts it is for, the price and its ⓘ. A print-only footnote lists each price source with how it was captured, the date and the URL, so a paper copy keeps its provenance.
4. Steps sheet: a grid of panels (one column on phones, two from 760 px). Each panel: big step number, title, `HowBadge`, the diagram, text and tips.

The manual is a white sheet (`--sk-paper`) with a thin ruled frame and a deep shadow, sitting on the dark page.

## Isometric projection (`ui/iso.ts`)
- Axes follow `core/model.ts`: x width, y up, z depth, mm. The viewer looks from (+x, +y, +z).
- `project([x, y, z]) = [(x − z)·cos 30°, (x + z)/2 − y]`, rounded to 0.01 and normalised so −0 is 0. Screen y grows down, as in SVG.
- Each box gives three faces: left (+z), right (+x), top (+y), drawn in that order.
- Painter's order: for each pair of boxes whose screen bounds overlap, a box lies wholly on the far side of the other along some axis (its max ≤ the other's min) is drawn first. A topological sort of those edges, ties broken by depth (x + y + z of the centre) then by `partId#copy`, gives the order; a cycle (only possible with intersecting boxes) falls back to depth. The result does not depend on input order.
- Explode: highlighted solids move by `scene.explode`. For each one, an arrow runs from where the line from its moved centre leaves its outline (Cyrus–Beck clip against the hull of its faces) to the centre of the face where the part attaches (the final box's face opposite the explode direction, for example the body's top for a head lifted up). The arrowhead is a triangle sized in drawing units.
- Fit: the viewBox is the bounds of all face and arrow points, padded by 8 % of the longer side. `unit` = 1 % of the longer side, used for arrow width, dashes and the "×N" callout size; face strokes use `vector-effect: non-scaling-stroke` so line weight stays constant in thumbnails and big panels.
- Line art: earlier parts are white with light grey strokes (1 px); new parts are bold ink strokes (2.25 px) with light side shading. Hero and thumbnail drawings draw every part bold.

## Print approach
- `@media print` in `components.css`: white `html, body`; `.sk-no-print`, the toolbar and every ⓘ hidden; `.sk-print-only` shown; accent and ink forced to black; sheets lose padding, frame and shadow; each sheet after the first starts a page (`break-before: page`).
- Steps: two columns, each panel a fixed 122 mm tall with `break-inside: avoid`, so two rows (four steps) fit on A4 (297 mm − 24 mm margins) and on Letter (279 mm − 24 mm).
- `@page { margin: 12mm }` with no fixed size, so the user's A4 or Letter choice works.
- An app should mark its own dark chrome with `.sk-no-print` so only the manual prints.

## Decisions
- The callout and arrows are drawn in SVG user units, not as HTML overlays, so they scale with the drawing and print in place.
- Popover is a plain toggled element rather than the HTML `popover` attribute, so it renders in `react-dom/server` tests and closes on Escape without browser-specific behaviour.
- No DOM test environment is installed, so DOM behaviour (Escape, focus, print media, 390 px overflow) is checked in a real browser by `ui/scripts/screens.mjs`.
