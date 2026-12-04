# Devpost submission

## Project name
Ossuarium

## Tagline
Turn a picture of something complex into a flat-pack instruction manual.

## Category
**Skeleton Crew.** The skeleton is a lean, generic engine plus a design system and a pack contract. 2 different apps are built from it.

Why it fits:
- **The skeleton** is `core/` (the 8-step engine, framework-free TypeScript), `ui/` (tokens and components, including the printable `ManualView`) and the pack contract (`definePack` in `core/pack.ts`, checked by 27 conformance laws). It holds no costume or paper knowledge.
- **App 1, Closet Necromancer** (`apps/closet-necromancer` + `packs/costume`): a costume photo becomes a manual of what you own, what to buy and what to make, in the order you put it on.
- **App 2, Paper Haunt** (`apps/paper-haunt` + `packs/papercraft`): a Halloween paper decoration becomes printable cut-out patterns and fold-and-glue steps.
- **The proof it is generic**: the commit that built both apps and the library page (`0d658ab`) changed 154 files and none in `core/`. `git diff --stat 0d658ab~1 0d658ab -- core/` prints nothing. Each pack passes the same 28 conformance tests. Output in `docs/proof/`.
- **A 3rd user**: the library page (`apps/site`) runs the engine on a 3rd pack, a birdhouse, and `npm run new-pack <id>` starts a 4th from it.

## Links
- Library page: https://peckyeoklee.github.io/Ossuarium/
- Closet Necromancer: https://peckyeoklee.github.io/Ossuarium/costume/
- Paper Haunt: https://peckyeoklee.github.io/Ossuarium/decor/
- Code: https://github.com/peckyeoklee/Ossuarium

## Inspiration
Every Halloween someone sees a costume or a paper bat and asks "how would I actually make that?" The answer is usually a long video or a forum thread. A flat-pack manual answers it better: a list of what is in the box, then numbered drawings of one part going on at a time. We wanted a machine that writes that manual from a picture, for anything made of parts.

## What it does
You pick a picture. Ossuarium reads it into parts, asks you about the parts it is unsure of, and asks your skill level and budget. Then it writes a manual:

- **In the box**: every part, and whether you own it, buy it (with a price and where the price came from) or make it.
- **Steps**: root first, then each part after the part it attaches to, each with a line drawing of the new part going on.

It prints on white A4 pages. Paper Haunt adds the cut-out nets at 100% scale, so you can print, cut, fold and glue.

## Who it's for
- People who want to make a costume or a decoration and need a plan, not inspiration.
- Parents and teachers making paper decorations with children (Paper Haunt has age and height settings).
- Developers who want a "picture to buildable plan" app in another domain: they write a pack, not an engine.

## How we built it
- **Engine**: TypeScript in `core/`, no framework and no model SDK. The steps are Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict. The reader is injected, so the samples replay a recorded reading and need no key. Money is integer cents. The decision is per part: the cheapest option within your skill, budget and make cap, with fixed tie-breaks.
- **Shapes**: 7 low-poly primitives (box, cylinder, cone, sphere, wedge, pyramid, cutout), each part anchored to a face of its parent. `ui/iso.ts` draws them as black line art.
- **Packs**: domain knowledge only, checked by `npm run conformance`. fast-check generates cases for the manual and placement laws.
- **Front ends**: Vite and React on a shared design system in `ui/`, with one accent per app.
- **Kiro**: the rework ran in Kiro CLI as 1 conductor session and parallel sub-agents, each owning its own files, with always-on steering, 1 spec per feature with a named test for every requirement, and hooks that run the laws on every save in `core/` or `packs/`. The MCP server `mcp/sourcing` (`find_listings`) is registered for Kiro. Full write-up: `docs/KIRO-WRITEUP.md`. The first plan and pre-rework code were written with a mix of tools, including Claude Code, because our Kiro credits took a while to arrive; commits with a `Co-Authored-By: Claude` line are from those sessions.

## Challenges
- **Boxes look like robots.** The first manuals stacked boxes, so a witch and a birdhouse looked the same. We added real primitives and anchored placement (`.kiro/specs/shapes/`): a hat is a cone on a disc, and bat wings stick out of the sides. New laws check that each side-anchored part touches its parent's face and that mirrored copies are symmetric.
- **Keeping the engine generic under deadline.** Every domain wish ("hat brims", "fold the ears first") had to become pack data or an optional hook, never a change in `core/`. The `instruct` hook lets a pack word its own steps.
- **Honest prices.** Every price carries a source, URL, date and kind, and `definePack` rejects one without them. All demo prices are seeded, and the screen keeps that detail in a small ⓘ next to the price.
- **Parallel agents in one repo.** Sub-agents ran at the same time in the same worktree. A file-ownership table in the steering kept them apart.

## Accomplishments we're proud of
- Both apps and the library page were built with no change to `core/`.
- The manuals read like real flat-pack manuals: numbered line drawings, "×2" callouts, earlier parts in grey.
- Paper Haunt's nets print at scale and fold into the model shown on screen.
- On 4 Dec, `npm run check` passed 460 tests (1 skipped), and each of the 3 packs passed 28 of 28 conformance tests (`docs/proof/`).

## What we learned
- Write the contract before the code. The `Manual` type and its laws in `.kiro/steering/north-star.md` let the engine and the design system be built at the same time.
- A requirement with a test id is easier to finish than one without. Ticks without a green test are not allowed in this repo, and the unticked boxes are an honest to-do list.
- Design steering helps. A written list of what makes a screen look machine-made (`.kiro/steering/design-quality.md`) gave every agent the same checklist for its screenshots.

## What's next
- Read your own photo on the hosted site (the reader endpoint is in `api/` and `server/`; see `docs/DEPLOY.md`).
- Shop listings from `mcp/sourcing` in the apps, labelled live with their capture time.
- More packs: yard props, cardboard furniture, model kits. Each is about a day of work.
- A screen-reader pass (`.kiro/specs/paper-haunt/tasks.md` PH-9 is still open).

## Built with
TypeScript, React, Vite, Vitest, fast-check, ESLint, Model Context Protocol (stdio server), OpenRouter (vision reader, optional), Playwright (screenshots and checks), GitHub Pages, Kiro CLI.
