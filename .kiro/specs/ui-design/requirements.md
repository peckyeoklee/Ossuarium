# Requirements: ui-design (Riso "assembly manual" look)

## Introduction
Every screen of every surface built on Skeleton Key looks like a page from a flat-pack assembly manual: one paper-sculpt model in the centre, numbered leader lines from each part to a callout box, ink lines on cream paper, one accent colour. This spec **replaces** the dark crypt palette and the one-accent-per-surface rule in `north-star.md` (decided 4 Dec 2026, see `design.md` "Decisions").

Scope is **presentation only**. No change to `core/`, the decision rule, pack data, prices, routing, reducers, app state or any behaviour. Every button that exists today still exists, with the same accessible name and the same action. Data a screen needs that does not exist yet (where a part sits on the model) is computed from what the engine already returns (the model's solids), or is added as optional presentation data in a pack's `theme` slot, never in `core/`.

Surfaces: Closet Necromancer (`apps/closet-necromancer`), Paper Haunt (`apps/papercraft`), the Skeleton Key library page (`apps/site`), all through the shared layer `ui/`. The brand is **Skeleton Key**. The words "Ossuarium" and "IKEA" never appear.

## Glossary
- **Stage**: the fixed 1000 × 640 area in the middle of a screen holding the model and its callouts.
- **Anchor**: the point on the model (stage coordinates) a part's leader line starts from.
- **Callout**: the box that names one part, joined to its anchor by a leader line.
- **Selected control**: a control in its chosen or pressed state (Own/Buy/Make, a skill level, an app tab, the primary button).

## D1 Tokens
1. The Riso tokens SHALL live in one file, `ui/tokens.css`, as custom properties on `:root`: `--bg #F4F1EA`, `--card #FFFDF8`, `--ink #1E2A78`, `--muted #4A5390`, `--face #FFFDF8`, `--shade #D9DDF2`, `--accent #FF5A5F`, `--sel #FF5A5F`, `--sel-fg #111111`, `--num #1E2A78`, `--num-fg #FFFDF8`, `--line 2px`. _Verified by: `riso-tokens-exact` in ui/tokens.test.ts_
2. The existing `--sk-*` names SHALL stay as aliases of the Riso tokens, so components keep working; `data-accent` SHALL no longer change any colour. _Verified by: `legacy-aliases-point-at-riso` in ui/tokens.test.ts_
3. No component or app stylesheet SHALL contain a raw `#` hex colour; only `ui/tokens.css` does. _Verified by: `no-hex-outside-tokens` in ui/tokens.test.ts_
4. `--ink` on `--bg` and on `--card`, `--muted` on `--bg` and on `--card`, `--sel-fg` on `--sel`, and `--num-fg` on `--num` SHALL each have a contrast ratio of at least 4.5:1, computed from the token file. _Verified by: `contrast-at-least-4.5` in ui/tokens.test.ts_

## D2 The accent rule and forbidden styling
1. `--sel` and `--accent` SHALL appear only on (a) the selected state of a control and the primary button, and (b) accent faces inside the model. Never on headings, borders, panel backgrounds or links. _Verified by: `accent-only-on-selected-and-model` in ui/tokens.test.ts (stylesheet scan) and the screenshot review in tasks.md_
2. There SHALL be no gradients, glows, blur, drop shadows (one exception: the upload card's hard `6px 6px 0 var(--ink)`), emoji, or rounded corners (radius 0 everywhere except circles). _Verified by: `no-forbidden-styling` in ui/tokens.test.ts_
3. A selected control SHALL also be `font-weight: 800`, so selection is never shown by colour alone. _Verified by: `selected-is-bold` in ui/tokens.test.ts_
4. Every focusable element SHALL show `outline: 3px solid var(--sel); outline-offset: 2px` on focus. _Verified by: `focus-ring-rule` in ui/tokens.test.ts_

## D3 Typography
1. One family, Inter Tight (400, 500, 600, 700, 800), fallback `sans-serif`; monospace only for code and commands people copy. _Verified by: `one-type-family` in ui/tokens.test.ts_
2. Sizes: wordmark 22/800/-0.02em; h1 34/800/1.1/-0.02em; sub-line 15/400 `--muted` max 420px; callout name 15/700/1.2; callout sub-line 12/400 `--muted`; callout price 16/800; number in circle 15/800; footer total 36/800/-0.02em; footer status 16/700; footer counts 14 `--muted`; buttons 15/700 (primary, back), 13/600 (Own/Buy/Make), 14/600 (app tabs); fine print 12 `--muted`. _Verified by: screenshot review in tasks.md_

## D4 Page skeleton (every app screen)
1. Container `max-width: 1100px; margin: 0 auto; padding: 20px 24px 40px`. _Verified by: `AppShell renders container` in ui/shell.test.tsx_
2. Header with a 2px ink bottom border: the cube logo (34px, outline only) and the wordmark "Skeleton Key" linking to the library, the current app name (14/500 `--muted`), and on the right an app switcher with tabs "Costume" and "Papercraft" (links to the two apps; the current one is selected, `aria-current="page"`). The header wraps on small screens. _Verified by: `AppHeader names app and marks current tab` in ui/shell.test.tsx_
3. Step row: an ordered list of the app's **own** steps (Closet Necromancer: Picture, Check the parts, Skill and budget, Manual; Paper Haunt: Choose, Check the parts, Print and build). 32px circles; current and done steps filled `--num` with `--num-fg`; current label 800, done 500, future steps empty circles at opacity 0.6. Every step that the app lets you go back to is a real button. _Verified by: `StepRow states` in ui/shell.test.tsx_
4. Title row: h1 left, sub-line right, wrapping and aligned to the bottom. _Verified by: `TitleRow` in ui/shell.test.tsx_
5. Footer with a 2px ink top border: left, the total, status and counts when the app has them, else a one-line hint; right, "Back" (outlined) and the primary button (`--sel`). Both at least 48px tall, square. The footer shows no time and no minutes. _Verified by: `PlanFooter` in ui/shell.test.tsx_
6. Fine print about sample data SHALL say what is true: "Sample photos and prices. Each price shows its source and date." Never "placeholder". _Verified by: `no-placeholder-copy` in ui/tokens.test.ts (source scan)_

## D5 Stage, model and callouts
1. The stage SHALL be a 1000 × 640 box with the model drawn behind the callouts. The default model is the engine's (`IsoDiagram` of the plan's solids, black line art turned to `--ink` strokes, `--face` lit faces, `--shade` shaded faces). A pack MAY supply a hand-drawn SVG and anchors in its `theme` slot instead. _Verified by: `Stage draws model and one callout per part` in ui/stage.test.tsx_
2. Each part SHALL have exactly one anchor dot (10px ink circle), one straight 2px ink leader line with no arrowhead from the anchor to the box (attach point `(290, y+24)` on the left, `(710, y+24)` on the right), and one callout box (270px wide, left boxes at x 20, right boxes at x 710). Dots and lines are `aria-hidden`. _Verified by: `one dot, one line, one box per part` in ui/stage.test.tsx_
3. Anchors from the engine model SHALL be the centre of the part's drawn faces, mapped into stage coordinates. The layout SHALL put a part on the side of the model its anchor is on, at most 4 boxes per side, boxes at least 150px apart vertically and inside y 20–580, and never overlapping. When a part list does not fit (more than 8 parts) the stage SHALL show the stacked list of D7 at every width. _Verified by: `layout never overlaps`, `layout keeps sides and spacing` (fast-check) in ui/stage.test.ts_
4. A callout box: `--card`, 2px ink border, square, padding 10px 12px; row 1 a 30px number circle, the name and sub-line, then the step's right-hand element (price, or the Remove/Keep control the app already has); row 2 the Own/Buy/Make control where the app already offers that choice. _Verified by: `Callout rows` in ui/stage.test.tsx_
5. The Own/Buy/Make control SHALL be one row of three equal buttons inside a 2px ink border, each at least 44px tall, labelled with the app's existing words; selected `--sel`; an option the app does not offer for that part is disabled at opacity 0.35. It is a `role="group"` with `aria-label="How to get <part>"` and `aria-pressed` on each button. Choosing calls the app's existing handler, nothing else. _Verified by: `ChoiceToggle aria and disabled` in ui/stage.test.tsx_
6. A part the user has removed or left out SHALL fade on the model to opacity 0.2 and its callout and leader to 0.45, where the app already tracks removed or left-out parts. _Verified by: `removed parts fade` in ui/stage.test.tsx_
7. For a picture with no model yet (the Check step of Closet Necromancer), the stage SHALL show the photo in a 2px ink frame in the central area (x 350–650) and anchor each callout at the centre of the part's region where the reading gives one. _Verified by: screenshot review in tasks.md_

## D6 Screen states
1. Picture: the upload card is the only element with a shadow (`6px 6px 0 var(--ink)`), and samples stay one click away. _Verified by: screenshot review in tasks.md_
2. Check the parts, Skill and budget, and the final step SHALL keep the stage and change only the overlay, using each app's existing controls and copy. _Verified by: `scripts/deploy-check.mjs` passes unchanged (same accessible names and flows) and screenshot review in tasks.md_
3. The flat-pack manual sheet (`ui/ManualView`) SHALL be restyled to ink on cream with the same content, order and print behaviour. _Verified by: `ui/ManualView.test.tsx` passes unchanged_

## D7 Small screens (below 1040px)
1. The model SHALL scale to the container width, keeping its aspect ratio, with each anchor marked by a 24px number circle; leader lines are hidden; the callouts become one full-width numbered list underneath in the same order and style. Text never shrinks. _Verified by: `deploy-check` "no sideways scroll" at 390px and screenshot review in tasks.md_
2. Header and step row wrap; footer buttons go full width, primary first. _Verified by: screenshot review in tasks.md_

## D8 Accessibility
1. Real `<button>`, `<a>`, `<label>` and `<input>` only; every target at least 44 × 44px. _Verified by: `targets-at-least-44` in ui/tokens.test.ts (stylesheet rule) and screenshot review_
2. The model SVG has `role="img"` and an `aria-label` naming the object. _Verified by: `Stage draws model and one callout per part` in ui/stage.test.tsx_

## D9 No change in behaviour
1. `npm run typecheck`, `npm run lint`, `npm test` and `npm run conformance` pass, and `git diff --stat core/ packs/` is empty for this work. _Verified by: the four commands and the diff, recorded in tasks.md_
2. `scripts/deploy-check.mjs` passes every check at 1440 and 390px with its selectors and accessible names unchanged. _Verified by: the script's output, recorded in tasks.md_

## Not in scope
- A Witch's Kitchen app or pack: the kitchen drawing in the source prompt is kept in `design.md` as a reference for a future pack only.
- Time on the plan ("N min of making"): the engine has no time dimension (product non-goal).
- Exact hand-placed coordinates for the shipped apps: their models are engine-drawn, so anchors are computed. The coordinate tables stay in `design.md` as the reference layout.
