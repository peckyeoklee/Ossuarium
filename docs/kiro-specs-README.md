# Kiro specs for the photo-to-plan skeleton (working name "Dissect")

Copy the `.kiro/` folder into the repo root. The name is a placeholder: Ossuary, Marrow and Autopsy are already used by Kiroween repos, so pick a free name before you publish.

## What's here
| Path | What it is |
| --- | --- |
| `.kiro/steering/product.md` | What we're building, the pipeline, both apps (always included) |
| `.kiro/steering/evidence.md` | No unsourced prices, "assumed" and "seeded" labels, no trademarks (always) |
| `.kiro/steering/tech.md` | Stack, units, folders, test commands (always) |
| `.kiro/steering/pack-contract.md` | Pack rules, included when editing `packs/**` |
| `.kiro/steering/new-pack.md` | Manual `/new-pack` recipe |
| `.kiro/specs/engine-core/` | Dissect, confirm, judge, source, solve, explain, sub-plans, assemble |
| `.kiro/specs/pack-contract/` | The `Pack` interface and the conformance suite |
| `.kiro/specs/closet-necromancer/` | App 1, costumes: body map, event deadline, kitchen sub-plans |
| `.kiro/specs/witchs-kitchen/` | App 2, food: pantry, servings, timeline, recipes served to app 1 |
| `.kiro/specs/sourcing-mcp/` | The MCP price server: seeded catalogue, optional eBay and Open Prices |
| `.kiro/settings/mcp.json` | Registers the sourcing server |
| `.kiro/HOOKS.md` | Five hooks to create with "Ask Kiro to create a hook" |
| `.kiro/POWER.md` | Optional power outline |
| `.kiro/CREW.md` | Optional Crew bonus repo plan |

## Build order (11 days)
1. engine-core tasks 1–3 (solver port; the round 8 prototype already passes 9 properties)
2. pack-contract tasks 1–4
3. sourcing-mcp tasks 1–3
4. witchs-kitchen tasks 1–2, 5 (kitchen first, because costumes call its recipes)
5. closet-necromancer tasks 1–7
6. engine-core tasks 4–10, hooks, then the blind tests and the real build
7. Power and Crew only if on schedule by 1 Dec

`HOOKS.md`, `POWER.md` and `CREW.md` are plans, not files Kiro reads. Delete them or move them to `docs/` once done.
