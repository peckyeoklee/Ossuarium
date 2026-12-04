# Requirements: shapes (real primitives and anchored placement)

## Introduction
Every part used to be a box stacked on its parent's top face, so a pumpkin read as a cube, a witch hat as two boxes and bat wings stuck up out of the head. This spec gives the Model step seven primitives and anchored placement. It implements "Shapes and placement contract" in `.kiro/steering/north-star.md`. The fields are optional, so a pack that sets none of them gets the same model as before. Types: `Primitive`, `Anchor`, `Axis`, `Shape`, `Solid` in `core/types.ts`. Code: `core/shapes.ts` (geometry and the anchor table), `core/model.ts` (placement), `measure()` in `core/pack.ts`. The design is in `design.md`.

## Glossary
- **Bounding box**: a solid's `center` and `size` (mm). Every primitive is fitted inside it, so the contact and touch laws keep working on boxes.
- **Anchor face**: the face of the parent a child attaches to (`Shape.anchor`, default `top`). Top and bottom are the y faces, left and right the x faces, front and back the z faces (+z faces the viewer).
- **Side anchor**: left, right, front or back.
- **Placed face**: the anchor face, or its opposite when the anchor face is the parent's face glued to the grandparent.
- **Parent region**: the bounding box of all copies of the nearest ancestor that has a solid.

## R1 Fields
1. WHERE a pack sets none of `kind`, `axis`, `outline`, `anchor`, `at`, `mirror` THEN the engine SHALL build the same model as before this spec: children side by side along x on the parent's top face, copies along z centred on the parent. _Verified by: `default-top-keeps-the-row-layout` in core/shapes.test.ts; `model-is-deterministic` in core/model.test.ts; the unchanged conformance laws via `npm run conformance`_
2. WHEN a solid is built THEN the engine SHALL copy the shape's `kind`, `axis` and `outline` onto it, leave absent fields absent, and keep `center` and `size` as the bounding box. _Verified by: `solid-copies-primitive-fields`, `default-top-keeps-the-row-layout` in core/shapes.test.ts_

## R2 Placement
1. WHEN a child has an anchor THEN the engine SHALL place it flush against that face of the parent region (gap 0 along the face normal). _Verified by: `anchor-top-sits-flush-on-its-face`, `anchor-bottom-sits-flush-on-its-face`, `anchor-left-sits-flush-on-its-face`, `anchor-right-sits-flush-on-its-face`, `anchor-front-sits-flush-on-its-face`, `anchor-back-sits-flush-on-its-face` in core/shapes.test.ts_
2. WHEN a child has `at` = [u, v] THEN the engine SHALL centre it at `at` times the face's half extent along the face's two in-plane axes, clamped so the child stays within the face where it fits, and so it keeps covering the face where it is larger. _Verified by: `at-positions-and-clamps-within-the-face` in core/shapes.test.ts_
3. WHEN several children on the same face have no `at` THEN the engine SHALL line them up side by side along the face's first in-plane axis (u), centred on the face. _Verified by: `side-siblings-line-up-along-the-face`, `default-top-keeps-the-row-layout` in core/shapes.test.ts_
4. WHEN a child's anchor is the parent's face that is glued to the grandparent THEN the engine SHALL place it on the opposite face instead. _Verified by: `glued-face-goes-opposite` in core/shapes.test.ts_
5. Each side-anchored part SHALL sit within 2 mm of its parent region's placed face, and the part (or its row of siblings without `at`) SHALL overlap that face in-plane within 2 mm. _Verified by: `law-side-anchor-touches-face` in core/conformance/laws.ts; `shape-laws-red-on-a-broken-model` in core/conformance/laws.test.ts_
6. WHEN the model is scaled THEN the engine SHALL scale the overall vertical extent (including parts that hang below the root) to `heightMm` and stand the model on y = 0. _Verified by: `bottom-anchor-scales-the-whole-height-and-stands-on-zero` in core/shapes.test.ts; `law-height-and-mirror` in core/conformance/laws.ts_

