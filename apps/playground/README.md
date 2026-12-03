# Skeleton playground

A small test app to try the engine by hand. It is not one of the final apps.
It imports only from `core/index.ts` and `packs/example`.

Run it from the repo root:

```
npx vite apps/playground
```

Build it (output outside the repo):

```
npx vite build apps/playground --outDir /path/outside/repo/playground-dist --emptyOutDir
```

Seven panels, left to right: Read, Confirm, Model, Enumerate, Decide, Assemble, Verdict.
Every change re-runs the pipeline in one engine session, so only changed parts re-enumerate (the counter in the header shows it).
Reader is a fixture, labelled "replayed". Prices are "seeded" demo prices.
