# Design: reconstruct-core

## Stage map
```
picture ─┬─► aiReader(pack.reading, call)   ─► Dissection   (claims: seen, from "ai")
         ├─► pack reader (e.g. strokes)     ─► Dissection   (claims: seen/stated, from "strokes")
         └─► replay(hash)                   ─► Dissection   (labelled recorded)
fuse(readings[]) ─► Dissection ─► confirm ─► checkTree ─► reconstruct(d, pack.shapes, settings) ─► Model3D (target)
assemble(plan) ─► realise each chosen option ─► Model3D (built)
```

## Data shapes (additions to `core/types.ts`)
```ts
type Form = "box" | "cylinder" | "cone" | "prism" | "extrusion" | "card";
type Source = "ai" | "strokes" | "fixture" | "user" | string;      // reader id
interface Claim<V> { value: V; told: Told; confidence: number; from: Source }

interface Placement {                       // existing fields kept
  region: Region; parent: Claim<string | null>; side: Claim<string>;
  layer: number; copies: Claim<Copies>; twin: string | null;
  form: Claim<Form>;                        // new
  outline?: Vec2[];                         // new, 0..1 of region
}

interface ShapePrior {                      // pack.shapes[categoryId]
  form: Form;
  depth: number;                            // depth as a ratio of the region's short side, in mm after scaling
  axis: "long" | "up" | "away";             // how the solid's main axis is chosen
}

type Vec3 = { x: number; y: number; z: number };                    // mm, y up, z towards the viewer
interface Solid3D {
  id: string; partId: string; copy: number;
  form: Form; size: { w: number; h: number; d: number };
  profile?: Vec2[];                         // extrusion/card outline
  basis: { origin: Vec3; x: Vec3; y: Vec3; z: Vec3 };                // orthonormal
  joint: { parent: string; side: string; at: Vec3 } | null;
}
interface Model3D { units: "mm"; view: string; height: number; solids: Solid3D[] }
```

## Pack additions (`core/pack.ts`)
```ts
interface Pack<T, A, P, S> {
  shapes: Record<string, ShapePrior>;       // one per category
  reading: { instructions: string; categories: Record<string, string> }; // for the AI reader
  target(settings: S): { heightMm: number };
  realise(option: Option<T, P>, solid: Solid3D): Solid3D | null;      // null = left off
  cases: Case[];                            // ≥ 8 reconstruction cases
}
interface Case { id: string; title: string; reading: Dissection<unknown>; expect: CaseExpect }
```

## Reconstruction (pure, `core/reconstruct.ts`)
1. **Scale:** mm-per-unit = target height ÷ the union of all regions' height (whole picture, not one part).
2. **Root:** the root solid sits at the origin, its size from its region and prior depth.
3. **Children, parent-first:** size from region × scale, depth from prior. Side picks the parent face: `front`/`back` → z faces, `top`/`bottom` → y faces, `left`/`right` → x faces. The child's in-plane position is its drawn centre; its depth position puts its back face on the parent's face (`front`), its front face on the parent's back face (`back`), or centres it in depth (`top`, `bottom`, `left`, `right`) unless layer says otherwise.
4. **Axis:** `long` rotates the solid in the view plane to the region's `turn`; `away` points cones and prisms along the joint normal; `up` keeps y up.
5. **Copies:** in a front view, copy 2 mirrors across the parent's x mid-plane; in a side view, across its z mid-plane.
6. **Contact:** after placement, slide each child along its joint normal until it touches the parent (gap ≤ 2 mm, no centre inside).

## Fusion (pure, `core/fuse.ts`)
Match parts across readings by category and region IoU ≥ 0.5 (greedy by IoU, ties by part id). For each claim pick by `stated > seen > assumed`, then confidence, then reader order. Conflicting confident claims become confidence 0.5 (engine-core 11.4). The output is sorted by part id so fusion does not depend on input order.

## AI reader (`core/readers/ai.ts`)
- `aiReader(pack, call, { timeoutMs = 15000 })`. `call(request) → Promise<unknown>` is injected by the app (server side or dev proxy, holding `ANTHROPIC_API_KEY`).
- The request carries the image, the pack's instructions, and a JSON schema whose enums are the pack's categories, views, sides and forms.
- `parseReading(raw, pack)` is the only place model output becomes typed data.
- `replay(store)` returns recorded readings by image hash, labelled `recorded`.

## Proof (`core/conformance/reconstruct.*` and `evals/reconstruct/`)
- Requirement 4 laws run in conformance on every pack's cases and fixtures.
- The reader eval runs each reader and the fused reading on recorded readings, prints per-field accuracy, and writes contact sheets for the independent review.
- Papercraft's 16 existing drawings become its cases. Costume ships at least 8 reference-image cases with recorded AI readings.

## What moves where
- `packs/papercraft/preview.ts` placement logic is replaced by `core/reconstruct.ts`. The pack keeps nets (unfolding a `Solid3D`), sheet packing and its verdict.
- `apps/hero/mesh.ts` renders `Model3D` from core, not a papercraft type.
