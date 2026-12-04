# Design: shapes (real primitives and anchored placement)

Requirements: `requirements.md`. Code: `core/shapes.ts` (pure geometry, the anchor table, helpers), `core/model.ts` (placement, at most 120 lines), `measure()` in `core/pack.ts`, the four laws in `core/conformance/laws.ts`. `core/index.ts` exports `ANCHORS`, `PRIMITIVES`, `primitiveArea`, `primitiveVolume`, `primitiveMesh`, `placeAt`, `validOutline` and `shapeOf` so apps and `ui/` can draw the same primitives.

## Axes
x to the right, y up, z towards the viewer (front). A solid's `center` and `size` are its bounding box in mm. Every primitive is fitted inside that box, so the existing box laws (touch, no centre inside, height) still apply.

## Anchor table
`at` = [u, v], each -1..1, runs along the two in-plane axes below. Siblings without `at` line up along u. Copies line up along z on top and bottom (the layout from before anchors), and along u on side faces.

| anchor | face normal | in-plane axes for `at` (u, v) | opposite (mirror) |
|---|---|---|---|
| top | +y | x, z | bottom |
| bottom | −y | x, z | top |
| left | −x | z, y | right |
| right | +x | z, y | left |
| front | +z | x, y | back |
| back | −z | x, y | front |

Placement of one child group (all copies of one part) on parent region R (centre c, size s):
- normal axis n, sign σ: centre[n] = c[n] + σ (s[n] / 2 + size[n] / 2), so the gap is exactly 0.
- with `at`: centre[a] = c[a] + clamp(at · s[a] / 2, −r, r) for a in (u, v), where r = |s[a] / 2 − g[a] / 2| and g is the group's extent. When the group fits, r keeps it inside the face. When it is larger, the same r keeps it covering the face, so `at` = −1 puts its top edge flush with the face's top edge (a cape hanging from the shoulders).
- without `at`: the face's row starts at c[u] − (sum of the row's g[u]) / 2 and each group takes g[u]. The v coordinate is c[v].
- copy i: slot k = i (or ⌊i / 2⌋ with mirror), offset (k − (m − 1) / 2) · size[along], where m is the copies per face (⌈copies / 2⌉ with mirror). With mirror, odd copies use −σ. In-plane coordinates do not change under that reflection, so each pair is symmetric about c[n].
- placed face: when the anchor equals the parent's face that touches the grandparent (the opposite of the parent's own placed face), the child goes on the opposite face. Parts on the ground (the root row) and mirrored parents have no glued face.
- mirrored siblings: side-anchored parts with `mirror`, in one row and of one category, alternate faces in row order, so two drawn wings land left and right.
- a cutout on the far x face gets its outline mirrored (u → 1 − u).
- the children of a part attach to the bounding box of all of its copies.

Scaling: mm per unit = heightMm / (top − bottom) over every solid, then y is shifted by −bottom so the model stands on y = 0. Before anchors, bottom was always 0, so existing models do not change.

## Primitive formulas
Size (w, h, d). For axis primitives, L is the size along `axis` (default y), and P, Q are the two other sizes in x, y, z order. a = P / 2, b = Q / 2.

| kind | inside the box | area | volume |
|---|---|---|---|
| box | the box | 2(wh + hd + wd) | whd |
| cylinder | elliptical cylinder along the axis | 2πab + Ramanujan perimeter(a, b) · L | πabL (= π/4 · whd) |
| cone | elliptical base on the −axis face, apex at the centre of the +axis face | πab + lateral area (720-triangle fan; matches πr(r + s) for a circle to 3 decimals in the test) | πabL / 3 |
| sphere | ellipsoid with semi-axes w/2, h/2, d/2 | Knud Thomsen: 4π((aᵖbᵖ + aᵖcᵖ + bᵖcᵖ) / 3)^(1/p), p = 1.6075 (exact for a sphere) | (4/3)π · abc |
| wedge | right triangular prism: legs along the axis (L) and P, extruded along Q | LP + Q(L + P + √(L² + P²)) | LPQ / 2 |
| pyramid | rectangular base P × Q on the −axis face, apex at the centre of the +axis face | PQ + P√(L² + (Q/2)²) + Q√(L² + (P/2)²) | PQL / 3 |
| cutout | outline (u right, v down from the top edge, both 0..1 of w × h) extruded along z by d | min(box area, 2·A + perimeter · d) | min(box volume, A · d) |

A is the shoelace area of the outline scaled to w × h. An outline with fewer than 3 points, a point outside 0..1, or zero area falls back to the box (measure and mesh).

`primitiveMesh(solid)` gives the low-poly mesh the containment law samples and a renderer can draw: cylinder and cone with 12 segments, sphere 8 × 6, wedge 6 vertices, pyramid 5, cutout the outline twice.

## Laws (`core/conformance/laws.ts`)
Each shape law first checks every sample's own model, then runs as a fast-check property (80 runs, fixed seed) where one part of a random sample takes a random primitive, size, axis, outline, anchor, `at`, mirror and copy count from 1 to 4.

| law id | checks |
|---|---|
| `law-primitive-fits-its-box` | every mesh vertex within center ± size / 2 |
| `law-measure-within-box` | 0 < measure ≤ the box's own area and volume |
| `law-mirror-copies-symmetric` | copies 2k and 2k + 1 of a mirrored side part: reflected across the parent region's centre along the normal, other axes equal within 1 mm, same size |
| `law-side-anchor-touches-face` | each copy's near face within 2 mm of the parent region's placed face, and the part (or its row) overlaps the face in-plane within 2 mm |

`law-height-and-mirror` now measures top − bottom and also checks the model stands on y = 0. `law-translation-scale-invariance` keeps every shape field when it scales the priors.

## Decisions
- Primitive geometry lives in `core/shapes.ts`, not in `core/model.ts`, so the model stays within its 120-line budget (it is at 112 lines).
- `at` is clamped instead of rejected, so a reader's rough position never breaks the model.
- The glued-face flip was added because a cape hangs on the back and a recorded vampire reading puts cuffs on its jacket. Anchored "front", the cuffs would sit inside the shirt.
- Two drawn wings are two parts with one copy each (papercraft readings never give copies 2 in a front view), so mirror applies to same-category siblings as well as copies.
- Cutouts cap area at the box area: a jagged outline can have side walls longer than the box's, but the material comes from a sheet the size of the box.
- Cone lateral area is integrated numerically because an elliptical cone has no closed form; the result is deterministic.
- Papercraft keeps its drawn hints (`faithfulShape`). Only a part with no hint (typed in by hand) takes its net from the prior's primitive (`netForPrimitive`, `NET_FOR` in `packs/papercraft/taxonomy.ts`). Packs may import only `core/types`, so the table maps the `Primitive` type and does not import `core/shapes.ts`.
- A primitive has no direction: there is no sign field on `Solid` in `core/types.ts`, so a cone points along +axis.
