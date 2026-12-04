# Ossuarium

**Ossuarium turns a picture of something complex into a flat-pack instruction manual.**

![The Ossuarium library page: the engine's real manual for the birdhouse sample](docs/screenshots/library-hero.png)

- Library page and live demo: https://peckyeoklee.github.io/Ossuarium/
- Closet Necromancer (costumes): https://peckyeoklee.github.io/Ossuarium/costume/
- Paper Haunt (paper decorations): https://peckyeoklee.github.io/Ossuarium/decor/

The links work once GitHub Pages is turned on for the repo. `docs/DEPLOY.md` has the steps.

Kiroween 2026 entry, Skeleton Crew category. The 2 applications are in 2 separate folders, both built on the same skeleton (`core/` + `ui/`):

- [`apps/closet-necromancer/`](apps/closet-necromancer/): **Closet Necromancer**, Halloween costumes
- [`apps/paper-haunt/`](apps/paper-haunt/): **Paper Haunt**, paper decorations

## What it is

The manual has 2 parts. **In the box** lists every part and how you get it: you own it, buy it (with a price and its source) or make it. Then come numbered steps, each with a line drawing of the new part attaching to what is already built.

The repo has 1 engine and 3 things built on it:

| | Folder | What it does |
|---|---|---|
| Engine | `core/` | Framework-free TypeScript. Owns every step's data shape and rules. No domain knowledge, no UI, no model SDK. |
| Design system | `ui/` | Tokens and React components shared by everything below, including `ManualView`, which renders and prints a manual. |
| Library page | `apps/site/` | Developer docs with a demo that runs the real engine on `packs/example` (a birdhouse). |
| Closet Necromancer | `apps/closet-necromancer/` + `packs/costume/` | A costume photo becomes a manual: what you own, what to buy, what to make, and the order to put it on. |
| Paper Haunt | `apps/paper-haunt/` + `packs/papercraft/` | Pick or draw a bat, jack-o'-lantern, ghost or monster, and get printable cut-out patterns (nets) and fold-and-glue steps. |

The 2 apps share no domain code. Each one is a **pack** (categories, shapes, skill levels, options, prices, wording) plus its own screens. The commit that built both apps and the library page, `0d658ab`, changed 154 files and none in `core/`: `git diff --stat 0d658ab~1 0d658ab -- core/` prints nothing (`docs/proof/check-4dec.txt`).

| Closet Necromancer | Paper Haunt |
|---|---|
| ![Closet Necromancer manual for the Witch on the stairs sample](docs/screenshots/closet-manual.png) | ![Paper Haunt steps for the bat, with the nets to cut out](docs/screenshots/paper-steps.png) |

## The pipeline

Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict

1. **Read**: an injected reader turns the picture into parts, each with a confidence from 0 to 1. Samples replay a recorded reading, so they need no key and no network.
2. **Confirm**: a part below 0.6 waits for you and stays out of the totals until you keep it. Exactly 0.6 passes.
3. **Model**: a low-poly model from the part tree and the pack's shapes (box, cylinder, cone, sphere, wedge, pyramid or cutout), each part anchored to a face of its parent.
4. **Enumerate**: the pack lists the ways to get each part. Prices come in from the app; a pack never fetches.
5. **Decide**: per part, the cheapest option within your skill (1 to 5), your budget and an optional cap on how many parts you make.
6. **Assemble**: the shopping list, with shared materials counted once.
7. **Instruct**: the manual. Root first, then each part after its parent, with a drawing per step.
8. **Verdict**: the pack's one-line answer.

## Quick start

Needs Node 22 or newer.

```sh
npm ci
npm run dev:site          # library page
npm run dev:costume       # Closet Necromancer
npm run dev:paper-haunt    # Paper Haunt
npm run demo              # the example pack through all 8 steps, in the terminal
```

Checks:

```sh
npm run check             # typecheck + tests
npm run lint
npm run conformance       # the pack laws for every pack; npm run conformance -- <id> for one
npm run new-pack lantern  # copy packs/example to packs/lantern and run its laws
```

On 4 Dec 2026, `npm run check` reported 460 tests passed and 1 skipped, `npm run lint` exited 0, and `npm run conformance` passed 28 of 28 tests for each of the 3 packs (27 laws plus a sample check). The outputs are in `docs/proof/check-4dec.txt` and `docs/proof/conformance-4dec.txt`.

### Reading your own picture

The samples need nothing. To read your own photo, the app calls a small reader endpoint that holds the key, so the key never reaches the browser:

```sh
cp .env.example .env      # set OPENROUTER_API_KEY
npm run reader:server     # local proxy on 127.0.0.1:8787
```

Hosting the reader is covered in `docs/DEPLOY.md`.

## Write a pack

A pack is domain knowledge only. This is the whole of `packs/example/minimal.ts`, a foam yard gravestone:

```ts
import { definePack } from "../../core/pack";
import { formatDollars, type Part, type Price, type RawOption, type Skill } from "../../core/types";

const seeded = (cents: number, slug: string): Price => ({
  cents, currency: "USD", source: "Ossuarium seeded demo catalogue", kind: "seeded",
  url: `https://example.com/seeded/gravestone/${slug}`, capturedAt: "2026-12-04",
});
const prices = { "foam-sheet": seeded(1299, "foam"), "resin-skull": seeded(699, "skull") };
const part = (id: string, label: string, confidence: number, parent: string | null): Part =>
  ({ id, category: id, label, confidence, parent, copies: 1, needsConfirm: confidence < 0.6 });
