# Design: skeleton

Pipeline (eight steps): Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict. Instruct is designed in `.kiro/specs/instruct/design.md`. Existing code is read from code branch 1 (see Code locations): `git show <code branch 1>:core/<file>`. Run status per task is in `tasks.md`.

## Code locations
| Name | Branch | Holds |
|---|---|---|
| code branch 1 | `origin/skeleton-papercraft` | engine core code, from which the keep/rewrite/delete table is read |
| code branch 2 | `origin/closet-necromancer` | adds the sourcing server and the reader module |

## Pipeline data shapes
```ts
type Skill = 1 | 2 | 3 | 4 | 5;
type PriceKind = "live" | "seeded" | "replayed";

interface Part { id: string; category: string; label: string; confidence: number; // 0..1
  parent: string | null; copies: number; shape: Shape | null; needsConfirm: boolean }
interface Price { cents: number; currency: string; source: string; url: string; capturedAt: string; kind: PriceKind }
interface Option { id: string; partId: string; kind: "purchase" | "recipe" | "free"; tier: string;
  skill: Skill; cost: number | null;           // integer cents, null = unpriced
  price?: Price; covers?: string[]; materials?: MaterialNeed[] }
interface Excluded { option: Option; reason: string }     // "needs skill 4", "no price found"
interface Settings { skill: Skill; heightMm: number; budget?: number; maxMakes?: number; own?: string[] } // own = declared part ids
type PartResult =
  | { partId: string; status: "chosen"; option: Option; excluded: Excluded[] }
  | { partId: string; status: "blocked"; lowestSkillNeeded: Skill; excluded: Excluded[] }
  | { partId: string; status: "unpriced"; excluded: Excluded[] }
  | { partId: string; status: "needsConfirm" };
interface Plan { parts: PartResult[]; shopping: ShoppingLine[]; totalCents: number; unpriced: number;
  sharedSavings: number; overage?: number; gap?: number; ranked?: string[]; links: Link[];
  model: Model | "model unavailable"; readerLabel?: "replayed"; manual: Manual; verdict: string }
// Manual, ManualStep, BoxLine, GetHow: core/types.ts and .kiro/specs/instruct/design.md
```
`Reader = (picture: unknown) => Promise<{ parts: Part[]; label?: "replayed" }>` is injected by the app. A fixture or replay reader gives deterministic tests and demos.

## Pack contract (the only listing)
| Field | Required | Notes |
| --- | --- | --- |
| `id`, `name` | yes | |
| `categories` | yes | each with its allowed kinds |
| `shapes` | yes | category to shape prior; default box |
| `skillScale` | yes | 5 levels, each with a label and an example |
| `options(part, ctx)` | yes | the one signature; `ctx = { price, settings, parent, children, solid }`, `ctx.price` is injected |
| `objective` | yes | default integer cents, lower is better; pack may override unit, format, comparison |
| `verdict(plan)` | yes | one-line answer |
| `samples` | yes | seeded inputs, no budget required |
| `theme` | no | core default |
| `judge` | no | default: hide options above user skill, exclude null prices |
| `reader` | no | default: confirm-all manual |
| `recipes` | only if any option has kind `recipe` | quantity from the part's solid |
| `links` | no | default: plain search links, no price |
| `realise` | no | overrides the default box |
| `subPlans` | no | typed stub, designed not built |
| `instruct(part, chosen, ctx)` | no | step wording for the manual; default: generic titles and text (`.kiro/specs/instruct/design.md`) |

Rules: a pack imports nothing from another pack; from core it imports only types, `definePack` and the reader interface; it never modifies core (propose a contract change instead). `definePack` validates and throws naming the field, and rejects any priced option without source and date.

Folder: `packs/<id>/{index.ts, categories.ts, shapes.ts, skill.ts, options.ts, verdict.ts, samples/}`.

