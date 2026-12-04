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
| `ui/preview-pack.ts` | `previewPack` (made with `definePack`): four Halloween decorations (bat, jack-o'-lantern, ghost, witch hat) with shape priors, options, seeded demo prices (`PREVIEW_PRICES`), an `instruct` hook, a verdict and samples. Demo data only. |
| `ui/fixtures.ts` | Runs the real engine on each preview sample at module load: `batManual`, `batManualNoModel`, `pumpkinManual`, `ghostManual`, `witchHatManual`, `PREVIEW_MANUALS` (for the switcher) and `previewPlan(id)`. |
| `ui/preview/` | The preview page (`npm run ui:preview`, `npm run ui:build`). |
| `ui/scripts/screens.mjs` | Playwright screenshots and browser checks, run through `npx -p playwright@1.57.0` (not a repo dependency). |
| `ui/tsconfig.json` | Type-checks `ui/` plus `core/types.ts` and, through the fixtures' imports, `core/engine.ts` and `core/pack.ts`: `npx tsc --noEmit -p ui/tsconfig.json`. |

## Tokens
- Base: `--sk-bg #0e0c0a` (warm near-black stone), surfaces `#1b1814` / `#23201b`, thin borders `--sk-line #3a332b`, text `--sk-bone #ede5d3`, muted `--sk-dust #a99f8d`.
- Paper (the manual): `--sk-paper #fdfcf8`, `--sk-ink #141210`, earlier-part line art `--sk-art-old #b8b4ad`, side shading `--sk-art-shade-1/2`.
- Accents, set by `[data-accent]`: each defines `--sk-accent`, `--sk-accent-strong`, `--sk-accent-ink` (text on the accent), `--sk-accent-soft` (tint) and `--sk-accent-on-paper` (a darker shade readable on white).
  - `bone` `#e9dfc8`, `candle` `#e9b34a`, `pumpkin` `#f27a2c`.
- Fonts: Fraunces (display), Instrument Sans (body), JetBrains Mono (code only, never prices or labels), with system fallbacks.
- Muted text: `--sk-faint #928879` (5.1:1 on surface) and `--sk-ink-3 #6f6a64` (5.2:1 on paper), so no body text is below 4.5:1.
- Shape and depth by job: plain cards have no border or shadow (radius md), raised cards get the shadow, accent cards an accent border; buttons are pills with no glow; part tiles are a light drawing panel with no frame, and only a missing part gets a dashed red frame.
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
- Primitives. Each solid becomes a closed low-poly mesh in its bounding box (`center ± size/2`); `kind` absent means box. Local frames per `axis` (default y): cylinder (12 segments, phase 15° so a vertex sits where the iso silhouette touches), cone (12-segment base at the axis min, apex at the axis max), pyramid (rectangular base at the axis min, apex at the max), sphere (8 longitudes × 6 bands, ignores `axis`), wedge (right triangular prism with its right-angle edge on the box's min corner and the slope facing the viewer: axis y, a ramp rising to the back, profile z–y along x; axis x, a ramp falling to +x, profile x–y along z; axis z, an upright corner block, profile z–x along y), cutout (`outline` in 0..1 of w × h with the origin at the top-left and v growing downwards, as in a picture, extruded along z by d). A cutout outline is clamped to 0..1, repeated points are dropped, and fewer than 3 points, a non-finite point or a zero area gives a box.
- Faces: back-face culled against the view (1, 1, 1). Each visible face keeps `kind` (top / right / left, by its largest normal component) and a `tone` 0–4 from a fixed light (0.5, 1, −0.1), so a box keeps white top, mid right and darker left, and curved meshes shade in bands. Within a solid, faces are sorted by centroid depth; a cutout's front face is drawn last because nothing in the solid can hide it.
- Lines: an edge between two visible faces whose normals differ by more than about 50° is a light crease, drawn right after the later of its two faces. Smaller angles are smooth seams and get no line, so a cylinder side, cone or sphere shows only its outline and shading. Convex primitives get a bold outline (the convex hull of all projected vertices) drawn after their faces; a cutout, which can be concave, gets bold silhouette edges (between a visible and a hidden face) on its faces instead.
- Minimum drawn size: `MIN_SIZE` = 0.05. Let L be the longer side of the screen bounds of all solids at true size (after explode). A solid whose projected longer side s is below 0.05 · L is scaled about its own drawn centre by 0.05 · L / s; nothing is shrunk. `IsoBox.scale` reports the factor. The painter's order still judges "farther" on the true bounding boxes, while screen overlap uses the drawn ones.
- Explode: highlighted solids move by `scene.explode`, except mirrored copies: `explodeOffsets` finds, for each highlighted solid, the one face where its bounding box rests flush on an earlier solid's; if every highlighted solid has one and two of them face opposite ways on the same axis (two wings), each moves out of its own face by the length of `scene.explode`. Otherwise the step's offset is used unchanged. For each one, an arrow runs from where the line from its moved centre leaves its outline (Cyrus–Beck clip against the hull of its drawn points) to the centre of the face where the part attaches (the final box's face opposite the explode direction, for example the body's top for a head lifted up). The arrowhead is a triangle sized in drawing units.
- Fit: the viewBox is the bounds of all face and arrow points, padded by 8 % of the longer side. `unit` = 1 % of the longer side, used for arrow width, dashes and the "×N" callout size; face strokes use `vector-effect: non-scaling-stroke` so line weight stays constant in thumbnails and big panels.
- Line art (`components.css`): faces are fills only, with a 0.6 px stroke in their own colour to hide hairline gaps between facets. Earlier parts are white with a 1.1 px grey outline and 0.75 px faint grey creases; new parts have a 2.25 px ink outline, 1 px half-opacity ink creases and tones `--_t0`…`--_t4` (white to `--sk-art-shade-2`). Hero and thumbnail drawings draw every part bold with a 1.6 px outline. `IsoDiagram` renders per solid: each face polygon, then its crease and edge paths, then the outline polygon.

## Print approach
- `@media print` in `components.css`: white `html, body`; `.sk-no-print`, the toolbar and every ⓘ hidden; `.sk-print-only` shown; accent and ink forced to black; sheets lose padding, frame and shadow; each sheet after the first starts a page (`break-before: page`).
- Steps: two columns, each panel a fixed 122 mm tall with `break-inside: avoid`, so two rows (four steps) fit on A4 (297 mm − 24 mm margins) and on Letter (279 mm − 24 mm).
- `@page { margin: 12mm }` with no fixed size, so the user's A4 or Letter choice works.
- An app should mark its own dark chrome with `.sk-no-print` so only the manual prints.

## Fixtures from the engine
- The fixtures call `createSession` from `core/engine.ts` and `definePack` from `core/pack.ts` directly (not `core/index.ts`), so the preview bundle does not pull in the AI reader.
- Per-part `shape` overrides in the sample readings place left/right ears and eyes with `at`, because copies of one part on a top face line up front to back and copies on a front face touch (see the core notes in the workstream report).
- The engine titles a manual with its root part's label ("Body"); the fixtures replace `title` with the sample's name. Nothing else is changed after the engine runs.
- The witch hat stacks brim → band → crown: a cylinder band cannot wrap a cone in a box-based model without the painter's order drawing the cone over it.
- The jack-o'-lantern's face pieces stay near the middle of the front: the engine seats side children on the bounding box's flat face, so pieces far from the centre of a sphere stand off its surface.

## Decisions
- The callout and arrows are drawn in SVG user units, not as HTML overlays, so they scale with the drawing and print in place.
- Popover is a plain toggled element rather than the HTML `popover` attribute, so it renders in `react-dom/server` tests and closes on Escape without browser-specific behaviour.
- No DOM test environment is installed, so DOM behaviour (Escape, focus, print media, 390 px overflow) is checked in a real browser by `ui/scripts/screens.mjs`.