const arch: [number, number][] =
  [[0, 0], [1, 0], [1, 0.72], [0.88, 0.92], [0.66, 1], [0.34, 1], [0.12, 0.92], [0, 0.72]];
const make = (id: string, skill: Skill): RawOption =>
  ({ id: `${id}-make`, kind: "recipe", tier: "cut from foam", skill, materials: ["foam-sheet"] });
const brick: RawOption = { id: "brick", kind: "free", tier: "a brick you have", skill: 1 };
const resin: RawOption = { id: "skull-buy", kind: "purchase", tier: "resin", skill: 1, cost: null };

export default definePack({
  id: "gravestone",
  name: "Yard gravestone",
  categories: {
    plinth: { label: "Plinth", kinds: ["recipe", "free"] },
    stone: { label: "Headstone", kinds: ["recipe"] },
    skull: { label: "Skull", kinds: ["purchase", "recipe"] },
  },
  shapes: {
    plinth: { w: 8, h: 1.5, d: 4 },
    stone: { w: 6, h: 9, d: 1.5, kind: "cutout", outline: arch },
    skull: { w: 2, h: 2, d: 2, kind: "sphere" },
  },
  skillScale: {
    1: { label: "First project", example: "glue two boards" },
    2: { label: "Can use a craft knife", example: "cut foam on a line" },
    3: { label: "Can carve foam", example: "round off an edge" },
    4: { label: "Can sculpt", example: "carve a face" },
    5: { label: "Prop maker", example: "sculpt a skull" },
  },
  recipes: {
    "foam-sheet": { name: "Foam sheet", unit: "m2", per: "area", factor: 1e-6, packSize: 0.5 },
  },
  options(p, ctx) {
    if (p.category === "plinth") return [make(p.id, 2), brick];
    if (p.category === "stone") return [make(p.id, 3)];
    const skull = ctx.price("resin-skull"); // injected by the app: a pack never fetches
    return [skull ? { ...resin, cost: skull.cents, price: skull } : resin, make(p.id, 5)];
  },
  verdict: (plan) => `Gravestone: ${formatDollars(plan.totalCents)}`,
  samples: [{
    id: "gravestone", name: "Gravestone with skull", picture: "gravestone", prices,
    reading: [part("plinth", "Plinth", 0.9, null), part("stone", "Headstone", 0.95, "plinth"),
      part("skull", "Skull", 0.5, "stone")], // the skull is below 0.6: the user confirms it
  }],
});
```

`definePack` rejects a priced option without a source and a date. `npm run conformance -- <id>` then checks the pack against the laws in `core/conformance/laws.ts`, as fast-check properties: the decision rules, money in integer cents, price evidence, the shape and placement laws and the manual laws. A real pack with its own app is about a day of work. The full contract is R8 in `.kiro/specs/skeleton/requirements.md`, and the library page walks through it.

## Repo map

```
core/                engine: types, pack contract, the 8 steps, shapes, conformance laws
  conformance/       laws.ts (fast-check), suite run per pack by npm run conformance
ui/                  design system: tokens, Button, Stepper, PriceInfo, IsoDiagram, ManualView
packs/example/       birdhouse and gravestone, used by the library page and new-pack
packs/costume/       Closet Necromancer's pack
packs/papercraft/    Paper Haunt's pack, plus nets and printable sheets
apps/site/           library page
apps/closet-necromancer/
apps/paper-haunt/     Paper Haunt
mcp/sourcing/        find_listings MCP server: seeded listings and store search links
server/, api/        reader proxy and hosted reader endpoint (the key stays server-side)
scripts/             conformance, demo, new-pack, build-site
.kiro/               specs, steering, hooks and MCP settings used to build this
docs/                write-ups, proof outputs, screenshots
```

## How Kiro was used

The rework that produced this version ran in Kiro CLI: 1 conductor session handing work to sub-agents in parallel, each owning its own files, with always-on steering in `.kiro/steering/`, 1 spec folder per feature in `.kiro/specs/` (tasks ticked only when the named test passed), and hooks in `.kiro/hooks/skeleton.json` that run the laws and conformance when an agent saves a file in `core/` or `packs/`. Details, with file paths, are in [`docs/KIRO-WRITEUP.md`](docs/KIRO-WRITEUP.md). Our Kiro credits took a while to arrive, so some of the earlier work was done with Claude Code; commits with a `Co-Authored-By: Claude` line are from those sessions.

## Honesty notes

- Prices in the samples are **seeded**: written by hand for the demo, each with a source, a URL, a capture date and its kind, shown in the ⓘ next to the price. They are not shop prices from today. A part with no price says "no price found"; nothing is estimated.
- Sample readings are **replayed**: recorded once, so the demo gives the same result every time and calls no model.
- The drawings are low-poly reading aids for planning, not measured 3D scans.
- The sample costume photos are from Wikimedia Commons under Creative Commons licences and are credited under each photo. Shops appear as plain text names, with no logos.
- `mcp/sourcing` can fetch a live shop listing when Kiro calls it, but the apps do not: every price on screen is seeded.
- Every number in this README comes from a command output committed in `docs/proof/`. See `docs/HONESTY.md`.

## Licence

MIT, see `LICENSE`.
