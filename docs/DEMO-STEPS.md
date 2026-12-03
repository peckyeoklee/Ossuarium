# Demo steps

Run `npm run demo` for all seven steps. Flags: `--skill N`, `--budget CENTS` (0 = free only), `--maxMakes N`, `--step <name>`, `--rules`.

Reader output is **replayed** (fixture reader, no model call). Prices are **seeded** (placeholders from `packs/example/samples/index.ts`, not captured from a shop). Money is integer cents, shown as dollars. There is no time dimension.

The output below was captured from `npm run demo -- --step <name>` (default: skill 4, height 200 mm, no budget, no maxMakes). The `Read` and `Confirm` steps are shown with the full run.

## 1. READ

**Purpose.** Turn a picture into parts, each with a confidence from 0 to 1, using an injected reader.

**Input type.** `Reader = (picture: unknown) => Promise<Reading>`; `read(reader, picture)` from `core/vision.ts`

**Output type.** `Reading`

```ts
interface Reading {
  parts: Part[];
  /** "replayed" for a fixture or recorded answer, so demos and tests are labelled. */
  label?: "replayed";
  /** the default reader sets this: every part waits for the user. */
  confirmAll?: boolean;
}

type Reader = (picture: unknown) => Promise<Reading>;
```

**Captured output** (`npm run demo -- --step read`):

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ STEP 1 of 7: READ                                                                                  ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   a picture (any value) and an injected Reader: (picture) => Promise<{ parts: Part[]; label?:      ║
║     'replayed' }>                                                                                  ║
║   The reader turns the picture into parts, each with a confidence from 0 to 1.                     ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   picture: "birdhouse-full"                                                                        ║
║   reader: pack fixture reader (no model call; output is labelled "replayed")                       ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   Reading { parts: Part[]; label }. Each part has id, category, label, confidence, parent, copies, ║
║     needsConfirm.                                                                                  ║
║   needsConfirm is true when confidence is strictly below 0.6.                                      ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   label: replayed                                                                                  ║
║   base   Base board       conf 0.95  copies 1  parent (root)                                       ║
║   post   Corner posts     conf 0.90  copies 2  parent base                                         ║
║   body   Birdhouse body   conf 0.97  copies 1  parent base                                         ║
║   roof   Pitched roof     conf 0.85  copies 1  parent body                                         ║
║   perch  Perch            conf 0.72  copies 1  parent base                                         ║
║   hook   Hanging hook     conf 0.40  copies 1  parent roof  ? needs confirm                        ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## 2. CONFIRM

**Purpose.** Hold back any part with confidence strictly below 0.6 until the user confirms it. Exactly 0.6 passes.

**Input type.** `confirm(parts: readonly Part[], confirmedIds: Iterable<string>)`

**Output type.** `Part[]` with `needsConfirm` set

```ts
export interface Part {
  id: string;
  category: string;
  label: string;
  confidence: number; // 0..1
  parent: string | null;
  copies: number;
  /** undefined = use the pack's prior for the category; null = no solid (glue, finish). */
  shape?: Shape | null;
  needsConfirm: boolean;
}
```

**Captured output** (`npm run demo -- --step confirm`):

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ STEP 2 of 7: CONFIRM                                                                               ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   parts: Part[] and the ids the user confirmed: confirm(parts, confirmedIds)                       ║
║   A part below 0.6 stays out of totals until the user confirms it. Exactly 0.6 passes.             ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   base   Base board       conf 0.95  copies 1  parent (root)                                       ║
║   post   Corner posts     conf 0.90  copies 2  parent base                                         ║
║   body   Birdhouse body   conf 0.97  copies 1  parent base                                         ║
║   roof   Pitched roof     conf 0.85  copies 1  parent body                                         ║
║   perch  Perch            conf 0.72  copies 1  parent base                                         ║
║   hook   Hanging hook     conf 0.40  copies 1  parent roof  ? needs confirm                        ║
║   user confirms: hook                                                                              ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   Part[] with needsConfirm set. Before confirming, held parts are flagged. After, none.            ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT BEFORE CONFIRMING                                                                    ║
║   base   Base board       conf 0.95  copies 1  parent (root)                                       ║
║   post   Corner posts     conf 0.90  copies 2  parent base                                         ║
║   body   Birdhouse body   conf 0.97  copies 1  parent base                                         ║
║   roof   Pitched roof     conf 0.85  copies 1  parent body                                         ║
║   perch  Perch            conf 0.72  copies 1  parent base                                         ║
║   hook   Hanging hook     conf 0.40  copies 1  parent roof  ? needs confirm                        ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT AFTER CONFIRMING                                                                     ║
║   base   Base board       conf 0.95  copies 1  parent (root)                                       ║
║   post   Corner posts     conf 0.90  copies 2  parent base                                         ║
║   body   Birdhouse body   conf 0.97  copies 1  parent base                                         ║
║   roof   Pitched roof     conf 0.85  copies 1  parent body                                         ║
║   perch  Perch            conf 0.72  copies 1  parent base                                         ║
║   hook   Hanging hook     conf 0.40  copies 1  parent roof                                         ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## 3. MODEL

