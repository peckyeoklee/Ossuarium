# Design: ui-design (Riso "assembly manual" look)

Presentation only. `core/`, `packs/`, reducers, flows, prices and handlers are not touched. Every screen keeps its buttons, their accessible names and their actions, so `scripts/deploy-check.mjs` runs unchanged.

## Decisions (4 Dec 2026, confirmed by the owner)
| # | Question | Decision |
|---|---|---|
| 1 | New steering for future apps, or restyle today's apps? | Restyle the shipped surfaces now; the rules also become the steering for future apps (`.kiro/steering/design-system.md`). |
| 2 | Riso replaces the dark crypt palette, or sits beside it? | Replaces it. `north-star.md` "Design rules" is updated; one accent for every surface. |
| 3 | Brand | Wordmark **Skeleton Key**. "Ossuarium" stays retired. Apps: Closet Necromancer and Paper Haunt; no Kitchen tab (no such app). |
| 4 | Parts of the source prompt that would change behaviour or honesty | Dropped or rewritten: no time on the plan ("N min of making"), fine print says prices are seeded with source and date (never "placeholder"), each app keeps its own steps and controls (Closet Necromancer keeps its $50/$100/$200/No limit budget buttons; Paper Haunt keeps its 3 steps and age/height), the last step is the manual. |
| 5 | Exact coordinates and hand-drawn SVGs | The stage, callout and Own/Buy/Make rules are the standard. The engine-drawn model stays the default and anchors are computed from it; a pack may supply a hand-drawn SVG and anchors in its `theme` slot. The source coordinates and drawings are kept below as the reference layout. |

## Tokens (`ui/tokens.css`)
Riso tokens by their exact names on `:root`, then the existing `--sk-*` names re-pointed at them, so the 900-odd `var(--sk-*)` uses across `ui/` and the apps follow without edits:

| Legacy | Now | Why |
|---|---|---|
| `--sk-bg`, `--sk-bg-raised` | `--bg` | cream paper page |
| `--sk-surface`, `--sk-surface-2`, `--sk-paper`, `--sk-paper-2` | `--card` | panels, callouts, the manual sheet |
| `--sk-bone`, `--sk-ink`, `--sk-ink-2`, `--sk-line`, `--sk-line-soft`, `--sk-rule` | `--ink` | text, lines and borders are all ink |
| `--sk-dust`, `--sk-faint`, `--sk-ink-3` | `--muted` | secondary text only |
| `--sk-accent`, `--sk-accent-strong`, `--sk-accent-on-paper` | `--ink` | so links and highlights stay ink (accent rule) |
| `--sk-accent-ink` | `--card` | text on an ink fill |
| `--sk-accent-soft` | `transparent` | no tinted panels |
| `--sk-art-old` | `--muted`; `--sk-art-shade-1` `--face`; `--sk-art-shade-2` `--shade` | line art in riso blue |
| `--sk-radius-*` | `0` (`--sk-radius-pill` too) | square everything; circles use `50%` directly |
| `--sk-shadow*` | `none` | no shadows |
| `--sk-font-display`, `--sk-font-body` | Inter Tight | one family |

Selected states get their own rule set in `ui/components.css`: `[aria-pressed="true"], [aria-checked="true"], [aria-current="page"], .is-selected, .sk-btn--primary` use `--sel`, `--sel-fg`, `font-weight: 800`. `data-accent` stays on the `<html>` elements but no longer changes a colour (`theme.ts` keeps its API for callers).

Contrast (computed by `ui/tokens.test.ts` from the file, WCAG relative luminance): ink on bg, ink on card, muted on bg, muted on card, sel-fg on sel, num-fg on num, each at least 4.5:1.

## Components (`ui/`)
All read colours from tokens only. Existing exports stay (Button, Card, Stepper, PhotoPicker, PriceInfo, HowBadge, IsoDiagram, ManualView); new ones are added.

```ts
// ui/shell.tsx
type AppId = "costume" | "papercraft";
AppHeader({ appName: string; current: AppId | null; home?: string /* "../" */; links?: Record<AppId, string> /* "../costume/", "../decor/" */ })
AppSwitcher({ current: AppId | null; links: Record<AppId, string> })      // <nav aria-label="Apps">, tabs "Costume", "Papercraft"
StepRow({ steps: readonly string[]; current: number; onSelect?: (i: number) => void; label?: string })  // Stepper becomes this look, same props
TitleRow({ title: ReactNode; sub?: ReactNode; id?: string })             // h1 tabIndex -1 so apps can focus it
PlanFooter({ total?: string; status?: string; counts?: string; hint?: ReactNode; children?: ReactNode /* the buttons */ })
UploadCard({ onFile: (f: File) => void; accept?: string; title?: string; sub?: string })
SkillPicker({ value: number; levels: readonly { level: number; label: string; example?: string }[]; onChange: (n) => void; label?: string })

// ui/stage.ts (pure, no React) and ui/Stage.tsx
interface StageItem { id: string; n: number; name: string; sub?: string; right?: ReactNode; below?: ReactNode; removed?: boolean; anchor?: [number, number] }
layoutCallouts(items: { id: string; anchor: [number, number] }[]): { id: string; side: "L" | "R"; y: number }[] | null  // null = does not fit, use the list
modelAnchors(solids: Solid[], opts?: { yaw?: number }): Record<string, [number, number]>                                // stage coords
Stage({ label: string; model: { solids: Solid[]; yaw?: number; removed?: string[] } | { svg: ReactNode }; items: StageItem[] })
Callout(item & { side?: "L" | "R" })
ChoiceToggle({ part: string; options: readonly { id: string; label: string; disabled?: boolean; why?: string }[]; value: string | null; onChange: (id: string) => void })
```

