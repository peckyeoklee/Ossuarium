# How the engine changed, and what Kiro did

Skeleton Key v1 is the old engine on `skeleton-papercraft` and `closet-necromancer`. v2 is the current engine on `integration`. This file says what changed between them and why, and which parts Kiro did. Every number here comes from git or a real run; the source is named next to it. Lines marked **TEAM:** need a teammate to fill in or confirm before this goes in the submission.

## In one paragraph

v1 solved for **two objectives at once, money and time**. It returned a Pareto frontier: every plan where you could not get cheaper without spending more hours. The user slid along it on a chart. That made the engine slow to reason about, hard to test and tied to time data that no pack could source honestly. v2 has **one objective (integer cents) and a per-part decision rule**: the cheapest option within your skill, ties to the lower skill, then the lower option id. `maxMakes` caps how many things you make yourself. The rule is simple enough that 11 numbered rules (a to k) and the model laws can be checked by property-based conformance tests on every pack.

## v1 → v2, side by side

| | v1 (Pareto engine) | v2 (Skeleton Key) |
| --- | --- | --- |
| Objective | cost **and** minutes, a Pareto frontier | cost only, integer cents |
| Choice | user picks a point on `FrontierChart` | engine decides per part; `maxMakes`, skill and budget are the controls |
| Solver | `core/solver.ts` (234 lines) + `subplan.ts` (50), 50 ms perf target | `core/decide.ts`: five deterministic passes (filter, cheapest, maxMakes, shared materials, budget) |
| No feasible plan | "closest plan" + suggestions | no infeasible state: `blocked` (names the lowest skill needed), `unpriced`, budget overage in cents |
| Missing price | option silently excluded | shown, never chosen while a priced one exists, "$X + N unpriced" |
| Prices | packs priced options in their own `judge` (could fetch) | injected `ctx.price` only; a pack never fetches; every price has source, URL, date, kind |
| Vision | `core/vision.ts` tied to one model | injected `Reader`; core holds no SDK or key (enforced by `imports.test.ts`); replayed fixtures are labelled |
| Shared materials | not modelled | recipes sum into whole pack purchases; `sharedSavings` reported |
| Pack contract | `tiers`, `taxonomy`, `difficulty`, `judge` with two signatures | one table: `options(part, ctx)`, `skillScale`, `shapes`, `samples`, `verdict`, optional `recipes` |
| Conformance | laws asserted Pareto and minutes | rules a–k, `maxMakes`, model laws (contact within 2 mm, height within 1 %, mirror symmetry) |
| Core size | 1,473 lines (non-test `.ts` under `core/`) | 1,328 lines; source: `wc -l` on `git ls-tree` of each branch |

Full file-by-file KEEP / REWRITE / DELETE: `.kiro/specs/skeleton/design.md`.

## Proof the engine is generic

**TEAM:** fill these from the port branches once they land. Paste output, not summaries.

- `git diff --stat cad397c -- core/` after the papercraft port: empty (cad397c is the integration point before the ports)
- Papercraft red-then-green: `docs/proof/papercraft-red-green.txt`. Shrinking the body's shape prior was accepted by `definePack` but turned conformance red (`1 failed | 16 passed`, "leg-1 does not touch its parent"). Restoring it turned it green (17 passed).
- `git diff --stat cad397c -- core/` after the costume port: empty
- All three packs (example, papercraft, costume): `npm run conformance -- <id>` gives `Tests 17 passed (17)` each; `npm test` gives 264 passed, 1 skipped (run 2026-12-03 on `integration`)
- `npm run conformance -- papercraft`: see `docs/proof/papercraft-conformance.txt`
- `npm run conformance -- costume`: see `docs/proof/costume-conformance.txt`
- Red-then-green on a deliberately broken pack: test `conformance catches a broken pack` (commit 185fefd); outputs _(paste)_

## Papercraft under v2 (from the port)

- **Objective.** v1: a "simplification points" score traded against estimated minutes on a frontier; the user picked by lesson length. v2: per part, the cheapest option within the age band. Faithfulness to the drawing lives in the pack (it only offers the fold that matches), and the engine decides make or buy.
- **Time.** v1: `estimatedMinutes` from cutting speed per age band; the verdict said "about N min". v2: none. The "pieces to cut and fold" slider (`maxMakes`) caps the work as a count.
- **Money.** v1: papercraft had no money at all. v2: integer-cent costs with seeded evidence; card is a shared recipe material bought once (`sharedSavings`); a missing price says "no price found".
- **Skipping.** v1: "skip" was an option the solver could choose silently to fit a lesson. v2: the engine never drops a part. It is chosen, blocked (naming the age band it needs), unpriced or waiting for confirmation; leaving a part off is the user's choice.
- **Nets.** v1: options carried the net as payload. v2: options are plain records; nets are built after the decision, only for the parts chosen to make. The net-unfolding code didn't change.
- **Known gap.** Core's `Part` has no slot for pack data, so the drawn-shape hint rides as an untyped extra field. Proposal: an optional `attrs` on `Part`, as a spec change.