**Purpose.** Build a low-poly box model, in mm, from the part tree and the pack's shape priors.

**Input type.** `model(pack, parts, settings)`

**Output type.** `Model | "model unavailable"`

```ts
/** A box prior in relative units (the model scales the whole tree to the target height). null = no solid. */
export interface Shape {
  w: number;
  h: number;
  d: number;
}

export interface Solid {
  partId: string;
  copy: number;
  center: [number, number, number]; // mm
  size: [number, number, number]; // mm
}

export interface Model {
  solids: Solid[];
  heightMm: number;
  mmPerUnit: number;
}

export interface Settings {
  skill: Skill;
  heightMm: number;
  budget?: number; // integer cents; 0 = free options only; absent = unbounded
  maxMakes?: number; // absent = unlimited
  own?: string[]; // declared part ids
}
```

**Captured output** (`npm run demo -- --step model`):

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ STEP 3 of 7: MODEL                                                                                 ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   pack, parts: Part[], settings { heightMm }: model(pack, parts, settings)                         ║
║   A low-poly box model built from the part tree and the pack's shape priors.                       ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   6 parts, skill 4, heightMm 200, budget unbounded, maxMakes unlimited                             ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   Model { solids: { partId, copy, center[x,y,z] mm, size[w,h,d] mm }[]; heightMm; mmPerUnit } or   ║
║     'model unavailable'.                                                                           ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   heightMm 200, mmPerUnit 19.048                                                                   ║
║   base   copy 0  center [0.0, 9.5, 0.0] mm  size [190.5, 19.0, 190.5] mm                           ║
║   post   copy 0  center [-61.9, 76.2, -9.5] mm  size [19.0, 114.3, 19.0] mm                        ║
║   post   copy 1  center [-61.9, 76.2, 9.5] mm  size [19.0, 114.3, 19.0] mm                         ║
║   body   copy 0  center [4.8, 76.2, 0.0] mm  size [114.3, 114.3, 114.3] mm                         ║
║   roof   copy 0  center [4.8, 152.4, 0.0] mm  size [152.4, 38.1, 152.4] mm                         ║
║   hook   copy 0  center [4.8, 185.7, 0.0] mm  size [9.5, 28.6, 9.5] mm                             ║
║   perch  copy 0  center [66.7, 23.8, 0.0] mm  size [9.5, 9.5, 57.1] mm                             ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## 4. ENUMERATE

**Purpose.** Ask the pack for the ways to get each part. Prices arrive through `ctx.price`; the pack never fetches.

**Input type.** `enumerate(pack, part, parts, model, settings, price)`

**Output type.** `Option[]`

```ts
/** What a pack returns from options(). A recipe lists material ids; the engine fills qty and cost. */
export interface RawOption {
  id: string;
  kind: "purchase" | "recipe" | "free";
  tier: string;
  skill: Skill;
  cost?: number | null;
  price?: Price;
  covers?: string[];
  materials?: string[];
}

/** cost is integer cents for ONE copy of the part (null = unpriced). */
export interface Option {
  id: string;
  partId: string;
  kind: "purchase" | "recipe" | "free";
  tier: string;
  skill: Skill;
  cost: number | null;
  price?: Price;
  covers?: string[];
  materials?: MaterialNeed[];
}

export interface Price {
  cents: number;
  currency: string;
  source: string;
  url: string;
  capturedAt: string;
  kind: PriceKind;
}

export interface MaterialNeed {
  material: string;
  qty: number; // in the recipe's unit, for one copy of the part
}
```