## core/model.ts (budget: at most 120 lines)
Written fresh. Moving an existing pack's placement code into core was rejected: only about 60 lines of it are generic.
```ts
export function buildModel(parts: Part[], priors: Shapes, s: { heightMm: number } // Settings.heightMm): Model;
```
1. `checkTree(parts)`: exactly one root, every parent exists, no cycle; the error names the part (about 15 lines).
2. Scale: mm per unit = target height divided by the whole tree's extent.
3. Place parent-first: root at origin; each child's size from its prior (default box), set against its parent's face.
4. Copies: copy 2 mirrors across the parent's mid-plane.
5. Contact: slide a child along its joint normal until it touches the parent within 2 mm.
6. `shape: null` parts get no solid (glue, finish).
Laws (conformance, in `core/conformance/laws.ts`): every part copy has one solid; every non-root solid touches its parent within 2 mm; no centre inside another solid; height within 1% of target; mirror copies symmetric within 1 mm; translation and scale invariance; tree check. Dropped from the old picture-to-model laws: long-axis within 15 degrees and projection IoU 0.8 (they need outlines and axis rules, not in the skeleton).
Shapes and placement (R13): the primitives, the anchor table and the placement maths are in `.kiro/specs/shapes/design.md`. The geometry lives in `core/shapes.ts` so `core/model.ts` stays within budget; children sit flush on their anchor face (default top, which keeps the layout above), and the height is the full vertical extent with the model standing on y = 0.
`shape: null` and `covers` are in scope but low confidence: they are the first things to cut at the freeze.

## Decision passes (`core/decide.ts`, replaces `solver.ts`)
1. Filter: per part, drop options above the user's skill into `excluded` (rule d); if none are left, `blocked` with `lowestSkillNeeded` (rule e). If budget is 0, keep only `free` (rule j).
2. Cheapest per part: pick the best objective among priced options; tie by lower skill, then lower option id (rule c). Null-cost options are shown, not chosen while a priced one exists (rule g); a part with only null prices is `unpriced`. `own` costs 0 only for parts in `settings.own` (rule f).
3. maxMakes: if set and the count of `recipe` selections (a `covers` group counts once) exceeds it, keep the recipes with the greatest cents saved against each part's next-cheapest option, ties in the deterministic order; the rest fall back to their next-cheapest option.
4. Shared materials: sum recipe materials across the kept recipes into real pack purchases; `sharedSavings` = sum of per-part cost minus list cost (rule i). Shared materials change cost only, never the maxMakes count.
5. Budget: overage in cents and parts ranked by cost contribution (rule k); with budget 0, the cents gap for parts that cannot be free.

Passes 3 and 4 interact: choosing which recipes to keep uses per-part savings, then pass 4 reprices with sharing. This is a greedy order, not an optimum. Say so in the code comment and in the docs.

## KEEP / REWRITE / DELETE (from code branch 1)
| File | Lines | Decision | Why |
| --- | --- | --- | --- |
| `core/types.ts` | 151 | REWRITE | drop any duration field, `SolverOption/Part`, `FrontierPoint`, frontier `Result`; add `kind`, null cost, `Price`, `covers`, `Settings`, `PartResult` |
| `core/pack.ts` | 123 | REWRITE | one contract table above; `options(part, ctx)`, `skillScale`, `shapes`, `samples`; drop `tiers`, `taxonomy`, `difficulty`, `judge` as required, `Fixture.budget/skill` and any duration |
| `core/solver.ts` | 234 | DELETE | replaced by `core/decide.ts` |
| `core/engine.ts` | 189 | REWRITE | keep the session shape and the changed-parts re-run; remove frontier and `pick` |
| `core/assemble.ts` | 128 | REWRITE | keep step ordering and `Joint`; add shopping list, `sharedSavings`, links; remove duration totals |
| `core/subplan.ts` | 50 | DELETE | sub-plans cut; keep a typed `subPlans?` field in `pack.ts` |
| `core/vision.ts` | 134 | REWRITE | becomes the injected reader plus replay; keep the timeout wrapper and the seeded label |
| `core/model.ts` | none | NEW | at most 120 lines |
| `core/conformance/laws.ts` | 205 | REWRITE | verified: laws 5.1 to 5.8 and the frontier law assert Pareto and `closest`; replace with rules a to k, maxMakes and the model laws |
| `core/conformance/suite.ts` | 153 | REWRITE | keep the shape; replace 3.2 (2 to 4 options), 3.6 (duration share); keep tree and ordering checks |
| `core/conformance/generators.ts` | 75 | REWRITE | generate priced/null/own/recipe options and `covers`, not durations |
| `core/conformance/imports.ts`, `imports.test.ts` | 31, 49 | KEEP | pack import rule is unchanged; add no-SDK check |
| `core/conformance/conformance.test.ts`, `example.test.ts` | 12, 4 | KEEP | thin runners |
| `core/conformance/__fixtures__/example-pack.ts` | 135 | REWRITE | must match the new contract |
| `core/engine.test.ts` | 523 | REWRITE | keep session and confirm tests; replace solver and frontier cases |
| `core/pack.test.ts` | 67 | REWRITE | new required and optional fields |
| `core/solver.test.ts` | 189 | DELETE | |
| `core/solver.perf.test.ts` | 44 | DELETE | the 50 ms Pareto target no longer applies |
| `core/subplan.test.ts` | 148 | DELETE | |
| `core/vision.test.ts` | 201 | REWRITE | reader, replay label, timeout |
| `apps/hero/FrontierChart.tsx` | | DELETE | the frontier is gone; a maxMakes slider replaces the budget sweep view |
| `apps/hero/ExplainPanel.tsx`, `MeshView.tsx`, `mesh.ts`, tests | | KEEP (app level) | not touched by the skeleton work; revisit when apps return |
Not in the table because they are not core: `packs/*` and `apps/*` are pack and app code and are out of scope here. Files for picture-to-model and for merging several readers do not exist on either branch; `core/readers/ai.ts` exists only on code branch 2.

