# Requirements: ui (Skeleton Key design system and ManualView)

## Introduction
`ui/` is the one shared design system: tokens plus React components. The library page (`apps/site`), Closet Necromancer and Paper Haunt import it. Its main component, `ManualView`, renders the `Manual` that Instruct produces (`core/types.ts`) as a flat-pack manual: a cover, "In the box", then numbered steps with black line-art isometric diagrams. It prints on white A4 or Letter pages.

Verification sources:
- `ui/iso.test.ts` and `ui/ManualView.test.tsx` (vitest, node, `react-dom/server`): run with `npx vitest run ui`.
- `ui/scripts/screens.mjs` (Playwright through npx against the built preview): prints `PASS`/`FAIL` lines and saves `ui/screenshots/`.
- "screenshot review": a person looked at the named file in `ui/screenshots/`.

## Glossary
- **Accent**: one of `bone` (library), `candle` (Closet Necromancer), `pumpkin` (Paper Haunt), chosen by a `data-accent` attribute.
- **Sheet**: one white paper page of the manual.
- **Scene**: `ManualStep.scene`: solids in mm, the highlighted part ids, and the explode offset.

## U1 Tokens and theme
1. WHEN a surface sets `data-accent="bone" | "candle" | "pumpkin"` on an ancestor THEN the UI SHALL use that accent for primary buttons, focus rings and highlights, over the same dark crypt base. _Verified by: screenshot review of `preview-desktop-pumpkin-top.png`, `manual-cover-candle.png`, `manual-cover-pumpkin.png`_
2. The UI SHALL define colour, type (one display font, one body font, one mono font), spacing, radius, focus ring and motion as CSS custom properties prefixed `--sk-` in `ui/tokens.css`, with typed names in `ui/theme.ts`. _Verified by: `npx tsc --noEmit -p ui/tsconfig.json`; screenshot review of the Tokens section in `preview-desktop.png`_
3. WHEN the user prefers reduced motion THEN the UI SHALL turn off transitions and animations. _Verified by: code review of the `prefers-reduced-motion` block in `ui/tokens.css` (not tested in a browser)_

## U2 Components
1. WHEN `Button` gets `href` THEN the UI SHALL render a link styled as a button, and WHEN that link is `disabled` THEN it SHALL render without `href` and with `aria-disabled`. _Verified by: code review of `ui/Button.tsx`; screenshot review of `preview-desktop.png` (no automated test)_
2. WHEN `Stepper` renders THEN the UI SHALL mark the current step with `aria-current="step"`, number every step, and on screens 560 px or narrower show "Step n of m: name" instead of every name. _Verified by: screenshot review of `preview-desktop.png` and `preview-mobile.png` (no automated test)_
3. WHEN the user picks a sample in `PhotoPicker` THEN the UI SHALL call `onSample(id)`; WHEN the user chooses or drops an image file THEN it SHALL call `onFile(file)` without sending it anywhere; WHEN the file is not an image or is too large THEN it SHALL show a plain error; WHERE `onFile` is omitted THEN it SHALL render no file input. _Verified by: code review of `ui/PhotoPicker.tsx` (no automated test)_
4. WHEN the user activates the ⓘ of `PriceInfo` THEN the UI SHALL open a popover with the source name, the capture date and the kind in plain words (live = "Checked just now", seeded = "Copied by hand on <date>", replayed = "Recorded reading") and a link to the source, and SHALL set `aria-expanded="true"`. _Verified by: `says live, seeded and replayed in plain words`, `PriceInfo renders nothing without a price and links to the source` in ui/ManualView.test.tsx; `ⓘ sets aria-expanded=true when open`, `popover is visible when open` in ui/scripts/screens.mjs_
5. WHEN the popover is open and the user presses Escape or clicks outside THEN the UI SHALL close it, and on Escape SHALL return focus to the ⓘ. The ⓘ SHALL open from the keyboard. _Verified by: `Escape closes the popover`, `Escape returns focus to the ⓘ`, `Enter on the ⓘ opens it from the keyboard`, `a click outside closes it` in ui/scripts/screens.mjs_