**Captured output** (`npm run demo -- --step enumerate`):

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ STEP 4 of 7: ENUMERATE                                                                             ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   per part: enumerate(pack, part, parts, model, settings, price)                                   ║
║   The pack's options(part, ctx) lists ways to get the part. Prices come in through ctx.price; the  ║
║     pack never fetches.                                                                            ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   6 parts; price function reads the pack's seeded catalogue (6 entries; eye-screw has none)        ║
║   base-board  $8.99 USD [seeded] Ossuarium seeded demo catalogue, 2026-12-02                       ║
║   dowel-pack  $3.49 USD [seeded] Ossuarium seeded demo catalogue, 2026-12-02                       ║
║   ready-box   $14.99 USD [seeded] Ossuarium seeded demo catalogue, 2026-12-02                      ║
║   roof-kit    $12.99 USD [seeded] Ossuarium seeded demo catalogue, 2026-12-02                      ║
║   cup-hook    $1.99 USD [seeded] Ossuarium seeded demo catalogue, 2026-12-02                       ║
║   pine-plank  $10.99 USD [seeded] Ossuarium seeded demo catalogue, 2026-12-02                      ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   Option[] per part: { id, kind purchase|recipe|free, tier, skill 1-5, cost cents|null, price?,    ║
║     materials? }.                                                                                  ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   base (Base board):                                                                               ║
║     base-board   purchase skill 1  $8.99  [seeded, 2026-12-02]                                     ║
║     base-make    recipe   skill 2  $10.99  materials pine-plank 0.0435 m2                          ║
║   post (Corner posts):                                                                             ║
║     post-dowel   purchase skill 1  $3.49  [seeded, 2026-12-02]                                     ║
║     post-make    recipe   skill 2  $10.99  materials pine-plank 0.00472 m2                         ║
║     post-scrap   free     skill 2  $0.00                                                           ║
║   body (Birdhouse body):                                                                           ║
║     body-box     purchase skill 1  $14.99  [seeded, 2026-12-02]                                    ║
║     body-make    recipe   skill 3  $10.99  materials pine-plank 0.0392 m2                          ║
║   roof (Pitched roof):                                                                             ║
║     roof-kit     purchase skill 1  $12.99  [seeded, 2026-12-02]                                    ║
║     roof-make    recipe   skill 4  $10.99  materials pine-plank 0.0348 m2                          ║
║   perch (Perch):                                                                                   ║
║     perch-dowel  purchase skill 1  $3.49  [seeded, 2026-12-02]                                     ║
║     perch-make   recipe   skill 2  $10.99  materials pine-plank 0.00118 m2                         ║
║   hook (Hanging hook):                                                                             ║
║     hook-cup     purchase skill 1  $1.99  [seeded, 2026-12-02]                                     ║
║     hook-eye     purchase skill 1  no price found                                                  ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## 5. DECIDE

**Purpose.** Per part, choose the lowest-cost option within the user's skill (and `maxMakes`, `budget`). Ties go to lower skill, then lower option id.

**Input type.** `decideParts(pack, parts, options, settings)`

**Output type.** `PartResult[]`

```ts
export interface Excluded {
  option: Option;
  reason: string;
}

export type PartResult =
  | { partId: string; status: "chosen"; option: Option; excluded: Excluded[]; coveredBy?: string }
  | { partId: string; status: "blocked"; lowestSkillNeeded: Skill; excluded: Excluded[] }
  | { partId: string; status: "unpriced"; excluded: Excluded[] }
  | { partId: string; status: "notFree"; gapCents: number; excluded: Excluded[] }
  | { partId: string; status: "needsConfirm" };

export interface ShoppingLine {
  key: string;
  label: string;
  qty: number;
  cents: number;
  partIds: string[];
  price: Price;
}
```