## Resolved contradictions
| # | Old spec (file) | Conflict | Now |
| --- | --- | --- | --- |
| 1 | engine-core 3.1 vs pack-contract 3.2 | 2 to 4 options "returned" vs "in total (available plus excluded)" | No count rule; at least one option per part in total. Assumption (no source document): a part with no option at all is a pack error, so the pack must return at least one option per part, and `definePack` or conformance reports it. |
| 2 | engine-core 5.5 | tie-break by shortest duration | lower skill, then lower option id (rule c) |
| 3 | engine-core 5.6 | "closest plan" plus `suggestions` | no infeasible state: `blocked`, `unpriced`, overage (rules e, g, k) |
| 4 | engine-core 7.1, pack-contract R4 | sub-plan solved "against a leftover budget", circular | cut; typed stub only |
| 5 | pack-contract R1, design rev 3 to 5, reconstruct-core design | Pack listed three times, `judge` with two signatures | one table, one `options(part, ctx)` |
| 6 | pack-contract `Fixture` | fixtures required `budget`, `skill`, a duration | `samples`; budget optional |
| 7 | engine-core R4 and task 6 vs R13.5 | pricing in the pack's `judge` via MCP vs cost from a `Sourcer` | injected `ctx.price` only |
| 8 | reconstruct-core design vs sourcing-mcp tasks | `ANTHROPIC_API_KEY` vs OpenRouter | one generic reader key, read only by a server-side proxy or eval; `OPENROUTER_API_KEY` is the template used |
| 9 | engine-core 4.2 | no price: excluded, never solved over | shown, not chosen while priced exists, "$X + N unpriced" (rule g) |
| 10 | engine-core 3.3 | `own` tier added by the pack's `judge` | `own` cost 0 only when the user declares it (rule f) |
| 11 | engine-core 10.8 | omit tier and `forced` loss | removed; `blocked` replaces it |
| 12 | engine-core 10.6 | mirror twins solved as one decision | `covers` and copies, in scope, low confidence |
| 13 | engine-core 9.3 | no verdict when infeasible | verdict always called; empty plan says nothing found |
| 14 | engine-core 5.9 | 40 parts by 4 options under 50 ms | dropped with the Pareto solver |
| 15 | engine-core 11, reconstruct-core R3 | multi-reader fusion | one injected reader; fusion in `## Not built` |
| 16 | reconstruct-core R4.5, R4.6, R6.2 | axis within 15 degrees, IoU 0.8, accuracy 90% | dropped; numbers only from real output (honest claims) |
| 17 | sourcing-mcp tasks 4 and 8 | ticked `[x]` | unticked, code on code branch 2 |
| 18 | engine-core 8.2 | JSON and print export | later, app level |
