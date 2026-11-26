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
