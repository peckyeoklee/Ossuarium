# Design: Paper Haunt

## Overview
```
crayon strokes ──readDrawing (pack, on device)──▶ PaperPart[] (box, hull, outline, hint, placement claims)
      │                                                   │ toCoreParts: confidence, parent, copies, Shape per part
      ▼                                                   ▼
 Check the parts (confirm "?" parts) ──▶ createSession(pack).plan()  ──▶ Plan + Manual (core, unchanged)
                                                          │
                     buildPaper(plan) ──▶ nets for made parts ──▶ layoutSheets ──▶ A4 sheet SVGs
                                                          └──▶ previewSolids (folded 3D, stand-ins for bought parts)
```

## Decisions
- **No core change.** Per-part `Part.shape` (already in the contract) carries the drawn primitive, size, `anchor`, `at` and `mirror`. Core's model places the solids; the pack never places solids.
- **Drawn sizes, not priors.** Shapes are in canvas px; core scales the tree to the asked height. The pack's `shapes` priors only size parts typed in by hand.
- **Primitive = what the paper folds into**, so the diagram and the net agree: horns and ears are pyramids, flat parts are cutouts, a blocky stem is a box. The exception is a round body or head, drawn as a sphere (reads as a pumpkin or a head) while its net is a hexagon prism.
- **Flat by dents.** A closed outline with a dent deeper than 10% of its longer side reads as flat ("thin" hint, shown as "Flat"). Bat wings and the ghost's hem read flat with no extra input.
- **Cut lines follow the drawing.** Nets keep the convex hull for every geometric check (closes, no overlap, fits A4, gluing in the preview). Only the drawn cut line (SVG) and the preview card faces use the drawn outline. The convex-geometry property tests stay valid.
- **Stand-ins fix the float.** A bought part gets a grey solid in the shape it would fold into, placed by the same gluing code, so made parts glued onto it sit on it.
- **New categories:** `stem`, `ear` and `mouth`. An `ear` is a separate crayon from `horn` so a bat's parts are named "Ear 1", not "Horn 1".
- **Sample prices** stay placeholders (`kind: "seeded"`, source "Paper Haunt example prices (not from a shop)"). They are shown only in the ⓘ popover.
- **Flow** has 3 steps (`draw`, `check`, `make`). Picking a sample goes straight to Check. Budget and maxMakes are gone from the UI (no kid-pricing focus); the age band and height stay.
- **Old monster drawings** (`fixtureDrawings`) stay as test fixtures. They cover a side view, box bodies, arms, a tail and triangle-prism wings.

## Print
`@page sheet { margin: 0 }` and `.ph-sheet { page: sheet; break-before: page; 210×297 mm }` print each sheet at true size. The manual uses ui's default page margin. App chrome carries `.sk-no-print`.

## Known limits
- Hexagon-prism bodies cap the size. At ages 9–10 the bat fits up to 10 cm and the jack-o'-lantern up to 8 cm; above that the app says "Won't glue yet: too big for one sheet of A4" and disables Print.
- The twin mean outline (`meanOutline`, 72 rays) can change by a vertex when the drawing moves on the page. The bat's wing points were adjusted until the translation test passed. The fragility itself remains.