## U3 ManualView
1. WHEN `ManualView` gets a `Manual` THEN the UI SHALL render a cover (title, an isometric drawing of the finished thing, an "In the box" count of parts, pieces and steps), an "In the box" sheet with one tile per `BoxLine`, and one panel per `ManualStep`. _Verified by: `renders the cover, In the box and one panel per step` in ui/ManualView.test.tsx_
2. WHEN a `BoxLine` or material has a price THEN the UI SHALL show integer cents as dollars, and WHEN `cents` is null THEN it SHALL show "no price found" and never an estimate. _Verified by: `shows prices from integer cents and 'no price found' for null, never an estimate` in ui/ManualView.test.tsx_
3. WHEN a `ShoppingLine` lists a box line's `partId` in `partIds` THEN the UI SHALL put a `PriceInfo` next to that line's price, listing every matching line. _Verified by: `offers price details through an ⓘ with aria-expanded, closed by default` in ui/ManualView.test.tsx; screenshot review of `manual-in-the-box-popover.png`_
4. WHEN a part has more than one copy, or a step adds more than one solid, THEN the UI SHALL show a "×N" callout. _Verified by: `shows ×N for parts with copies and for steps that add more than one solid` in ui/ManualView.test.tsx_
5. WHEN a step is drawn THEN the UI SHALL draw earlier parts as light grey line art and the highlighted parts as bold black line art moved by `scene.explode`, with a dashed arrow from the moved part to where it attaches. _Verified by: `explode moves only the highlighted solids, by the projected offset`, `ends the arrow on the attach face: a head lifted 70 mm points at the body's top` in ui/iso.test.ts; screenshot review of `manual-steps.png`_
6. WHEN a scene has no solids THEN the UI SHALL show a "Diagram unavailable" placeholder and still show the step's title, text and the prices. _Verified by: `shows 'Diagram unavailable' and keeps text and prices when the model is missing` in ui/ManualView.test.tsx_
7. The UI SHALL show no engine terms ("REPLAYED", "SEEDED", "pack" outside "flat-pack") and no trademarked names in the manual's visible text; price provenance SHALL appear only inside `PriceInfo` (and the print-only sources line). _Verified by: `uses no engine-speak or trademarks in the visible text` in ui/ManualView.test.tsx_
8. WHEN the user clicks "Print manual" THEN the UI SHALL call `onPrint` if given, else `window.print()`. _Verified by: code review of `ui/ManualView.tsx`; `hides the Print toolbar when asked` in ui/ManualView.test.tsx covers only the toolbar's presence_

## U4 Print and screen sizes
1. WHEN the page is printed THEN the UI SHALL print white pages with black line art, hide the dark UI (`.sk-no-print`, toolbar, ⓘ buttons), start each sheet on a new page, keep each step panel on one page and fit four steps per A4 or Letter page. _Verified by: `print hides the dark UI`, `print uses a white page` in ui/scripts/screens.mjs; screenshot review of the four pages of `manual-print.pdf`_
2. WHEN printed THEN the UI SHALL list each price source with its name, how it was captured, the date and the URL in a footnote on the "In the box" page. _Verified by: screenshot review of page 2 of `manual-print.pdf`_
3. WHEN the viewport is 390 px wide THEN the preview and the manual SHALL fit without horizontal scrolling. _Verified by: `no horizontal scroll at 390px` in ui/scripts/screens.mjs; screenshot review of `preview-mobile.png`_

## U5 Isometric projection (`ui/iso.ts`)
1. The projection SHALL be pure and deterministic: the same solids give the same scene, in any input order. _Verified by: `is deterministic: the same solids give the same scene`, `does not depend on the input order` in ui/iso.test.ts_
2. Each box SHALL be drawn as its three visible faces (top, right, left), each a quadrilateral, in painter's order (far boxes first). _Verified by: `draws three visible faces per box, each a quadrilateral`, `paints far boxes before near ones: parent before the child on top, the -x wing before the body` in ui/iso.test.ts_
3. The viewBox SHALL contain every drawn point with padding. _Verified by: `fits every face point and arrow point inside the viewBox, with padding`, `fit() pads by the given fraction of the longer side and handles no points` in ui/iso.test.ts_

## U6 Fixture
1. `ui/fixtures.ts` SHALL be a `Manual` that type-checks against `core/types.ts`, covers own, buy, make and missing, and labels every price kind `seeded`, source "UI preview fixture", URL `https://example.com/ui-fixture`, currency USD, with a capture date. _Verified by: `has every price seeded from the UI preview fixture, with source and date`, `covers own, buy, make and missing`, `has one box line and one step per part, steps numbered from 1, root first` in ui/ManualView.test.tsx_
