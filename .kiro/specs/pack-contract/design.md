# Design: pack-contract

## Interface (`core/pack.ts`, types in `core/types.ts`)
`core/types.ts` is the source of truth. The shape, in short:
```ts
type Skill = 1 | 2 | 3 | 4 | 5;

interface Part<A> { id; category; label; confidence; needsConfirmation; attrs: A }
interface Option<T extends string, P> {
  id; partId; tier: T; label; cost: number; minutes: number; skill: Skill;
  steps: string[]; payload: P;
}
interface Excluded<T, P> { option: Option<T, P>; reason: string }
interface Judged<T, P> { options: Option<T, P>[]; excluded: Excluded<T, P>[] }

interface Pack<T extends string, A, P, S> {
  id: string; name: string;
  tiers: Record<T, { label: string }>;
  taxonomy: Category<T>[];            // order = assembly order
  difficulty: readonly [Level, Level, Level, Level, Level];
  objective: { label: string; unit: string; format(n: number): string };
  judge(part: Part<A>, settings: S): Promise<Judged<T, P>>;
  verdict(plan: Plan<T, A, P>, settings: S): Verdict;
  theme: Theme;                       // layout: bodyMap | timeline | grid | sheets
  fixtures: Fixture<A, S>[];          // seeded: true
  subPlans?: Record<string, SubPlanRef>;
}
function definePack<T, A, P, S>(p: Pack<T, A, P, S>): Pack<T, A, P, S>; // validates, throws naming the field
```
`T` is the pack's tier ids, `A` its part attributes (what its adapter sees), `P` its option payload (a priced listing, a recipe, a paper net), `S` its settings (event date, servings, age band). Core never looks inside `A`, `P` or `S`.

The vision adapter is not a pack field. It belongs to the app's input (camera, upload, canvas), so each pack folder exports one next to the pack, implementing `VisionAdapter<Input, A>` from `core/vision.ts`.

## Folder layout
```
packs/<id>/
  index.ts        // export default definePack({...})
  taxonomy.ts
  difficulty.ts
  judge.ts        // options per part (calls sourcing for priced packs)
  verdict.ts
  theme.ts
  adapter.ts      // VisionAdapter for this app's input
  fixtures/       // seeded inputs (label "seeded" in UI)
```

## Conformance suite (`core/conformance/`)
- `conformance.test.ts` reads the pack id from the `PACK` env var (set by `npm run conformance -- <id>`), loads `packs/<id>`, and runs Requirement 3 (1–6) with `fast-check`.
- Part-list generator: picks 1–40 categories from the taxonomy, builds 2–4 options per part within allowed tiers, random cost/minutes/skill.
- Import rule (Requirement 2) is checked by a test that parses each pack file's imports.

## Layering
```
apps/<app>  ─► packs/<id>  ─► core (types, definePack, VisionAdapter only)
apps/<app>  ─► core (engine, UI-free hero helpers)
packs/a  ✕─►  packs/b        (only via subPlans references, resolved by core)
```

## Spatial contract (revision 3, engine-core Req 10)
```ts
type Told = "seen" | "stated" | "assumed";
interface Claim<V> { value: V; told: Told; confidence: number }

interface Region { x: number; y: number; w: number; h: number; turn: number } // 0..1 of the input, turn = long-axis angle (rad)
interface Placement {
  region: Region;
  parent: Claim<string | null>;            // part id; null = root
  side: Claim<string>;                     // one of pack.sides
  layer: number;                           // stacking: higher draws in front
  copies: Claim<{ n: number; mirror: boolean }>;
  twin: string | null;                     // drawn mirror partner, solved as one decision
}
interface Frame { view: Claim<string> }    // one of pack.views

interface DissectedPart<A> { id; category; label; confidence; attrs: A; place: Placement }
interface Dissection<A> { frame: Frame; parts: DissectedPart<A>[] }   // VisionAdapter.dissect returns this

interface Pack<T, A, P, S> {
  // existing fields, plus:
  views: readonly string[];
  sides: readonly string[];
  omitTier?: T;
  judge(part: Part<A>, settings: S, ctx: { frame: Frame; parent: Part<A> | null; children: Part<A>[]; parts: Part<A>[] }): Promise<Judged<T, P>>;
}
interface Category<T> { /* existing */ defaults?: { side?: string; copies?: { n: number; mirror: boolean }; layer?: number } }

interface Plan<T, A, P> { /* existing */ frame: Frame; joints: { childId: string; parentId: string; side: string }[]; lost: { partId: string; forced: boolean }[] }
```
Who owns what: core owns the shape, the tree check, confirm patches, twin and copies arithmetic in the solver input, parent-first step order, joints and the forced-loss rule. The pack owns the values: which views and sides exist, the category defaults, how strokes or pixels become regions and claims, and what a placement means physically (millimetres, depth, nets).

Details settled while building the engine (phase 1):
- A fixture is a dissection plus its settings: `interface Fixture<A, S> extends Dissection<A> { id; title; seeded; settings; minutes; skill; budget }`.
- An empty dissection is one tree with no parts. `checkTree` throws `TreeError { partId, problem }`, with `partId` null when the frame's view is the problem.
- Mirror twins pair their options by option id, so a pack names an option by what it is (`box`, `flat`), not by its part. An option only one twin has is listed as excluded, with the reason "not possible for <twin>, its mirror twin".
- `forced` means the part's options, after `judge` and twin pairing, are all in the omit tier. An option the user's skill rules out does not make a loss forced, because that is a setting the user chose.
- A category default enters with confidence 0.6, so it never asks on its own. The adapter lowers it when it should ask.
- `plan` returns `{ kind: "needsConfirmation", partIds, view }`, where `view` is true while the frame's view is below 0.6. `setView` and every place patch set the claim to `stated` with confidence 1.
- Patching a part's parent to none makes it the root and hangs the old root from it, since a second root is never legal.
- `judge` is re-run when the part, its parent, its children, the view or the settings change. A judge that reads other parts through `ctx.parts` is not re-run when they change.

## Materials and shopping (revision 5, engine-core Req 13)
```ts
type Unit = "sheet" | "m2" | "m" | "ml" | "g" | "piece";
interface Material { id: string; name: string; query: string; unit: Unit }
interface MaterialNeed { material: string; quantity: number }            // material id, in its unit

interface Pack<T, A, P, S> {
  // existing fields, plus:
  materials: Material[];
  recipe(option: Option<T, P>, solid: Solid3D, settings: S): MaterialNeed[]; // per way of making
  batch?(settings: S): number;                                            // e.g. class size, default 1
}

interface Sourcer { find(material: Material, country: string): Promise<Listing[]> } // injected by the app
// Listing is defined in .kiro/specs/sourcing-mcp/design.md

interface Plan<T, A, P> {
  // existing fields, plus:
  materials: { partId: string; anchor: Vec3; needs: MaterialNeed[] }[];  // anchor on the built solid
  shopping: { material: string; quantity: number }[];                    // summed × batch
}
```
Listings are attached by the app after `assemble` (or by `judge` for money packs, which cost options from them). The plan itself stays deterministic and testable without a network.
