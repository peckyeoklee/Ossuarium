# Ossuarium

**Picture in, buildable plan out.** One skeleton engine, two very different apps. Kiroween 2026 entry, Skeleton Crew category.

![How the skeleton works: apps sit on the engine, a pack plugs into its steps](docs/skeleton.svg)

| App | Folder | What it does |
|---|---|---|
| Monster Papercraft | `apps/papercraft/` | A kid draws a monster; the app turns it into printable, foldable paper sheets with a materials list. |
| Closet Necromancer | `apps/closet-necromancer/` | Show it a costume photo; it tells you the cheapest way to get each piece: own it, buy it, modify it or build it. |
| Ossuarium playground | `apps/ossuarium/` | The engine's seven steps as a five-screen walk-through, on any pack (`?pack=example`, `papercraft`, `costume`). |

Both apps run on the same engine in `core/`. Each app only adds a **pack** in `packs/<id>/`: categories, options, skill levels, shapes, sample pictures and seeded prices. Adding the second pack left `git diff core/` empty; see `docs/proof/`.

## Pipeline

Read → Confirm → Model → Enumerate → Decide → Assemble → Verdict.

- **Read**: a vision reader (or a replayed sample) lists the parts with a confidence each.
- **Confirm**: anything under 60% sure waits for you and stays out of the totals.
- **Model**: a low-poly box model at the height you pick.
- **Enumerate / Decide**: for each part, the cheapest option within your skill, budget and "make at most" cap.
- **Assemble / Verdict**: a priced shopping list, shared materials counted once, and a one-line verdict.

## Run it

Needs Node 22 or newer.

```sh
npm install
npm run dev:papercraft     # Monster Papercraft
npm run dev:costume        # Closet Necromancer, http://localhost:5174
npm run dev:ossuarium      # the five-step playground
```

Sample pictures replay a recorded reading, so no key and no network are needed.

### Reading your own picture (optional)

Live reads go through a small local proxy, so the key never reaches the browser.

```sh
cp .env.example .env        # put OPENROUTER_API_KEY=... in it, or paste a key in the app
npm run reader:server       # listens on 127.0.0.1:8787 only
```

## Checks

```sh
npm run check                     # typecheck + all tests
npm run lint
npm run conformance -- example    # the 17 pack laws, per pack: example, papercraft, costume
npm run demo                      # walks the example pack through all seven steps in the terminal
```

## Deploy

```sh
npm run build:site    # builds all three apps into dist/ with a landing page
```

Upload `dist/` to any static host. The deployed apps use the sample pictures; reading your own picture needs the reader proxy.

## How it was built with Kiro

Everything Kiro used is committed in `.kiro/`:

- **Specs**: `.kiro/specs/skeleton/` (engine and pack contract) and `.kiro/specs/sourcing-mcp/`.
- **Steering**: `.kiro/steering/`: product, tech, pack contract, new-pack recipe, evidence and reconstruction rules.
- **Hooks**: `.kiro/hooks/skeleton.json`, explained in `docs/HOOKS.md`.
- **MCP**: `mcp/sourcing/`, a `find_listings` server for live, seeded and search-link shop listings (`.kiro/settings/mcp.json`).
- **Property-based tests**: fast-check runs the model laws (`core/model.test.ts`) and the papercraft geometry, nets and sheets tests. Every pack must also pass the 17 laws in `core/conformance/laws.ts`.

More: `docs/START-HERE.md` (layout), `docs/HONESTY.md` (what the numbers mean), `docs/VIDEO-SCRIPT.md`.

## License

MIT, see `LICENSE`.
