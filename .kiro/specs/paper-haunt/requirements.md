# Requirements: Paper Haunt (apps/paper-haunt, packs/papercraft)

## Introduction
Paper Haunt turns a picture of a Halloween decoration (a crayon drawing, or one of 4 samples) into printable cut-out patterns ("nets") plus a flat-pack manual of fold-and-glue steps. It replaces Monster Papercraft. The folder and pack ids stay `papercraft`. It runs on Ossuarium with no change to `core/`: everything about paper is in `packs/papercraft`.

Flow: **Choose** (a sample or your own drawing) → **Check the parts** → **Print and build** (manual and sheets).

## Glossary
- **Net**: the flat pattern a part is cut and folded from, with lettered glue tabs.
- **Sheet**: one A4 page of nets, printed at 100% scale on card.
- **Stand-in**: a grey solid in the 3D preview for a part that is bought, not made.

## R1 Samples
1. The app SHALL offer 4 samples: a bat, a jack-o'-lantern, a ghost and a one-eyed monster, each as a crayon drawing. _Verified by: `offers a bat, a jack-o'-lantern, a ghost and one monster` in apps/paper-haunt/src/haunt.test.ts_
2. WHEN a sample is opened at its own age band and height THEN every part SHALL be decided and the paper SHALL glue together. _Verified by: `every sample glues together…` in apps/paper-haunt/src/haunt.test.ts; `%s glues together at its own age band and height` in apps/paper-haunt/src/build.test.ts_
3. At least 1 sample SHALL have a part the reader is unsure of (confidence below 0.6), so Confirm is part of the demo. _Verified by: `has a sample with a part the reader is unsure of` in packs/papercraft/pack.test.ts_
4. The drawing canvas SHALL stay: a child can draw their own decoration with one crayon per part and a pen for faces. _Verified by: `plans an own drawing…` in apps/paper-haunt/src/flow.test.ts; Playwright run (apps/paper-haunt/scripts/shoot.mjs) screenshots `*-1-choose*.png`_

## R2 Shapes that read right
1. The reader SHALL give each drawn part its own engine `Shape`: drawn size, the primitive its paper build folds into, the parent face it was drawn on and where on that face (`anchor`, `at`), and `mirror` for a left and right pair. _Verified by: the 3 tests under `shapes read from the drawing (R2)` in apps/paper-haunt/src/haunt.test.ts_
2. The bat SHALL read as a round body with 2 mirrored flat wings, one flush on each side. _Verified by: `bat: a round body with two mirrored flat wings…` in apps/paper-haunt/src/haunt.test.ts_
3. The jack-o'-lantern SHALL read as a round body with a small stem on top and eyes and a mouth cut flat on the front. _Verified by: `jack-o'-lantern: …` in apps/paper-haunt/src/haunt.test.ts_
4. The ghost SHALL read as a flat cut-out body with a wavy hem and a round head on top. _Verified by: `ghost: …` in apps/paper-haunt/src/haunt.test.ts_
5. WHEN a part is drawn as 1 closed stroke with a deep dent (deeper than 10% of its longer side) THEN the reader SHALL read it as flat, and the sheets and the 3D preview SHALL cut it along the drawn outline, dents included. _Verified by: `cuts a dented cut-out (a bat wing) along its drawn outline…` in packs/papercraft/svg.test.ts; `makes a flat cut-out a card…` in apps/paper-haunt/src/preview.test.ts_

## R3 In the box and prices
1. "In the box" SHALL list the printed sheets, the A4 card, any bought craft supplies, and glue stick, scissors and ruler marked as assumed. _Verified by: Playwright screenshots `desktop-5-box-*.png` (manual check)_
2. Every price SHALL be shown only with its ⓘ popover (source, date, kind), and a missing price SHALL read "no price found". No price is estimated. _Verified by: `prices a craft supply only from ctx.price…` in packs/papercraft/pack.test.ts; Playwright screenshot `desktop-4-price-popover.png`_
3. The verdict SHALL be one plain line with no price in it. _Verified by: `the verdict is one plain line with no price in it` in apps/paper-haunt/src/haunt.test.ts_

## R4 The manual
1. The manual SHALL be: a cover, In the box, "Before you start" (print, cut, fold, glue), then one numbered step per step of the engine's `Manual`. _Verified by: Playwright run, `steps` count per sample in its output_
2. Each step SHALL show the isometric diagram of that step next to the net of each part it adds (twins with the same net shown once, "cut 2"), or "Nothing to cut" for a bought part. _Verified by: Playwright screenshots `*-6-steps-*.png` (manual check)_
3. The pack's `instruct` hook SHALL word every step: short, concrete fold-and-glue text. _Verified by: `words every step through the pack's instruct hook…` in apps/paper-haunt/src/haunt.test.ts; `manual-instruct-hook-has-text` via `npm run conformance -- papercraft`_
4. No step and no screen SHALL mention time (minutes, hours) or engine words. _Verified by: `never mentions time and never speaks the engine's words` in apps/paper-haunt/src/haunt.test.ts; `build steps carry no time estimates` in apps/paper-haunt/src/build.test.ts_

## R5 3D preview
1. The app SHALL show the folded decoration in a 3D view the user can turn. _Verified by: Playwright screenshots `*-3-make-*.png`_
2. WHEN a part is bought THEN the preview SHALL show a grey stand-in for it, so the parts glued onto it touch it and do not float. _Verified by: `builds one solid per made part… then a grey stand-in per bought part` and `glues every part to another part… also when the body is bought` in apps/paper-haunt/src/preview.test.ts_

## R6 Print
1. WHEN the user prints THEN the manual SHALL print on white pages and each sheet SHALL print as one A4 page at 100% scale with no margin; app chrome (`.sk-no-print`) SHALL not print. _Verified by: `apps/paper-haunt/screenshots/print-bat.pdf` (4 pages, rendered to `print-bat-pages.png`, manual check)_

## R7 Kid privacy and reach
1. The app and pack source SHALL contain no camera, file upload or network call. _Verified by: `finds none in papercraft pack or app source` in apps/paper-haunt/src/privacy.test.ts_
2. Each sample SHALL reach a finished manual in 3 clicks or fewer, at 1440×900 and at 390×844. _Verified by: Playwright run output (`clicks` per sample)_
3. Every control SHALL be a button or link reachable by keyboard with a visible focus ring. _Verified by: manual check (ui/ components; segmented controls and crayons are `<button>`s)_

## R8 Genericity
1. `git diff --stat core/` SHALL be empty for this workstream. _Verified by: `git diff --stat core/`_
2. `npm run conformance -- papercraft` SHALL pass. _Verified by: `npm run conformance -- papercraft`_
