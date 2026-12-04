# Design: instruct

Instruct is pipeline step 7 of 8: Read → Confirm → Model → Enumerate → Decide → Assemble → **Instruct** → Verdict. Code: `core/instruct.ts`. Types (`GetHow`, `BoxLine`, `ManualStep`, `Manual`, `Plan.manual`) are in `core/types.ts`; the hook types (`InstructCtx`, `InstructText`) are in `core/pack.ts`.

## Interface
```ts
interface InstructInput {
  parts: readonly Part[];               // effective parts, needsConfirm resolved
  results: readonly PartResult[];       // from Decide
  model: Model | "model unavailable";
  pack: Pick<Pack, "name" | "categories" | "instruct">;
  shopping: ShoppingLine[];             // from Assemble
}
function instruct(input: InstructInput): Manual;

// PackInput, optional:
instruct?(part: Part, chosen: Option | null, ctx: { parent: Part | null; siblings: Part[] }): { title?: string; text: string; tips?: string[] };
```
`session.plan()` runs `assemble()` (which returns `Omit<Plan, "verdict" | "manual">`), then `instruct()`, then `verdict()`, so the pack's `verdict(plan)` sees the manual.

## Decisions
1. **Included parts** are the parts with `needsConfirm` false. Held-back parts are transparent: an included part whose parent is held back attaches to its nearest included ancestor (`onto`). If the root is held back, step 1 has `onto` null, so law 3 reads "if the root is included, step 1 is the root; otherwise step 1 has `onto` null". The manual title is the root label when the root is included, else `pack.name`.
2. **Ordering.** Start at the root. At each node take its included children (after the transparency rule), sort them by the index of their category in `Object.keys(pack.categories)` (unknown categories last), then by part id. Group adjacent children with the same category and the same how into one step. Emit all groups of a node in order, then recurse into each member of each group in order. A parent's step therefore always comes before its children's steps.
3. **how.** The chosen option's kind maps free → own, purchase → buy, recipe → make. Blocked, unpriced and notFree map to missing. A covered part (`coveredBy` set) takes the cover option's kind mapping, with cents 0 and the note "comes with <owner label>"; the owner's line carries the cover option cost once.
4. **BoxLine.cents**: for a chosen option, cost × copies (once if the option's `covers` is non-empty); a null cost gives null; missing gives null. **note**: chosen gives the option tier; blocked gives "needs skill N"; unpriced gives "no price found"; notFree gives "not free". `inTheBox` is in step order, one line per included part.
5. **Generic titles** (no hook, or the hook gives no title): the first step with `onto` null is "Start with the <label>" (a later step with `onto` null, possible only when the root is held back, is "Add the <label>"); a single part with copies 1 is "Attach the <label> to the <parent label>"; otherwise "Attach the <n> <plural of the category label> to the <parent label>", where n is the total copies in the group. The plural is simple: s, x, ch, sh take "es"; consonant + y takes "ies"; else "s". A label in running text has its first letter lowercased unless its second letter is uppercase.
6. **Generic text** by how: own "Use the one you already have."; buy "Buy it ready-made (see In the box)."; make "Make it from the materials list."; missing "Not in the box yet: <note>.". Tips default to [].
7. **Hook.** Called once per step with the group's first part, its chosen option (null when missing), `ctx.parent` = the `onto` part and `ctx.siblings` = the other parts in the step. A non-empty hook title overrides the generic title; text and tips replace the generic ones. An empty or non-string text throws `PackError("instruct", ...)`. `definePack` checks the hook is a function when present.
8. **Scene.** `solids`: the model solids of all included parts in steps 1..n (held-back parts' solids are dropped), in model order; [] if the model is unavailable. `highlight`: this step's part ids. `explode`: the unit vector from the `onto` part's copy-0 solid centre to the mean centre of the highlighted solids, times 0.6 × the largest axis of the highlighted solids. A zero vector (or an `onto` part with no solid) points straight up (+y). A root step, a step with no solids, or an unavailable model gives [0, 0, 0]. Each component is rounded to 0.01 mm and -0 becomes 0, so the output is deterministic (law 5).
9. **materials** is Assemble's shopping list, unchanged.
10. **No time dimension.** No step or line has minutes or durations.
11. **Limits kept.** `core/model.ts` is unchanged (at most 120 lines). Core imports no UI and no SDK (`core-has-no-sdk-import` stays green).

## Laws (conformance, `core/conformance/laws.ts`)
The manual laws are fast-check properties with a fixed seed, run per pack. One case is a sample, a subset of its low-confidence parts confirmed, a skill from 1 to 5, a budget (0 or a random amount, or none), an optional `maxMakes` from 0 to 3 and a random `settings.own` subset.

| Law | Id |
| --- | --- |
| 1 Every included part appears in exactly one step | `manual-every-part-once` |
| 2 A parent's step comes before its children's steps | `manual-parent-before-child` |
| 3 Step 1 is the root (or has `onto` null when the root is held back) | `manual-root-first` |
| 4 Held-back parts appear in no step, scene or box line | `manual-held-back-left-out` |
| 5 The same input gives the same manual | `manual-deterministic` |
| 6 `inTheBox` has one line per included part, in step order | `manual-in-the-box-one-line-per-part` |
| Hook gives non-empty text for every sample part | `manual-instruct-hook-has-text` |
