# How Kiro was used

This answers the Devpost questions about Kiro. Every file named here is committed. Numbers come from outputs in `docs/proof/`.

## Which Kiro, and what it built

The project has 2 periods.

**Before the rework (up to 4 Dec, 00:29 EST, commit `9ffe19c`).** The first plan, the first steering files, `docs/KIRO-HANDOFF.md`, the first engine and the first apps were written with a mix of tools, including Claude Code. Our Kiro credits took a while to arrive, so some of the earlier work was done with Claude Code; commits with a `Co-Authored-By: Claude` line are from those sessions. The skeleton spec (`.kiro/specs/skeleton/`), the sourcing spec and server (`.kiro/specs/sourcing-mcp/`, `mcp/sourcing/`) and the hooks file date from this period.

**The rework (4 Dec, from commit `a0b157c` at 00:56 EST to `0d658ab` at 10:06 EST, then the Phase 3 sessions).** This ran in **Kiro CLI**. One conductor session read `.kiro/steering/north-star.md` and `docs/KIRO-HANDOFF.md`, then handed each workstream to a Kiro sub-agent. Sub-agents in the same phase ran in parallel, and each owned a disjoint set of files (the ownership table is in `north-star.md`):

| Phase | Workstream | Files it owned | Mode |
|---|---|---|---|
| 0 | Cleanup: cut 4 old apps | `apps/`, `package.json` | vibe |
| 1A | Engine: the Instruct step | `core/**`, `.kiro/specs/instruct/` | spec |
| 1B | Design system and `ManualView` | `ui/**`, `.kiro/specs/ui/` | spec |
| 1C | Shapes and anchored placement | `core/shapes.ts`, `core/model.ts`, `.kiro/specs/shapes/` | spec |
| 2A | Closet Necromancer | `apps/closet-necromancer/**`, `packs/costume/**`, `.kiro/specs/closet-manual/` | spec |
| 2B | Paper Haunt | `apps/paper-haunt/**`, `packs/papercraft/**`, `.kiro/specs/paper-haunt/` | spec |
| 2C | Library page | `apps/site/**`, `packs/example/**`, `scripts/new-pack.mjs`, `.kiro/specs/library-site/` | spec |
| 3A | Deploy and live reader | `api/`, `server/`, `scripts/build-site.mjs`, deploy config | vibe |
| 3B | Story and docs (this file) | `README.md`, `docs/**`, other steering | vibe |

The sub-agents were Kiro CLI's general task agents. No custom agent configuration is committed. Phase 2 is the genericity test: its commit, `0d658ab`, changed 154 files and none in `core/` (`git diff --stat 0d658ab~1 0d658ab -- core/` prints nothing; `docs/proof/check-4dec.txt`).

## Spec-driven development vs vibe coding

Both were used, chosen per job, and the handoff prompts in `docs/KIRO-HANDOFF.md` say which.

**Spec** for anything with rules another workstream would code against. There are 8 spec folders in `.kiro/specs/`, each with `requirements.md`, `design.md` and `tasks.md`:

- `skeleton/`: the engine, the pack contract (R8) and the 11 decision rules.
- `instruct/`: the 8th step, which turns a plan into a `Manual`.
- `shapes/`: 7 primitives and anchored placement.
- `ui/`: tokens, components, `ManualView`, print.
- `closet-manual/`, `paper-haunt/`, `library-site/`: the 3 front ends.
- `sourcing-mcp/`: the `find_listings` server.

Requirements are in EARS form ("WHEN … THEN the engine SHALL …"), and in 7 of the 8 specs each one ends with the test that verifies it, for example in `.kiro/specs/instruct/requirements.md`:

> The engine SHALL put every included part in exactly one step, numbered from 1 without gaps. Law 1. _Verified by: `manual-every-part-once` in core/conformance/laws.ts_