**Captured output** (`npm run demo -- --step decide`):

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ STEP 5 of 7: DECIDE                                                                                ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   decideParts(pack, parts, options, settings). Per part: the best objective (lowest cents) within  ║
║     the user's skill.                                                                              ║
║   Ties go to the lower skill, then the lower option id. maxMakes caps recipes.                     ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   skill 4, heightMm 200, budget unbounded, maxMakes unlimited                                      ║
║   options for 6 parts from step 4                                                                  ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   PartResult[]: chosen (with excluded options and reasons), blocked, unpriced, notFree or          ║
║     needsConfirm.                                                                                  ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   base   CHOSEN   base-board   purchase skill 1  $8.99  [seeded, 2026-12-02]                       ║
║   post   CHOSEN   post-scrap   free     skill 2  $0.00                                             ║
║   body   CHOSEN   body-make    recipe   skill 3  $10.99  materials pine-plank 0.0392 m2            ║
║   roof   CHOSEN   roof-make    recipe   skill 4  $10.99  materials pine-plank 0.0348 m2            ║
║   perch  CHOSEN   perch-dowel  purchase skill 1  $3.49  [seeded, 2026-12-02]                       ║
║   hook   CHOSEN   hook-cup     purchase skill 1  $1.99  [seeded, 2026-12-02]                       ║
║          excluded hook-eye: no price found                                                         ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## 6. ASSEMBLE

**Purpose.** Build the shopping list. A material shared by several recipes is bought once, by whole packs, which gives `sharedSavings`.

**Input type.** `assemble({ parts, results, settings, pack, price, model, readerLabel })`

**Output type.** `Omit<Plan, "verdict">`

```ts
export interface ShoppingLine {
  key: string;
  label: string;
  qty: number;
  cents: number;
  partIds: string[];
  price: Price;
}

export interface Link {
  label: string;
  url: string;
}

export interface Plan {
  parts: PartResult[];
  shopping: ShoppingLine[];
  totalCents: number;
  unpriced: number;
  sharedSavings: number;
  overage?: number;
  gap?: number;
  ranked?: string[];
  links: Link[];
  model: Model | "model unavailable";
  readerLabel?: "replayed";
  verdict: string;
}
```

**Captured output** (`npm run demo -- --step assemble`):

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ STEP 6 of 7: ASSEMBLE                                                                              ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   assemble({ parts, results, settings, pack, price, model })                                       ║
║   Builds the shopping list. A material shared by several recipes is bought once, by whole packs.   ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   6 chosen parts, 0 not chosen                                                                     ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   Plan without verdict: shopping ShoppingLine[], totalCents, unpriced, sharedSavings, links,       ║
║     overage?, gap?.                                                                                ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   Base board (pre-cut board)                   x1  $8.99  [seeded] for base                        ║
║   Perch (dowel pack)                           x1  $3.49  [seeded] for perch                       ║
║   Hanging hook (cup hook)                      x1  $1.99  [seeded] for hook                        ║
║   Pine plank, 1 pack                           x1  $10.99  [seeded] for body,roof                  ║
║   TOTAL $25.46   unpriced 0   sharedSavings $10.99                                                 ║
║   links: search on the web: Base board (pre-cut board) | search on the web: Perch (dowel pack) |   ║
║     search on the web: Hanging hook (cup hook) | search on the web: Pine plank, 1 pack             ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## 7. VERDICT

**Purpose.** The pack turns the plan into one line.

**Input type.** `verdict(pack, plan, empty)`

**Output type.** `string`

**Captured output** (`npm run demo -- --step verdict`):

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ STEP 7 of 7: VERDICT                                                                               ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   verdict(pack, plan, empty). The pack turns the plan into one line.                               ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   total $25.46, unpriced 0, sharedSavings $10.99                                                   ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   A single string.                                                                                 ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   Birdhouse: $25.46, shared materials save $10.99                                                  ║
║   reader: replayed; prices: seeded                                                                 ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## Variations

