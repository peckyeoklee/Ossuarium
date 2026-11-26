# Design: monster-papercraft

## Pipeline in this app
```
canvas strokes ─► adapter.dissect(drawing) ─► Part<PaperAttrs>[] (+shape hint, confidence)
   ─► confirm chips (fix category / shape) ─► pack.judge(part, settings) ─► fold | flat | skip options, each with a Net
   ─► core solve (min simplification, within lesson minutes and age skill) ─► Plan
   ─► pack.verdict(plan, settings): closure, overlap, fit, attach, pack onto A4 ─► "Glues together · needs 3 sheets of A4"
   ─► print view (SVG per sheet, 1 unit = 1 mm)
```
`core/` is unchanged by this app. Everything below lives in `packs/papercraft/` and `apps/papercraft/`.

## Data shapes
```ts
type Vec2 = { x: number; y: number };               // mm on paper, px on canvas
type ShapeHint = "blocky" | "round" | "pointy" | "thin";
type Tool = "body" | "head" | "horn" | "eye" | "arm" | "leg" | "wing" | "tail" | "pen";
interface Stroke { tool: Tool; points: Vec2[] }
interface Drawing { width: number; height: number; strokes: Stroke[] }

interface PaperAttrs {                               // Part.attrs
  box: { x: number; y: number; w: number; h: number }; // canvas px
  hull: Vec2[];                                       // canvas px, convex, CCW
  hint: ShapeHint;
  art: Vec2[][];                                      // pen strokes, relative to box (0..1)
}
interface PaperSettings { ageBand: Skill; heightCm: 10 | 15 | 20; sheetLimit: number }

type Tier = "fold" | "flat" | "skip";
type Shape = "box" | "pyramid" | "triprism" | "hexprism" | "cutout";
type NetSpec =                                       // the solid a net folds into, mm
  | { shape: "box"; w: number; h: number; d: number }
  | { shape: "pyramid"; base: number; height: number }
  | { shape: "triprism"; base: number; height: number; length: number }
  | { shape: "hexprism"; width: number; depth: number; length: number; lying: boolean }
  | { shape: "cutout"; outline: Vec2[] };              // mm from the drawn box's top-left
interface Net {                                      // Option.payload (null for skip)
  partId: string; spec: NetSpec; mmPerPx: number;    // mmPerPx: the drawing scale it was sized with
  faces: { id: string; poly: Vec2[]; front?: boolean }[];
  edges: { a: Vec2; b: Vec2; kind: "fold" | "cut"; join?: string }[]; // join = 3D edge id
  tabs: { poly: Vec2[]; join: string; label: string }[];             // label = letter pair
  attach: { join: string; label: string };                          // how it fixes to its parent
  bbox: { w: number; h: number };
}
```

## Size
`packs/papercraft/model.ts` sizes every part from the whole drawing, so `judge` and the preview agree:
- The drawn outlines are glued onto their parents (`layout.ts`), parents first, and the glued monster's height, pen marks left out, maps to the chosen monster height (Req 9.3). Every part scales by that one mm-per-px.
- A part lies along its long axis when it has one more than 12° off level or upright (Req 9.5); a pointed part points along it, away from its parent.
- Depth is assumed: body and head depth = 0.6 × width (0.6 × the shorter side in a side view), limbs depth = the shorter side, horns are square-based.
- A fold net whose faces are under the age minimum along their longer side grows, depth first, then its outline (Req 3.6, 9.4). The layout grows each part as its cheapest option would, so the monster built from the cheapest options stands at the chosen height.
- Mirror twins share one size and one outline, halfway between the two drawn ones (mirrored in a front view).

## Shape hint (adapter)
For each grouped part: aspect = long side / short side of its box along its own long axis, fill = hull area / that box's area.
| Hint | Rule |
| --- | --- |
| thin | aspect ≥ 4, or short side < 3% of the drawn monster's diagonal |
| pointy | fill < 0.6 |
| round | 0.6 ≤ fill < 0.85 |
| blocky | fill ≥ 0.85 |
Confidence = 1 − (distance to the nearest rule boundary, normalised) penalty, clamped to [0.3, 1]. A part sitting near a boundary scores under 0.6 and needs confirming.

## Options table (cost = simplification points)
| Category | fold shapes | flat | skip | Best match |
| --- | --- | --- | --- | --- |
| body | box, hexprism | yes | no | by hint |
| head | box, hexprism | yes | yes | by hint |
| horn | pyramid, triprism | yes | yes | pointy → pyramid |
| eye | — | yes | yes | flat |
| arm, leg, tail | box, hexprism | yes | yes | by hint |
| wing | triprism | yes | yes | thin → flat |
Mismatch cost: 0 matching, 2 a 3D shape that is not the best match, 4 flat when a 3D shape matches, 10 skip. A `round` part costs 3 flat and 4 as a box. Growth to the age minimum adds 2·log₂(growth), rounded. At most 4 options per part: the pack keeps the best match, its nearest alternative, flat, and skip.

