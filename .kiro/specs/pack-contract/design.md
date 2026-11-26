# Design: pack-contract

## Interface (`core/pack.ts`)
```ts
import type { Tier } from "./types";

export interface Category { id: string; label: string; tiers: Tier[]; hints?: string[] }
export interface Level { level: 1 | 2 | 3 | 4 | 5; label: string; examples: string[] }
export interface Theme {
  layout: "bodyMap" | "timeline" | "grid";
  tokens: Record<string, string>;   // colours, radius, font
  copy: Record<string, string>;     // headings, empty states
}
export interface SubPlanRef { pack: string; planId: string }
export interface Fixture { id: string; photo: string; parts: string[]; budget: number; minutes: number; skill: number; seeded: true }

export interface Pack {
  id: string;
  name: string;
  taxonomy: Category[];
  difficulty: Level[];               // exactly 5
  sources: Record<string, string[] | null>;
  theme: Theme;
  subPlans?: Record<string, SubPlanRef>;
  fixtures: Fixture[];
}

export function definePack(p: Pack): Pack; // validates shape at load, throws with the failing field
```

## Folder layout
```
packs/<id>/
  index.ts        // export default definePack({...})
  taxonomy.ts
  difficulty.ts
  sources.ts
  theme.ts
  fixtures/       // photos + seeded part lists (label "seeded" in UI)
```

## Conformance suite (`core/conformance/`)
- `conformance.test.ts` takes a pack id from argv, loads `packs/<id>`, and runs Requirement 3 (1–6) with `fast-check`.
- Part-list generator: picks 1–40 categories from the taxonomy, builds 2–4 options per part within allowed tiers, random cost/minutes/skill.
- Import rule (Requirement 2) is checked by a lint rule (`no-restricted-imports`) and by a test that parses each pack file's imports.

## Layering
```
apps/<app>  ─► packs/<id>  ─► core (types, definePack only)
apps/<app>  ─► core (engine, UI hero components)
packs/a  ✕─►  packs/b        (only via subPlans references, resolved by core)
```