`npm run demo -- --skill 2 --step decide`:

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   decideParts(pack, parts, options, settings). Per part: the best objective (lowest cents) within  ║
║     the user's skill.                                                                              ║
║   Ties go to the lower skill, then the lower option id. maxMakes caps recipes.                     ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   skill 2, heightMm 200, budget unbounded, maxMakes unlimited                                      ║
║   options for 6 parts from step 4                                                                  ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   PartResult[]: chosen (with excluded options and reasons), blocked, unpriced, notFree or          ║
║     needsConfirm.                                                                                  ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   base   CHOSEN   base-board   purchase skill 1  $8.99  [seeded, 2026-12-02]                       ║
║   post   CHOSEN   post-scrap   free     skill 2  $0.00                                             ║
║   body   CHOSEN   body-box     purchase skill 1  $14.99  [seeded, 2026-12-02]                      ║
║          excluded body-make: needs skill 3                                                         ║
║   roof   CHOSEN   roof-kit     purchase skill 1  $12.99  [seeded, 2026-12-02]                      ║
║          excluded roof-make: needs skill 4                                                         ║
║   perch  CHOSEN   perch-dowel  purchase skill 1  $3.49  [seeded, 2026-12-02]                       ║
║   hook   CHOSEN   hook-cup     purchase skill 1  $1.99  [seeded, 2026-12-02]                       ║
║          excluded hook-eye: no price found                                                         ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

`npm run demo -- --budget 0 --step assemble`:

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   assemble({ parts, results, settings, pack, price, model })                                       ║
║   Builds the shopping list. A material shared by several recipes is bought once, by whole packs.   ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   1 chosen parts, 5 not chosen                                                                     ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   Plan without verdict: shopping ShoppingLine[], totalCents, unpriced, sharedSavings, links,       ║
║     overage?, gap?.                                                                                ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   TOTAL $0.00   unpriced 0   sharedSavings $0.00                                                   ║
║   gap to a free plan $36.45                                                                        ║
║   links: none                                                                                      ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