## Closet Necromancer under v2 (from the port)

- **Choosing a plan.** v1: a cost-versus-minutes frontier with a budget slider picking a point; plans past `daysLeft × hoursPerDay × 60` were blocked. v2: per part, the cheapest option within the wearer's skill; deterministic, no time.
- **Limiting DIY.** v1: time was the only brake on making everything. v2: `maxMakes` caps recipes, dropping the ones that save the least first.
- **Material quantities.** v1: typed by hand per way ("felt-sheet qty 3"). v2: from the part's box in the low-poly model, scaled to the wearer's height (a test checks a taller wearer needs more cape fabric).
- **Money.** v1: the plan total used fractions of packs while the shopping list rounded up, so the two could disagree. v2: whole packs, each shared material counted once, `sharedSavings` reported; the total equals the shopping list.
- **Price honesty.** v1: placeholder prices with an empty `capturedAt`. v2: every price has source, URL, date and kind, enforced by `definePack` and conformance rule (h); a missing price says "no price found" and is never chosen. Seeded demo prices say "illustrative" in their source.
- **Budget.** v1: moved the frontier pick. v2: never changes a choice; it reports the overage and ranks the biggest costs. Budget 0 gives a free-only plan with the gap shown.
- **Live listings.** v1: read inside the pack's judge. v2: the app injects them as `ctx.price` keys; the pack never fetches.
- **Known gap.** Core's model lays all of a part's children in one row, so a second torso layer (a corset over a blouse) overhangs and fails the contact law. That sample was swapped out. "Wrap rows" is the one engine change worth making next.

## What Kiro did

### Specs: Kiro rewrote the plan before any engine code changed
On 2026-12-02 the Kiro agent made 18 commits (author `kiro-agent`, `git log --all --author=kiro-agent`). Among them:
- Imported the old spec tree, then **replaced engine-core, pack-contract and reconstruct-core with one skeleton spec** (8fb9eef): `.kiro/specs/skeleton/{requirements,design,tasks}.md`.
- **Found and resolved 18 contradictions** between the old specs. The table "Resolved contradictions" in `design.md` lists them. Examples: tie-break by duration vs by skill; pricing in `judge` via MCP vs an injected price; `ANTHROPIC_API_KEY` vs OpenRouter.
- Wrote the **KEEP / REWRITE / DELETE** table for every v1 core file, which marked the Pareto solver, sub-plans and the 50 ms target for deletion.
- Cut scope on purpose: removed the Witch's Kitchen spec (8d761d6) and `CREW.md` (e9418d7), trimmed the sourcing MCP spec (dc5d302).
- Added traceability: every requirement names its verifying test (2e218a5, cf53d06).

### Steering: rules every Kiro session follows
`.kiro/steering/` holds `product.md` (pipeline names, fit criteria, non-goals), `pack-contract.md`, `new-pack.md` (the `/new-pack` recipe), `evidence.md` (a price needs source, URL, date and kind) and `tech.md`. Kiro rewrote these for the skeleton (cd14cea). `docs/HONESTY.md` (f1cc99f) is the list of claims allowed in the README, UI and video.

### Hooks: the engine guards itself
`.kiro/hooks/skeleton.json`, explained in `.kiro/HOOKS.md`:
- saving a file under `packs/` runs conformance
- saving under `core/` or `packs/` has an agent update the task's Status line, ticking it only after its named test ran green
- `check` after each task; `typecheck` on stop
- `price-has-evidence`: after any sourcing tool call, an agent rejects prices without source, URL, currency, date and kind

The `core-laws` hook runs `npm run laws` (`vitest run core`).

### MCP: sourcing
`mcp/sourcing/` is an MCP server that both Kiro (at build time) and the app use to find listings. It returns seeded, live or search-link results, each with source and capture time. Registered in `.kiro/settings/mcp.json`. Tool: `find_listings(query, unit, country, max)`, with 8 tests that use no network. Set `SOURCING_LIVE=0` for seeded results and search links only. The visual-match tool from v1 (`find_matches` through OpenRouter) was dropped.

### Engine code
The v2 engine commits (06597a7 core, 94ece00 conformance, 185fefd tests, 4c99e04 example pack) are authored under a team member's name. **TEAM:** say honestly how much of this was written in Kiro (spec-driven tasks from `tasks.md`, vibe coding, or by hand), and keep any screenshots of Kiro sessions for the video.

## What v2 does not do (say this, don't hide it)
- `maxMakes` is a greedy pass, not an optimum (stated in `design.md`).
- No time dimension: the engine can't answer "can I finish by Friday".
- Prices in demos are seeded or replayed, not live, unless a listing shows its capture time.
