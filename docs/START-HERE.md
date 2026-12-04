# Start here

**Ossuarium turns a picture of something complex into a flat-pack instruction manual.** The engine is generic: domain knowledge lives in packs under `packs/<id>/`, and the apps sit on top.

![How the engine works: apps sit on the engine, a pack plugs into its steps](skeleton.svg)

## What is here

| Folder                    | What it is                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| `core/`                   | the engine: Read, Confirm, Model, Enumerate, Decide, Assemble, Instruct, Verdict                  |
| `packs/`                  | domain knowledge: `costume`, `papercraft`, and `example` (the birdhouse used by the library page) |
| `apps/site`               | the library page and live demo                                                                    |
| `apps/closet-necromancer` | costume photo to a flat-pack manual                                                               |
| `apps/paper-haunt`         | Paper Haunt: a drawn Halloween decoration to printable nets and fold-and-glue steps               |
| `ui/`                     | the shared design system (`.kiro/steering/design-system.md`)                                      |

## The specs

All in `.kiro/specs/`: `skeleton` (engine and pack contract), `instruct` (the manual), `shapes`, `ui` and `ui-design` (design system), one spec per app, and `sourcing-mcp`. Rules for the AI are in `.kiro/steering/` (start with `north-star.md`); hooks are in `.kiro/hooks/skeleton.json`, explained in `docs/HOOKS.md`.

## Run the checks

`npm ci`, then `npm run typecheck`, `npm run lint`, `npm test` and `npm run conformance` (or `npm run conformance -- <pack-id>`). `npm run build:site` builds the deployable site into `dist/`.

## Add a pack

Run `npm run new-pack <id>`, follow `.kiro/steering/new-pack.md`, then `npm run conformance -- <id>`. Do not edit `core/`. Plan on a day of work.

## Claims

Read `docs/HONESTY.md` before writing any number or claim.