`npm run demo -- --maxMakes 1 --step assemble`:

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ INPUT SHOULD BE                                                                                    ║
║   assemble({ parts, results, settings, pack, price, model })                                       ║
║   Builds the shopping list. A material shared by several recipes is bought once, by whole packs.   ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL INPUT                                                                                       ║
║   6 chosen parts, 0 not chosen                                                                     ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ OUTPUT SHOULD BE                                                                                   ║
║   Plan without verdict: shopping ShoppingLine[], totalCents, unpriced, sharedSavings, links,       ║
║     overage?, gap?.                                                                                ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ ACTUAL OUTPUT                                                                                      ║
║   Base board (pre-cut board)                   x1  $8.99  [seeded] for base                        ║
║   Pitched roof (roof kit)                      x1  $12.99  [seeded] for roof                       ║
║   Perch (dowel pack)                           x1  $3.49  [seeded] for perch                       ║
║   Hanging hook (cup hook)                      x1  $1.99  [seeded] for hook                        ║
║   Pine plank, 1 pack                           x1  $10.99  [seeded] for body                       ║
║   TOTAL $38.45   unpriced 0   sharedSavings $0.00                                                  ║
║   links: search on the web: Base board (pre-cut board) | search on the web: Pitched roof (roof kit)║
║     | search on the web: Perch (dowel pack) | search on the web: Hanging hook (cup hook) | search  ║
║     on the web: Pine plank, 1 pack                                                                 ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```

## Rule behaviours (`npm run demo -- --rules`)

Scenario A and B use demo variants that only remove data (a purchase option, a seeded price). No price is invented.

```text
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ RULES: A. Skill-blocked part                                                                       ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ SETTINGS                                                                                           ║
║   skill 3, budget unbounded                                                                        ║
║   Demo variant: the roof is sold only as a make-it recipe (needs skill 4). Skill is 3, so the roof ║
║     is blocked.                                                                                    ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ PART RESULTS                                                                                       ║
║   base   CHOSEN   base-board   purchase skill 1  $8.99  [seeded, 2026-12-02]                       ║
║   post   CHOSEN   post-scrap   free     skill 2  $0.00                                             ║
║   body   CHOSEN   body-make    recipe   skill 3  $10.99  materials pine-plank 0.0392 m2            ║
║   roof   BLOCKED  needs skill 4                                                                    ║
║          excluded roof-make: needs skill 4                                                         ║
║   perch  CHOSEN   perch-dowel  purchase skill 1  $3.49  [seeded, 2026-12-02]                       ║
║   hook   CHOSEN   hook-cup     purchase skill 1  $1.99  [seeded, 2026-12-02]                       ║
║          excluded hook-eye: no price found                                                         ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ PLAN                                                                                               ║
║   Base board (pre-cut board)                   x1  $8.99  [seeded] for base                        ║
║   Perch (dowel pack)                           x1  $3.49  [seeded] for perch                       ║
║   Hanging hook (cup hook)                      x1  $1.99  [seeded] for hook                        ║
║   Pine plank, 1 pack                           x1  $10.99  [seeded] for body                       ║
║   TOTAL $25.46   unpriced 0   sharedSavings $0.00                                                  ║
║   links: search on the web: Base board (pre-cut board) | search on the web: Perch (dowel pack) |   ║
║     search on the web: Hanging hook (cup hook) | search on the web: Pine plank, 1 pack             ║
║   VERDICT: Birdhouse: $25.46, 1 part above your skill                                              ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ RULES: B. Unpriced part                                                                            ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ SETTINGS                                                                                           ║
║   skill 5, budget unbounded                                                                        ║
║   Demo variant: the seeded price of cup-hook is left out, and eye-screw never had one. The hook has║
║     no priced option.                                                                              ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ PART RESULTS                                                                                       ║
║   base   CHOSEN   base-board   purchase skill 1  $8.99  [seeded, 2026-12-02]                       ║
║   post   CHOSEN   post-scrap   free     skill 2  $0.00                                             ║
║   body   CHOSEN   body-make    recipe   skill 3  $10.99  materials pine-plank 0.0392 m2            ║
║   roof   CHOSEN   roof-make    recipe   skill 4  $10.99  materials pine-plank 0.0348 m2            ║
║   perch  CHOSEN   perch-dowel  purchase skill 1  $3.49  [seeded, 2026-12-02]                       ║
║   hook   UNPRICED no price found                                                                   ║
║          excluded hook-cup: no price found                                                         ║
║          excluded hook-eye: no price found                                                         ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ PLAN                                                                                               ║
║   Base board (pre-cut board)                   x1  $8.99  [seeded] for base                        ║
║   Perch (dowel pack)                           x1  $3.49  [seeded] for perch                       ║
║   Pine plank, 1 pack                           x1  $10.99  [seeded] for body,roof                  ║
║   TOTAL $23.47   unpriced 1   sharedSavings $10.99                                                 ║
║   links: search on the web: Base board (pre-cut board) | search on the web: Perch (dowel pack) |   ║
║     search on the web: Pine plank, 1 pack | search on the web: Hanging hook                        ║
║   VERDICT: Birdhouse: $23.47, + 1 unpriced (no price found), shared materials save $10.99          ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
║ RULES: C. Budget 0, free options only                                                              ║
╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
║ SETTINGS                                                                                           ║
║   skill 5, budget 0                                                                                ║
║   Only free options pass. Every other part is NOT FREE and the gap to a free plan is shown.        ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ PART RESULTS                                                                                       ║
║   base   NOT FREE would cost $8.99                                                                 ║
║          excluded base-board: budget is 0, free options only                                       ║
║          excluded base-make: budget is 0, free options only                                        ║
║   post   CHOSEN   post-scrap   free     skill 2  $0.00                                             ║
║          excluded post-dowel: budget is 0, free options only                                       ║
║          excluded post-make: budget is 0, free options only                                        ║
║   body   NOT FREE would cost $10.99                                                                ║
║          excluded body-box: budget is 0, free options only                                         ║
║          excluded body-make: budget is 0, free options only                                        ║
║   roof   NOT FREE would cost $10.99                                                                ║
║          excluded roof-kit: budget is 0, free options only                                         ║
║          excluded roof-make: budget is 0, free options only                                        ║
║   perch  NOT FREE would cost $3.49                                                                 ║
║          excluded perch-dowel: budget is 0, free options only                                      ║
║          excluded perch-make: budget is 0, free options only                                       ║
║   hook   NOT FREE would cost $1.99                                                                 ║
║          excluded hook-eye: no price found                                                         ║
║          excluded hook-cup: budget is 0, free options only                                         ║
╟────────────────────────────────────────────────────────────────────────────────────────────────────╢
║ PLAN                                                                                               ║
║   TOTAL $0.00   unpriced 0   sharedSavings $0.00                                                   ║
║   gap to a free plan $36.45                                                                        ║
║   links: none                                                                                      ║
║   VERDICT: Birdhouse: $0.00                                                                        ║
╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
```
