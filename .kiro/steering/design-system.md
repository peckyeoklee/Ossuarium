---
inclusion: fileMatch
fileMatchPattern: "{ui,apps}/**"
---

# Design system: the Riso "assembly manual" look

Every screen looks like a page from a flat-pack assembly manual: one paper-sculpt model in the centre, numbered leader lines from each part to a callout box, ink lines on cream paper. Contract: `.kiro/specs/ui-design/requirements.md` and `design.md`. Summary: `north-star.md` "Design rules". Presentation only: never change `core/`, packs' data, prices or app behaviour for styling.

## Tokens

All live in `ui/tokens.css`, the only file allowed to contain a raw colour. `ui/tokens.test.ts` checks them.

| Token           | Value     | Use                                                       |
| --------------- | --------- | --------------------------------------------------------- |
| `--bg`          | `#F4F1EA` | page background, cream paper                              |
| `--card`        | `#FFFDF8` | callouts, panels, the manual sheet                        |
| `--ink`         | `#1E2A78` | all text, lines and borders                               |
| `--muted`       | `#4A5390` | secondary text only                                       |
| `--face`        | `#FFFDF8` | lit faces of the model                                    |
| `--shade`       | `#D9DDF2` | shadow faces of the model                                 |
| `--accent`      | `#FF5A5F` | accent faces inside a model (glass, liquid, glow)         |
| `--sel`         | `#FF5A5F` | selected control and the primary button                   |
| `--sel-fg`      | `#111111` | text on `--sel`                                           |
| `--num`         | `#1E2A78` | part-number circles, current and done step circles        |
| `--num-fg`      | `#FFFDF8` | text in those circles                                     |
| `--line`        | `2px`     | the one line weight: borders, leader lines, model strokes |
| `--print-paper` | `#FFFFFF` | printed manual paper                                      |

The older `--sk-*` names stay as aliases of these. Use the Riso names in new code. `--sk-radius-*` are 0 and `--sk-shadow*` are none. `data-accent` no longer changes a colour.

## Accent rule

`--sel` and `--accent` appear only on (a) a selected control and the primary button, (b) accent faces inside a model. Never on headings, borders, panel backgrounds or links. Selected also means `font-weight: 800`, so colour is never the only signal.

## Forbidden

- Gradients, glows, blur, drop shadows. One exception: the upload card's hard `6px 6px 0 var(--ink)`.
- Rounded corners. Radius is 0; circles use `50%`.
- Emoji, a dark palette, a second accent colour per app, tinted panels.
- Raw `#` colours outside `ui/tokens.css`.
- Time or minutes of making on a plan (the engine has no time dimension).
- The word "placeholder" for sample data. Say: "Sample photos and prices. Each price shows its source and date."
- "Skeleton Key" (retired name) and "IKEA" anywhere.
- Everything in `design-quality.md`.

## Typography

One family: Inter Tight (400, 500, 600, 700, 800), fallback `sans-serif`. Monospace only for code and commands people copy.

| Element                | Size / weight                       |
| ---------------------- | ----------------------------------- |
| Wordmark               | 22 / 800 / -0.02em                  |
| h1                     | 34 / 800 / line 1.1 / -0.02em       |
| Sub-line               | 15 / 400, `--muted`, max 420px wide |
| Callout name           | 15 / 700 / line 1.2                 |
| Callout sub-line       | 12 / 400, `--muted`                 |
| Callout price          | 16 / 800                            |
| Number in circle       | 15 / 800                            |
| Footer total           | 36 / 800 / -0.02em                  |
| Footer status          | 16 / 700                            |
| Footer counts          | 14, `--muted`                       |
| Buttons: primary, back | 15 / 700                            |
| Buttons: Own/Buy/Make  | 13 / 600                            |
| Buttons: app tabs      | 14 / 600                            |
| Fine print             | 12, `--muted`                       |

## Page skeleton

Container: `max-width: 1100px; margin: 0 auto; padding: 20px 24px 40px`. Top to bottom:

1. **Header**, 2px ink bottom border: cube logo (34px, outline only), wordmark "Ossuarium" linking to the library, the app name (14 / 500, `--muted`), and on the right the app switcher with tabs "Costume" and "Papercraft". The current tab has `aria-current="page"`. The header wraps on small screens.
2. **Step row**: an ordered list of the app's own steps. 32px circles. Current and done steps are filled `--num` with `--num-fg`; the current label is 800, done 500. Future steps are empty circles at opacity 0.6. A step the app lets you return to is a real button.
3. **Title row**: h1 on the left, sub-line on the right, wrapping, aligned to the bottom.
4. **Stage**: the model and its callouts.
5. **Footer**, 2px ink top border: left, the total, status and counts if the app has them, else a one-line hint; right, "Back" (outlined) and the primary button (`--sel`). Both at least 48px tall and square. No time, no minutes.

Each app keeps its own steps and controls. The last step is the flat-pack manual.

## Stage geometry

- The stage is 1000×640, `position: relative`. The model sits behind the callouts in the central area x 300 to 700, y 20 to 620, over a dashed ground line.
- Callout boxes are 270px wide: left boxes at x 20, right boxes at x 710.
- A leader line is one straight 2px ink `<line>`, no arrowhead, from the anchor to `(290, y+24)` on the left or `(710, y+24)` on the right. The anchor gets a 10px ink dot. Dots and lines are `aria-hidden`.
- A part goes on the side its anchor is on (left of x 500 is left). At most 4 boxes per side. Boxes are at least 150px apart vertically and inside y 20 to 580. Boxes never overlap.
- If the parts do not fit (more than 8, or a side that cannot keep its gaps), show the stacked list at every width.
- Use `layoutCallouts` and `modelAnchors` from `ui/` instead of placing boxes by hand.