## Minutes (assumed, labelled "estimated")
minutes = ceil((cut length mm / speed + tabs × tabSeconds) / 60 + 1), with speed and tabSeconds per age band (5–6: 4 mm/s, 25 s per tab … adult: 15 mm/s, 6 s per tab).

## Nets
Each fold shape has one fixed hand-made unfolding (no general unfolder):
- box: cross layout, 6 faces, 7 tabs.
- pyramid: square base with 4 triangles, 4 tabs.
- triprism: 3 rectangles in a strip with 2 triangle ends, 5 tabs.
- hexprism: 6 rectangles in a strip with 2 hexagon ends, 11 tabs.
(Tab count = solid edges − net fold edges = E − (F − 1); closure forces it.)
- cutout: the drawn hull scaled to size, plus one fold-back base tab.
Tabs are trapezoids (depth by age band: 12 mm at 5–6 down to 6 mm), placed on exactly one side of each cut join. `attach` is the face (fold) or base tab (flat) glued to the parent.

## Verdict
`layoutSheets(plan)` packs the chosen nets; `verdict(plan, settings)` runs, in order: closure (Req 4.1), no self-overlap (polygon intersection, Req 4.2), fit in 190 × 277 (4.3), attachment (4.4), then shelf packing of net boxes with 90° rotation and 5 mm gutters onto A4 (4.5). Headline: `Glues together · needs N sheets of A4 · about M min`, or `Won't glue yet` plus reasons.

## Theme
`layout: "sheets"`. Night-purple and pumpkin-orange tokens, big touch targets, copy readable by a 7-year-old on the draw screen and by a teacher on the plan screen.

## App screens
1. **Draw:** canvas, part crayons (one colour each) and pen, undo, clear, three seeded monsters, privacy line.
2. **Check parts:** a chip per part (category, shape hint, "?" when confidence < 0.6). Tap to change the hint or category.
3. **Plan:** age band, lesson length slider, height, sheet limit; frontier chart (simplification × minutes); part list coloured by tier, tap for explain lines; the verdict headline.
4. **Print:** A4 SVG sheets from `renderSheetSvg`, a build-steps page printed before the sheets (the app draws it, not the SVG), print and JSON export buttons.

## Testing
- Adapter: examples on seeded drawings; property: the same drawing gives the same parts, and translating every stroke does not change hints.
- Nets: properties over random sizes in range: closure, no overlap, one tab per cut join, bbox contains every point.
- Packing: properties: every net inside a sheet, no two nets overlap, sheet count ≥ ceil(total box area / printable area).
- Verdict: every seeded monster gives "Glues together"; a monster scaled to 30 cm gives "Won't glue yet" (body does not fit a sheet).
- Privacy: the source-scan test from Requirement 1.4.
- Conformance: `npm run conformance -- papercraft`.

## 3D preview (Requirement 8)
Built through the skeleton's seams, with no change to `core/`:
- **Pack (data, pure):** `packs/papercraft/preview.ts` exports `previewSolids(plan): Solid[]`.
- **Hero (render, generic):** `apps/hero/MeshView.tsx` draws any `Solid[]`, so another pack (a costume on a mannequin, a plated dish) can reuse it by writing its own `previewSolids`.
```ts
type Vec3 = { x: number; y: number; z: number };   // mm, y up, z towards the viewer
interface Solid {
  partId: string; label: string; tint: string;      // tint from the part's crayon colour
  faces: { poly: Vec3[]; front?: boolean }[];       // planar, outward CCW
  art?: { face: number; strokes: Vec2[][] };        // face art in that face's 0..1 space
}
```
Placement (Req 9.7): parts are placed parents first from the dissection's tree. A part starts where it was drawn, glued in the picture onto its parent (`layout.ts`), then slides along its side's direction (top, bottom, left, right) until its solid just touches its parent's; if its middle would then sink below the parent's edge on a curve, it moves across towards the parent's middle only as far as it must. A part on the front or back slides along z onto that face and stands off it by 0.5 mm of paper. A part glued to a flat card, or one whose category sits behind (wings, tails: layer −1), overlaps its parent in the picture by a tenth of the shorter of the two and lies against its back. In a side view a part standing for two copies, and each near/far twin, sits mirrored either side of its parent's middle, flush with its sides when both fit. A part whose parent is left off glues to its nearest built ancestor.
A face's 0..1 art space runs left to right and top to bottom across the face's extent, as the face is seen from outside with y up, so art reads the same on the folded model as on the printed net.
Renderer: SVG, orthographic projection after yaw and pitch, back faces culled, painter's sort by face depth corrected by plane tests between overlapping faces (so an eye glued low on a body paints over it), flat shading from a fixed light, paper-white faces blended with the tint, thin dark edges. Pointer drag and arrow keys rotate; a slow turntable spin runs unless `prefers-reduced-motion`.