## R3 Copies and mirror
1. WHERE `mirror` is not set, or the anchor is top or bottom, THEN the engine SHALL line copies up along z on top and bottom faces (as before) and along the face's u axis on side faces. _Verified by: `side-copies-line-up-without-mirror`, `default-top-keeps-the-row-layout` in core/shapes.test.ts_
2. WHEN `mirror` is set on a side anchor THEN the engine SHALL put copy 0 on the placed face, copy 1 on the opposite face, and so on, each pair at the same in-plane slot, symmetric about the parent region. _Verified by: `mirror-copies-alternate-faces` in core/shapes.test.ts; `law-mirror-copies-symmetric` in core/conformance/laws.ts_
3. WHEN `mirror` is set on a side anchor and several sibling parts of one category share it (two drawn wings) THEN the engine SHALL alternate those parts between the face and its opposite in the same way. _Verified by: `mirror-siblings-alternate-faces` in core/shapes.test.ts_
4. WHEN a mirrored cutout lands on the opposite x face THEN the engine SHALL mirror its outline left to right (u becomes 1 − u). _Verified by: `mirror-copies-alternate-faces` in core/shapes.test.ts_

## R4 Primitives and measure
1. The engine SHALL fit every primitive (box, cylinder, cone, sphere, wedge, pyramid, cutout) inside its solid's bounding box: every vertex of its low-poly mesh lies within center ± size / 2. _Verified by: `law-primitive-fits-its-box` in core/conformance/laws.ts; `measure-and-mesh-within-box` in core/shapes.test.ts_
2. WHEN a recipe quantity is computed THEN `measure()` SHALL use the primitive's real surface area or volume (formulas in design.md), and a box SHALL measure exactly as before. _Verified by: `measure-box-is-the-six-faces`, `measure-cylinder`, `measure-cone`, `measure-sphere`, `measure-wedge`, `measure-pyramid`, `measure-cutout` in core/shapes.test.ts; `recipe-quantity-from-solid` in core/model.test.ts_
3. `measure()` SHALL be positive and no larger than the bounding box's own area or volume. _Verified by: `law-measure-within-box` in core/conformance/laws.ts; `measure-and-mesh-within-box` in core/shapes.test.ts_
4. IF a cutout's outline has fewer than 3 points, a point outside 0..1, or no area THEN the engine SHALL treat the cutout as its box for measure and mesh. _Verified by: `measure-cutout` in core/shapes.test.ts_

## R5 Packs
1. The example pack SHALL model the birdhouse with a pyramid roof, cylinder posts and a cylinder perch on the body's front face. _Verified by: `npm run conformance -- example`_
2. The costume pack SHALL model a cone hat, a cutout cape on the back, a thin cylinder prop at the side, a bottom-anchored skirt and shoes, a sphere wig, and face paint and accessories on the front. _Verified by: `npm run conformance -- costume`; apps/closet-necromancer/src/costume-pack.test.ts_
3. The papercraft pack SHALL model a cylinder body, sphere head, cone horns, disc eyes on the front, legs underneath, mirrored arms and bat-wing cutouts on the sides and a cone tail on the back, and SHALL map engine primitives to its nets (cone and pyramid → pyramid, wedge → triprism, cylinder and sphere → hexprism, cutout → cutout, box → box) for parts with no drawn hint. _Verified by: `npm run conformance -- papercraft`; packs/papercraft/pack.test.ts and the geometry, nets and sheets tests_

## Not built
- A direction for a primitive: a cone always points along +axis, because `Solid` has no sign field. A tail cannot point backwards; the papercraft tail is an upright cone on the back.
- A hat brim in the costume pack: a hat is one part and one solid. A brim needs its own part (and category) in the reading.
- Wrapping a row of children that is wider than its parent's face (the row overhangs; the touch law accepts it when the row as a whole overlaps the face).
