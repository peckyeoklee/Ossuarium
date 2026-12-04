# Tasks: ui-design

A box is ticked only when its verifying test ran green in the session that wrote the code. Presentation only: `git diff --stat core/ packs/` stays empty for every task. All results below are from 4 Dec 2026, run from the repo root on Windows.

## 1 Tokens and rules (`ui/`)

- [x] T-1 Riso tokens and legacy aliases in `ui/tokens.css`; Inter Tight; radius 0, no shadows; focus ring; selected-state rules in `ui/components.css`. _Requirements: D1.1, D1.2, D2.2, D2.3, D2.4, D3.1_
  - Test: `riso-tokens-exact`, `legacy-aliases-point-at-riso`, `no-forbidden-styling`, `no-rounded-corners`, `selected-is-bold`, `focus-ring-rule`, `one-type-family` in ui/tokens.test.ts. Verified: `npx vitest run ui/tokens.test.ts` 12 passed. The stylesheets are read from disk (vitest returns CSS imported with `?raw` as empty, which made a first version pass without checking anything).
- [x] T-2 Contrast test computed from the token file. _Requirements: D1.4_
  - Test: `contrast-at-least-4.5` in ui/tokens.test.ts. Verified: green (ink on bg and card, muted on bg and card, sel-fg on sel, num-fg on num).
- [x] T-3 No raw hex outside `ui/tokens.css`; accent only on selected controls, the primary button and model faces; no "placeholder" copy. _Requirements: D1.3, D2.1, D4.6_
  - Test: `no-hex-outside-tokens`, `accent-only-on-selected-and-model`, `no-placeholder-copy`, `no retired brand names in the UI` in ui/tokens.test.ts. Verified: green. One raw hex remains outside stylesheets: `theme-color` in `apps/paper-haunt/index.html` (a meta tag cannot read a CSS variable).

## 2 Shared components (`ui/`)

- [x] T-4 `AppHeader`, `AppSwitcher`, `StepRow` (Stepper restyled, same props), `TitleRow`, `PlanFooter`, `UploadCard`, `SkillPicker`. _Requirements: D4.1, D4.2, D4.3, D4.4, D4.5, D8.1_
  - Test: ui/shell.test.tsx. Verified: 7 tests green.
- [x] T-5 `layoutCallouts` and `modelAnchors` (pure). _Requirements: D5.3_
  - Test: `layout never overlaps`, `layout keeps sides and spacing` (fast-check) in ui/stage.test.ts. Verified: 8 tests green.
- [x] T-6 `Stage`, `Callout`, `ChoiceToggle`; list layout below 1040px. _Requirements: D5.1, D5.2, D5.4, D5.5, D5.6, D7.1, D8.2_
  - Test: ui/stage.test.tsx. Verified: 6 tests green. The component file is `ui/StageView.tsx` (on Windows `Stage.tsx` collides with `stage.ts`). Fixed after integration: a supplied drawing (`model.svg`) now fills the whole 1000 x 640 stage, as the design system says, instead of being squeezed into the central area; Closet Necromancer's photo and Paper Haunt's drawing then line up with their anchors (screenshot review).
- [x] T-7 `ManualView`, `IsoDiagram`, `PriceInfo`, `HowBadge`, `Button`, `Card`, `PhotoPicker` restyled to Riso, content unchanged. _Requirements: D6.3_
  - Test: ui/ManualView.test.tsx passes unchanged. Verified: green (styling only, through the tokens and `ui/components.css`); screenshot review of both apps' manuals at 1440 and 390.
- [x] T-8 `ui/preview/riso-reference.tsx` rendered on the preview page. _Requirements: D5.1_
  - Test: `npm run ui:build` builds. Verified: builds. Only one reference drawing (the box monster) is in the repo; the three drawings of the source prompt were not available as files.

## 3 Surfaces

- [x] T-9 Closet Necromancer on the shell and stage (Check the parts and Manual on the stage, Own/Buy/Make as ChoiceToggle). _Requirements: D4, D5, D6.1, D6.2, D7_
  - Test: `scripts/deploy-check.mjs` passes; screenshot review at 1440 and 390. Verified: deploy-check "all passed"; screenshots of all 4 steps at both widths reviewed. Fixed in review: muted text on the coral selected skill row.
- [x] T-10 Paper Haunt on the shell and stage (Check the parts and Print and build on the stage). _Requirements: D4, D5, D6.2, D7_
  - Test: `scripts/deploy-check.mjs` passes; `apps/paper-haunt` tests pass; screenshot review at 1440 and 390. Verified: deploy-check "all passed"; app tests green; screenshots of all 3 steps at both widths reviewed. Known: at 390px the drawing on Check the parts is small and its number pins crowd; the numbered list below carries the content.
- [x] T-11 Library page restyled to Riso (cream, ink, square, Inter Tight), content unchanged. _Requirements: D1, D2, D3_
  - Test: `apps/site` tests pass; `deploy-check` library checks pass; screenshot review. Verified: green; restyled through the tokens and `apps/site/src/site.css` only (no markup change).

## 4 Steering and release

- [x] T-12 `north-star.md` design rules replaced; `.kiro/steering/design-system.md` written for future apps; `design-quality.md` aligned. _Requirements: all_
  - Test: manual read-through; no contradiction left between the three files. Verified: read through; the one stale line ("black line-art") was changed to ink.
- [x] T-13 Typecheck, lint, test, conformance, `git diff --stat core/ packs/` empty, deploy-check green. _Requirements: D9.1, D9.2_
  - Verified: `npm run typecheck` and `npm run lint` clean; `npm test` 512 passed, 1 skipped; `npm run conformance` costume, example and papercraft 28/28 each; `git diff --stat core/ packs/` empty; `npm run build:site` then `scripts/deploy-check.mjs` "all passed" at 1440 and 390.

## Not done

- `apps/closet-necromancer/src/PhotoParts.tsx` is no longer used by a screen; kept because it is exported.
- `setAccent(..., "candle")` and `data-accent` remain in the apps; they no longer change a colour.
- SVG `rx` on the drawing preview background is not 0 (a picture detail, not a control).
