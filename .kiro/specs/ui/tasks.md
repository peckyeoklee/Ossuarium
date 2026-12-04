# Tasks: ui

A box is ticked only when its verification ran in the session that wrote the code (4 Dec 2026). Commands are run from the repo root.

- [x] T-1 Tokens and theme: `ui/tokens.css`, `ui/theme.ts`, three accents by `data-accent`. _Requirements: U1.1, U1.2_
  - Verified: `npx tsc --noEmit -p ui/tsconfig.json` exit 0; screenshot review of `ui/screenshots/preview-desktop.png`, `preview-desktop-pumpkin-top.png`, `manual-cover-candle.png`, `manual-cover-pumpkin.png`.
- [ ] T-1.1 Reduced-motion check in a browser. _Requirements: U1.3_
  - Status: code written, not run in a browser with `prefers-reduced-motion: reduce`.
- [x] T-2 Isometric projection `ui/iso.ts` with unit tests. _Requirements: U5.1, U5.2, U5.3, U3.5_
  - Verified: `npx vitest run ui`, `ui/iso.test.ts` passed (re-run with the primitives work, see T-2.1).
- [x] T-2.1 Primitives in `ui/iso.ts` and `ui/IsoDiagram.tsx`: box, cylinder, cone, sphere, wedge, pyramid, cutout (with the box fallback), bold silhouette, light creases, no seam lines, explode for every primitive. _Requirements: U5.4, U5.5, U5.6, U5.7, U5.8_
  - Verified: `npx vitest run ui/` 80 tests passed (ui/iso.test.ts and ui/ManualView.test.tsx); screenshot review of `ui/screenshots/primitives.png` (2x) and `manual-steps.png`, `manual-print.png`.
- [x] T-2.2 Minimum drawn size (5 % of the drawing's longer side, about the solid's centre, never shrinks). _Requirements: U5.9_
  - Verified: the three `minimum drawn size` tests in `ui/iso.test.ts` passed; the enlarged eyes are visible in the bat card of `primitives.png`.
- [x] T-2.3 Preview "Primitives" section (`ui/preview/primitives.ts`, hand-placed solids) and `primitives.png` in `ui/scripts/screens.mjs`. _Requirements: U5.4_
  - Verified: `npm run ui:build` built; `npx vite preview ui/preview --port 4181`; `npx -y -p playwright@1.57.0 node ui/scripts/screens.mjs http://localhost:4181/` printed PASS for all 10 checks, including `primitives gallery draws faces`.
- [x] T-3 PriceInfo with plain-word kinds, keyboard, Escape and outside click. _Requirements: U2.4, U2.5_
  - Verified: `ui/ManualView.test.tsx` price-word and PriceInfo tests passed; `ui/scripts/screens.mjs` printed PASS for all six popover checks.
- [ ] T-4 Button, Card, Stepper, PhotoPicker automated tests. _Requirements: U2.1, U2.2, U2.3_
  - Status: components written and shown in the preview (screenshot review of `preview-desktop.png`, `preview-mobile.png`); no automated test, because no DOM test environment is installed. Drag and drop and file upload were not exercised in a browser.
- [x] T-5 ManualView: cover, In the box, materials, steps, "×N", "no price found", "Diagram unavailable", no engine-speak. _Requirements: U3.1, U3.2, U3.3, U3.4, U3.6, U3.7_
  - Verified: `ui/ManualView.test.tsx` 13 tests passed; screenshot review of `manual-steps.png` and `manual-in-the-box-popover.png`.
- [ ] T-5.1 Print button calls `onPrint` or `window.print()`. _Requirements: U3.8_
  - Status: code written; the click itself was not tested.
- [x] T-6 Print styles: white pages, dark UI hidden, four steps per page, sources footnote. _Requirements: U4.1, U4.2_
  - Verified: `print hides the dark UI` and `print uses a white page` PASS in `ui/scripts/screens.mjs`; the four A4 pages of `ui/screenshots/manual-print.pdf` reviewed (cover, In the box with footnote, steps 1–4, steps 5–6). Letter size not printed.
- [x] T-7 Mobile 390 px. _Requirements: U4.3_
  - Verified: `no horizontal scroll at 390px (overflow 0px)` PASS; screenshot review of `ui/screenshots/preview-mobile.png`.
- [x] T-8 Fixture `ui/fixtures.ts` (cardboard bat, seeded demo prices). _Requirements: U6.1_
  - Verified: fixture tests in `ui/ManualView.test.tsx` passed; `npx tsc --noEmit -p ui/tsconfig.json` exit 0.
- [x] T-9 Preview page `ui/preview/` with tokens, every component, accent switcher and ManualView. _Requirements: U1.1, U4.3_
  - Verified: `npm run ui:build` built; `npx vite preview ui/preview --port 4180` served it for `ui/scripts/screens.mjs`.
- [x] T-10 Lint. 
  - Verified: `npx eslint ui` exit 0.

- [x] T-11 Preview pack and engine-built fixtures: `ui/preview-pack.ts` (`definePack`), `ui/fixtures.ts` runs `createSession` on the bat, jack-o'-lantern, ghost and witch-hat samples. _Requirements: U6.1, U6.2, U6.3_
  - Verified: `npx vitest run ui/` 87 tests passed, including the `fixtures (real engine output for the preview pack)` block; `npx tsc --noEmit -p ui/tsconfig.json` exit 0. The cutout outline convention (origin top-left, v down) matches `core/shapes.ts` (`primitiveMesh` maps v to `0.5 - v`): the wavy hems and wing scallops point down in the screenshots.
- [x] T-12 Mirrored explode in `ui/iso.ts` (`explodeOffsets`). _Requirements: U5.8_
  - Verified: `moves mirrored copies on opposite faces out of their own face, by the step's distance` passed; step 3 of `manual-bat.png` shows each wing moving out sideways with its arrow pointing back at the body.
- [x] T-13 Manual switcher on the preview page and `manual-<id>.png` captures in `ui/scripts/screens.mjs`. _Requirements: U6.3_
  - Verified: `npx -y -p playwright@1.57.0 node ui/scripts/screens.mjs http://localhost:4180/` printed PASS for all 14 checks, including `switcher shows the <id> manual` for the four manuals; screenshot review of `manual-bat.png`, `manual-pumpkin.png`, `manual-ghost.png`, `manual-witch-hat.png` (2x).
- [x] T-14 Design-quality pass: contrast tokens, no mono or caps on prices and labels, quieter cards, no button glow, unframed part tiles, shared-materials wording, deduplicated notes, readable "missing" reasons. _Requirements: U3.2, U3.2a, U3.2b, U7.1, U7.2, U7.3_
  - Verified: the shared-materials and notes tests in `ui/ManualView.test.tsx` passed; contrast values computed from the hex tokens; screenshot review of `preview-desktop.png`, the In the box sheet at 2x and at 390 px.

## Not done
- The jack-o'-lantern's face pieces still stand a little off the sphere and face lower left in the isometric view; that is engine placement (bounding-box faces), not the drawing. See the workstream report for the proposed core fix.
- Apps and the library page do not import `ui/` yet (their workstreams own that).
- Paper Haunt's privacy test forbids `type="file"` in its own source; it should render `PhotoPicker` without `onFile`. Its fonts come from Google Fonts unless it imports the CSS without the `@import` (see design.md, Privacy note).