### Stage geometry
- Box 1000 × 640, `position: relative`. The engine model is drawn by `IsoDiagram` (variant `hero`, the app's `yaw`) inside the central area x 300–700, y 20–620; `modelAnchors` runs `isoScene` with the same options and maps each part's drawn face points (their centre) from the scene's viewBox into that area with the same "meet" fit. A dashed ground line sits under the model.
- `layoutCallouts`: side = left when the anchor is left of x 500, ties by id; at most 4 per side (overflow moves to the other side if it has room); on each side, boxes are sorted by anchor y, each box's ideal y is `anchor.y - 24`, then pushed down to keep 150px gaps and pulled back up so the last box ends by y 580 (box height assumed 140 for the gap rule). More than 8 items, or a side that cannot keep its gaps inside 20–580, returns null.
- Leader lines are one overlay `<svg>` (`aria-hidden`) between model and boxes: `<line>` from the anchor to `(290, y+24)` or `(710, y+24)`, plus a 10px dot at the anchor.
- Below 1040px: the stage becomes `width: 100%` with the model's aspect ratio, the dots become 24px number circles, lines are hidden, callouts render as an ordered list below.

## Screens (per app; handlers and copy unchanged)
| App | Step | Stage model | Callout right-hand element | Callout row 2 | Footer |
|---|---|---|---|---|---|
| Closet Necromancer | Picture | sample photos and upload stay as they are, the step-6 preview card stays | none | none | hint |
| | Check the parts | the photo in a 2px ink frame (x 350–650), anchors at each part's region centre | "Remove" (existing), unsure parts "Keep it" / "Leave it out" (existing) | none | Back, "Next: skill and budget" |
| | Skill and budget | existing level list as SkillPicker-style rows, budget buttons as a segmented control | none | none | Back, "Make my manual" |
| | Manual | the engine model (plan solids) | price with the ⓘ popover | the existing Own it / Buy it / Make it choice as ChoiceToggle | total, "under / over your budget", "N own · N buy · N make"; Print, Start over |
| Paper Haunt | Choose | samples and the drawing canvas stay | none | none | privacy line |
| | Check the parts | the drawing in a 2px ink frame, anchors at each part's drawn box centre | the existing part/shape chip as the callout's button | none | Back to the drawing, Make the manual |
| | Print and build | the engine model (manual's last step solids, yaw 35) | how the part is got and its price | none | total, sheet count; Print the manual and sheets |
The flat-pack manual sheet (`ManualView`, Paper Haunt's manual) keeps its content and print rules and is restyled: cream card, ink lines, riso-blue line art, 2px ink rules.

## Reference layout (from the source prompt; not used by the shipped apps)
Callout placement table (anchor x,y; side; box y): Costume 1 hat 486,100 L 20 · 2 blood 506,216 L 170 · 3 cape 430,400 L 320 · 4 leggings 487,525 L 470 · 5 dress 515,300 R 60 · 6 lantern 632,390 R 260 · 7 sandals 520,569 R 460. Kitchen 1 pickled onion 440,296 L 90 · 2 bread bowl 420,380 L 360 · 3 croutons 556,292 R 40 · 4 soup 590,304 R 230 · 5 cream 506,302 R 420. Papercraft 1 horns 455,175 L 60 · 2 eyes 452,310 L 240 · 3 body 460,400 L 420 · 4 arms 632,340 R 150 · 5 glue 670,460 R 380.

The three hand-drawn paper-sculpt SVGs (lantern witch, pumpkin soup in a bread bowl, three-eyed box monster; `viewBox="0 0 1000 640"`, `fill="var(--face)" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"`, shadow faces `var(--shade)`, glowing or liquid faces `var(--accent)`, a dashed ground line, each part a `<g data-part>`) are the house reference for any pack that supplies its own drawing through `theme`. They are kept verbatim in `ui/preview/riso-reference.tsx`.

## Risks
- Inter Tight comes from Google Fonts like the old fonts did; Paper Haunt's privacy test scans only its own source, so it is unaffected.
- The stage is wide; on 1040–1100px the container padding leaves exactly 1000px. Below that the list layout takes over.
- Engine anchors for parts hidden behind others (a cape behind a dress) still point at the hidden part's centre; acceptable for a callout, noted.
