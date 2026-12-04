# Tasks: Paper Haunt

Ticked only where the named check ran green in the Paper Haunt session (4 Dec 2026).

- [x] PH-1 Samples: bat, jack-o'-lantern, ghost, one-eyed monster; old monsters kept as `fixtureDrawings`. _R1_
  - Check: `apps/paper-haunt/src/haunt.test.ts` (R1 tests), `apps/paper-haunt/src/build.test.ts`, `packs/papercraft/pack.test.ts`. Green.
- [x] PH-2 Drawn shapes for the engine (`coreShapeOf` in `packs/papercraft/reading.ts`), new `stem`, `ear` and `mouth` categories, flat-by-dents reading (`packs/papercraft/adapter.ts`). _R2.1–R2.4_
  - Check: `apps/paper-haunt/src/haunt.test.ts` (R2 tests), `packs/papercraft/adapter.test.ts`. Green.
- [x] PH-3 Cut along the drawn outline on sheets and step nets (`cutLine`, `renderPartSvg` in `packs/papercraft/svg.ts`), and on preview cards (`drawnCard` in `packs/papercraft/preview.ts`). _R2.5_
  - Check: `packs/papercraft/svg.test.ts`, `apps/paper-haunt/src/preview.test.ts`. Green.
- [x] PH-4 `instruct` hook (`packs/papercraft/instruct.ts`) and a plain verdict (`packs/papercraft/verdict.ts`). _R3.3, R4.3, R4.4_
  - Check: `apps/paper-haunt/src/haunt.test.ts` (R4 tests); `npm run conformance -- papercraft` (28 tests). Green.
- [x] PH-5 Grey stand-ins for bought parts in the 3D preview, so nothing floats. _R5.2_
  - Check: `apps/paper-haunt/src/preview.test.ts`. Green.
- [x] PH-6 App on ui/ with `data-accent="pumpkin"`: Choose (PhotoPicker with no `onFile`, plus the canvas), Check the parts, Print and build (In the box, Before you start, steps with diagram and nets, sheets). _R1.4, R3.1, R3.2, R4.1, R4.2, R5.1, R7.1_
  - Check: `apps/paper-haunt/src/privacy.test.ts`, `apps/paper-haunt/src/flow.test.ts`; Playwright run `apps/paper-haunt/scripts/shoot.mjs` (no page errors). Green.
- [x] PH-7 Print: the manual on white pages, each sheet as one A4 page with no margin, app chrome hidden. _R6.1_
  - Check: `apps/paper-haunt/screenshots/print-bat.pdf`, 4 pages, looked at in `print-bat-pages.png`.
- [x] PH-8 Each sample reaches its manual in 3 clicks or fewer at 1440×900 and 390×844. _R7.2_
  - Check: Playwright run: bat, jack-o'-lantern and ghost take 2 clicks; the monster takes 3 (one "Yes, that's right").
- [ ] PH-9 Keyboard pass with a screen reader. _R7.3_
  - Not run. The controls are buttons and links from ui/ or plain `<button>`s, but no keyboard-only walkthrough was recorded.
- [x] PH-10 Genericity: `git diff --stat core/` is empty. _R8_
  - Check: `git diff --stat core/` printed nothing.