Each task in `tasks.md` names its test and a status line. A box is ticked only when that test ran green in the session that changed the code. Unticked boxes stay unticked with a reason, for example `.kiro/specs/paper-haunt/tasks.md` PH-9 (no screen-reader pass) and `.kiro/specs/skeleton/tasks.md` T-3.1 (`generators.ts` was never written).

**Vibe** for cleanup, deploy, docs and polish, where the work is judgement and the checks are screenshots and `npm run check`.

How they compared: the spec sessions could run in parallel because the contract was written down first. The `Manual` type and its 6 ordering laws went into `north-star.md` before any code, so the design system (1B) built `ManualView` against a hand-written fixture while the engine (1A) wrote `core/instruct.ts`. Both were committed in the same minute (`6746479` and `2e6c969`, 01:38 EST). The "Verified by" ids made the specs checkable: a task could not be called done without a test name, and in the Phase 3 docs session 22 boxes were ticked only after their named tests (or, for `.kiro/specs/closet-manual/tasks.md` CM-7, a file check and `npm run check`) were re-run green. Vibe sessions were faster to start, and the polish pass in each app suited a loop of screenshot, look and fix better than a spec. Files not tied to a spec drifted: the pre-rework docs and 2 steering files still described 7 steps until the docs session fixed them.

## Steering

`.kiro/steering/` holds 8 files. 5 are `inclusion: always`, so every session and sub-agent loaded them:

- `north-star.md`: the story, the 8-step pipeline, the `Manual` and shapes contracts, the design rules, who owns which files, and what "done" means. It overrides older files.
- `design-quality.md`: the tells of a machine-made interface (gradients, emoji icons, a label above every heading, copy words like "Unlock" or "Seamless") and what to do instead. The app sessions checked their own screenshots against it.
- `evidence.md`: every price carries cents, currency, source, URL, capture date and kind; below 0.6 confidence waits for the user; no number in the docs without committed output.
- `tech.md` and `product.md`: stack, folders, money in integer cents, the decision rule, the pack contract summary, and what is out of scope.

The other 3 load on demand: `pack-contract.md` (`inclusion: fileMatch`, `packs/**`) loads when a file in a pack is touched; `new-pack.md` and `reconstruct-eval.md` are manual slash commands.

What made the biggest difference: the ownership table and the "done means" section in `north-star.md`. Parallel agents left each other's files alone, and every one finished with the same 4 commands.

## Agent hooks

`.kiro/hooks/skeleton.json` defines 6 hooks:

| Hook | Trigger | Fires on | Action |
|---|---|---|---|
| `core-laws` | `PostFileSave` | any `core/**/*.ts` | runs `npm run laws` (`vitest run core`) |
| `pack-conformance` | `PostFileSave` | any file in `packs/<id>/` | runs `npm run conformance` for every pack |
| `spec-sync` | `PostFileSave` | any `.ts` in `core/` or `packs/` | asks the agent to update the matching task's Status line in `.kiro/specs/skeleton/tasks.md`, and to tick it only if its named test is green in this session |
| `check-after-task` | `PostTaskExec` | after a spec task runs | runs `npm run check` |
| `typecheck-on-stop` | `Stop` | when the agent stops | runs `npm run typecheck` |
| `price-has-evidence` | `PostToolUse` | the `sourcing` MCP tool | asks the agent to reject a price without source, URL, currency, date and kind, and never to estimate one |

During the rework, `core-laws`, `pack-conformance` and `spec-sync` fired on the agents' saves in `core/` and `packs/`, so an engine or pack change was checked against the laws straight away and the task status lines were kept up to date. The status lines in `.kiro/specs/*/tasks.md` name the session and command that turned each task green. `price-has-evidence` only matters when the sourcing tool is called from a Kiro chat; the apps never call it. More detail on trigger ids and which Kiro surfaces run them is in `docs/HOOKS.md`.

## MCP

`mcp/sourcing/server.ts` is an MCP server over stdio with 1 tool, `find_listings`. Given a query, a unit and a shipping country, it returns priced listings first, then store search links with no price. Each listing has a kind: `live` (from the Shopify Global Catalog, quoted for at most 10 minutes), `seeded` (written by hand, with its date) or `search`. It never returns an estimated price.