## Callout anatomy

A box: `--card`, 2px ink border, square, padding 10px 12px.

- Row 1: a 30px number circle (`--num`), the name and sub-line, then the right-hand element: a price (with the ⓘ popover) or the control the app already has (Remove, Keep it).
- Row 2, only where the app offers the choice: the Own/Buy/Make control.
- A removed or left-out part fades on the model to opacity 0.2, and its callout and leader to 0.45.

## Own / Buy / Make control

One row of three equal buttons inside a 2px ink border, each at least 44px tall, labelled with the app's own words. The selected one is `--sel` and bold. An option the app does not offer for that part is disabled at opacity 0.35. It is a `role="group"` with `aria-label="How to get <part>"` and `aria-pressed` on each button. Choosing calls the app's existing handler and nothing else. Use `ChoiceToggle`.

## Screen states

- **Picture**: the upload card is the only element with a shadow. Samples stay one click away.
- **Check the parts**, **skill and budget**, **manual**: keep the stage and change only the overlay. With no model yet, show the photo or drawing in a 2px ink frame (x 350 to 650) and anchor each callout at the part's region centre when the reading gives one.
- **Manual**: ink on cream, riso-blue line art, 2px ink rules. Prints ink on white (`--print-paper`).
- Keep the ⓘ price popover: price source, date and kind (`live`, `seeded`, `replayed`) stay available. `evidence.md` still applies.

## Small screens (below 1040px)

- The model scales to the container width and keeps its aspect ratio. Each anchor shows a 24px number circle. Leader lines are hidden.
- The callouts become one full-width numbered list under the model, same order and style. Text does not shrink.
- Header and step row wrap. Footer buttons go full width, primary first.
- No sideways scroll at 390px.

## Accessibility

- Real `<button>`, `<a>`, `<label>` and `<input>`. Every target at least 44×44px.
- Every focusable element shows `outline: 3px solid var(--sel); outline-offset: 2px`.
- Contrast at least 4.5:1 for ink, muted, `--sel-fg` on `--sel`, and `--num-fg` on `--num` (tested from the token file).
- The model SVG has `role="img"` and an `aria-label` naming the object.
- Respect `prefers-reduced-motion`; animate only what changes, under 300 ms.

## Components in `ui/`

Import from `ui/index.ts`.

| Component                  | Job                                                                    |
| -------------------------- | ---------------------------------------------------------------------- |
| `AppHeader`, `AppSwitcher` | header and the Costume / Papercraft tabs                               |
| `StepRow`                  | the app's own steps (Stepper, restyled, same props)                    |
| `TitleRow`                 | h1 and sub-line                                                        |
| `Stage`, `Callout`         | model, dots, leader lines, callout boxes, list layout on small screens |
| `ChoiceToggle`             | the Own / Buy / Make control                                           |
| `SkillPicker`              | skill levels as rows                                                   |
| `PlanFooter`               | total, status, counts, buttons                                         |
| `UploadCard`               | the picture upload                                                     |
| `ManualView`               | the printable flat-pack manual                                         |
| `IsoDiagram`               | line-art model of solids                                               |
| `PriceInfo`                | price with the ⓘ provenance popover                                    |

`AppHeader`, `AppSwitcher`, `StepRow`, `TitleRow`, `PlanFooter`, `UploadCard` and `SkillPicker` live in `ui/shell.tsx`; `Stage`, `Callout` and `ChoiceToggle` in `ui/StageView.tsx` (not `Stage.tsx`: on Windows it would collide with `ui/stage.ts`, the pure layout maths). Their styles are in `ui/stage.css`.

## Hand-drawn model (optional)

The engine-drawn model is the default, and anchors come from it. A pack may supply its own drawing as presentation data in its `theme` slot. It is never read by `core/`.

```ts
theme?: { model?: { svg: string; anchors: Record<string, [number, number]> } }
// anchors: partId → [x, y] in stage coordinates (1000×640)
```

- `viewBox="0 0 1000 640"`. Each part is a `<g data-part="<partId>">`, so removed parts can fade.
- Faces: `fill="var(--face)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"`.
- Shadow faces `var(--shade)`. Glowing or liquid faces `var(--accent)`. A dashed ground line under the model.
- No raw colours. Reference drawings: `ui/preview/riso-reference.tsx`.

## How to add a new app

1. Import from `ui/index.ts`. Use the shell (`AppHeader`, `StepRow`, `TitleRow`, `PlanFooter`) and `Stage`.
2. Never write a raw colour. Use the tokens above. No hex outside `ui/tokens.css`.
3. Keep your own steps; make the last one the flat-pack manual (`ManualView`).
4. Put the model on the stage (engine-drawn, or the pack's `theme.model`). One callout per part.
5. Use `ChoiceToggle` for any Own / Buy / Make choice, and `PriceInfo` for every price.
6. Add the app to the switcher links.
7. Check 1440px and 390px: no sideways scroll, targets at least 44px, focus ring visible.
8. Run `npx vitest run ui/tokens.test.ts`, then `npm run check`.