It is registered in `.kiro/settings/mcp.json`:

```json
{ "mcpServers": { "sourcing": { "command": "npx", "args": ["--yes", "tsx", "mcp/sourcing/server.ts"] } } }
```

In this session, `npx vitest run mcp/sourcing` passed 8 of 8 tests (including `sourcing-evidence` and `is registered in .kiro/settings/mcp.json`), and the server answered `initialize`, `tools/list` and a `find_listings` call over stdio with `SOURCING_LIVE=0`. A call from a Kiro chat has not been recorded, so `.kiro/specs/sourcing-mcp/tasks.md` task 4 stays unticked. The engine and the apps never call the server: apps hand prices to the engine as `ctx.price`, and all the prices on screen are seeded. The server was written before the rework.

## Property-based testing

The pack conformance suite is the main use. `core/conformance/laws.ts` defines 27 laws that any pack must pass. `npm run conformance` runs them for every pack in `packs/`, and `npm run conformance -- <id>` for one. 10 of them are fast-check properties with a fixed seed: the 6 manual-ordering laws generate random confirmations and settings (60 cases each), and the 4 placement laws swap random shapes into a sample (80 cases each). The rest check every sample under a grid of 60 settings (skill 1 to 5, 4 make caps, 3 budgets). The laws cover:

- the decision rules a to k and the make cap (for example `rule-c-cheapest-then-skill-then-id`, `rule-j-zero-budget-free-only`),
- money in integer cents and price evidence (`rule-h-price-has-evidence`),
- placement (`law-touches-parent-no-centre-inside`, `law-side-anchor-touches-face`, `law-mirror-copies-symmetric`, `law-primitive-fits-its-box`),
- the manual (`manual-every-part-once`, `manual-parent-before-child`, `manual-held-back-left-out`, `manual-deterministic`).

On 4 Dec each of the 3 packs passed 28 of 28 tests (27 laws plus a sample check), in `docs/proof/conformance-4dec.txt`. `core/conformance/laws.test.ts` checks that the laws go red on deliberately broken packs, and an earlier red-then-green run on the papercraft pack is in `docs/proof/papercraft-red-green.txt`. fast-check is also used in `core/model.test.ts`, `core/shapes.test.ts`, `core/instruct.test.ts` and the papercraft geometry, nets and sheets tests. The library page lists the laws in its Conformance section (`apps/site/src/sections/Conformance.tsx`).

## Sub-agents and parallel work

The conductor session split the rework into the phases above and delegated each workstream to a sub-agent, running the ones in the same phase at the same time: 1A and 1B; then 1C on its own after the Phase 0 cleanup; then 2A, 2B and 2C; then 3A and 3B. Three things kept parallel agents from colliding:

1. The file ownership table in `north-star.md`, repeated in each prompt ("files you own", "don't touch").
2. Contracts written before code: the `Manual` type and the `Shape` fields are in `north-star.md`, so each side could build and test against a fixture.
3. A shared definition of done: `typecheck`, `lint`, `test` and `conformance` green, and ticks only with a green test.

When the owner sent a message mid-run ("use the app, polish it, remove what looks machine-made"), each running sub-agent applied it inside its own files and reported back what it left for others.

## Powers

Not used. `docs/POWER.md` is an outline of a possible `packsmith` power for the `/new-pack` steps. No power directory exists, so none is claimed.

## What was not built in Kiro

- The first plan, the first versions of `north-star.md` and the other steering files, `docs/KIRO-HANDOFF.md`, the pre-rework engine and the pre-rework apps: a mix of tools including Claude Code, because our Kiro credits took a while to arrive. Commits with a `Co-Authored-By: Claude` line were made in Claude Code.
- `mcp/sourcing/` and the hooks file: written before the rework.
- Sample photos: from Wikimedia Commons under Creative Commons licences, credited in Closet Necromancer.
- Seeded prices: written by hand for the demo.
