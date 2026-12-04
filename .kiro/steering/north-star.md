---
inclusion: always
---

# North star (4 Dec 2026 rework). Read this first.

This file overrides any older steering, spec or doc that disagrees with it. Older files may still say "Skeleton Key" (the old brand), "picture in, plan out", or list seven pipeline steps. Those are out of date. When you touch one of them, update it to match this file.

Deadline: **Fri 4 Dec 2026, 2:00 PM PT**. Prefer finished and polished over ambitious and half-done.

## The story (use these words)

**Ossuarium turns a picture of something complex into a flat-pack instruction manual.**
The manual has two parts. "In the box" lists every part and how you get it: you own it, buy it (with a price) or make it. Then come numbered steps, each with a clean diagram of the new part attaching to what's already built.

Who it's for: anyone who sees a costume or decoration they love and wonders "how would I actually make that?"

- **Ossuarium** is the official name and the one brand: the engine plus a library page for developers. "Skeleton Key" is retired; replace it with Ossuarium wherever you see it. The import alias is `ossuarium` (and `ossuarium/ui`).
- **App 1, Closet Necromancer** (`apps/closet-necromancer`, pack `packs/costume`): costume or cosplay photo → a manual of what to own, buy or make, and how to put it together.
- **App 2, Paper Haunt** (`apps/paper-haunt`, pack `packs/papercraft`; keep the folder and pack ids): Halloween paper decorations (bat, jack-o'-lantern, ghost, monster) → printable cut-out patterns ("nets") plus fold-and-glue steps.
- **Library page** (`apps/site`): the landing page judges see first. It's a developer docs site with a live demo and must give a great developer experience.

Never write "IKEA" in the UI, the docs or the video (third-party trademark). Say **flat-pack manual**.

## Pipeline (eight steps, use exactly these names)

Read → Confirm → Model → Enumerate → Decide → Assemble → **Instruct** → Verdict.
Instruct is new. It turns the decided plan and the model into a `Manual`, generically, with no domain knowledge in core.

## The Manual contract (every app and the library codes against this)

Add to `core/types.ts`. A pack may add the optional `instruct` hook.

```ts
export type GetHow = "own" | "buy" | "make" | "missing"; // free→own, purchase→buy, recipe→make; blocked/unpriced/notFree→missing

export interface BoxLine {
  partId: string;
  label: string;
  copies: number;
  how: GetHow;
  cents: number | null; // for all copies; null = no price found
  optionId?: string;
  note?: string; // e.g. the option tier, or why it is missing
}

export interface ManualStep {
  n: number; // 1-based
  partIds: string[]; // parts added in this step (siblings with the same parent and category are grouped)
  onto: string | null; // parent part id; null for the root step
  title: string; // from pack.instruct, else generic ("Attach the 2 arms to the body")
  text: string;
  tips: string[];
  how: GetHow;
  scene: {
    solids: Solid[]; // everything built so far, including this step's parts; [] if model unavailable
    highlight: string[]; // partIds drawn as "new" in this step
    explode: [number, number, number]; // mm offset applied to highlighted solids (parent centre → child centre direction)
  };
}

export interface Manual {
  title: string;
  inTheBox: BoxLine[]; // one line per included part, in step order
  materials: ShoppingLine[]; // shared materials and purchases, each counted once (reuse Assemble's shopping list)
  steps: ManualStep[];
}
// Plan gains:  manual: Manual
// PackInput gains (optional):
//   instruct?(part: Part, chosen: Option | null, ctx: { parent: Part | null; siblings: Part[] }): { title?: string; text: string; tips?: string[] }
```

Ordering rule: the root comes first, then a depth-first walk. Siblings are ordered by category order in the pack, then by part id. Parts held back by Confirm are left out.

Laws (add them to the conformance suite and run them with fast-check):

1. Every included part appears in exactly one step.
2. A parent's step comes before its children's steps.
3. Step 1 is the root.
4. Held-back parts appear in neither the steps nor in "in the box".
5. The same input always gives the same manual.
6. `inTheBox` has exactly one line per included part.

## Shapes and placement contract (added 4 Dec, 02:20)

Plain boxes stacked on top of each other make every object look like a robot. A pumpkin must read as round, a hat as a cone on a disc, and bat wings must stick out of the sides. Extend `Shape` in `core/types.ts`. Everything new is optional, so existing packs keep working unchanged:

```ts
export type Primitive =
  | "box"
  | "cylinder"
  | "cone"
  | "sphere"
  | "wedge"
  | "pyramid"
  | "cutout";
export type Anchor = "top" | "bottom" | "left" | "right" | "front" | "back";
export interface Shape {
  w: number;
  h: number;
  d: number; // still the bounding box, in relative units
  kind?: Primitive; // default "box"
  axis?: "x" | "y" | "z"; // cylinder/cone/wedge/pyramid orientation; default "y" (points up)
  outline?: [number, number][]; // cutout only: silhouette in 0..1 of w×h, extruded by d
  anchor?: Anchor; // which face of the parent it attaches to; default "top"
  at?: [number, number]; // position on that face, -1..1 per axis; default centred
  mirror?: boolean; // copies on left/right/front/back anchors go to opposite faces (two wings, two arms)
}
// Solid gains: kind, axis, outline (copied from the shape). center and size stay the bounding box.
```

Rules:

- `center` and `size` remain the bounding box, so the existing contact and touch laws still hold.
- `measure()` uses the real primitive's surface area and volume (cylinder, cone, sphere and so on), so recipe quantities stay honest.
- Children on a side anchor sit flush against that face. Copies with `mirror` alternate left/right (or front/back).
- Primitive geometry goes in a new `core/shapes.ts`, so `core/model.ts` stays at 120 lines or fewer.
- `ui/iso.ts` draws every primitive as a low-poly mesh (cylinder and cone with 12 segments, sphere about 8×6) in the same ink line-art style (`--ink` strokes, `--face` and `--shade` faces). Faces are sorted back to front, with a bold silhouette and light inner edges, and the explode arrow still works.

New laws: every primitive's solid fits inside its bounding box; mirrored copies are symmetric about the parent; each side-anchored child touches its parent's matching face; `measure` is positive and no larger than the box's own area or volume.

## Design rules

Look: Riso "assembly manual" (spec `.kiro/specs/ui-design/`). It replaces the old dark crypt palette and the one-accent-per-surface rule. Detail for app authors: `.kiro/steering/design-system.md`.

- One shared design system lives in `ui/` (tokens plus React components). The library page and both apps import it. Colours come from `ui/tokens.css` only; never write a raw hex colour anywhere else.
- Tokens: `--bg #F4F1EA` (cream page), `--card #FFFDF8`, `--ink #1E2A78` (all text, lines and borders), `--muted #4A5390` (secondary text), `--face #FFFDF8` and `--shade #D9DDF2` (model faces), `--accent #FF5A5F`, `--sel #FF5A5F`, `--sel-fg #111111`, `--num #1E2A78`, `--num-fg #FFFDF8`, `--line 2px`.
- Accent rule: `--sel` and `--accent` appear only on a selected control, the primary button, and accent faces inside a model. Never on headings, borders, panel backgrounds or links. A selected control is also bold (800).
- Forbidden: gradients, glows, blur, drop shadows (one exception: the upload card's hard `6px 6px 0 var(--ink)`), emoji, rounded corners (radius 0; circles use `50%`), a dark palette, a second accent colour per app.
- One type family: Inter Tight (400 to 800). Monospace only for code people copy.
- Page skeleton on every app screen: header (cube logo, "Ossuarium", app name, app switcher), step row (the app's own steps), title row, stage, footer. Container `max-width: 1100px`.
- Stage: 1000×640, the model in the middle, one numbered dot, one straight 2px leader line (no arrowhead) and one callout box per part, at most 4 boxes per side. The engine-drawn model is the default; a pack may supply a hand-drawn SVG and anchors in its `theme` slot.
- Below 1040px the leader lines go away and the callouts become a numbered list under the model, with 24px number circles on the model.
- Accessibility: real buttons, links and inputs; every target at least 44×44px; focus ring `3px solid var(--sel)`; body text at least 4.5:1; Own/Buy/Make is a `role="group"` with `aria-pressed` buttons; the model SVG has `role="img"` and an `aria-label`.
- Show no time or minutes of making. Sample-data fine print says prices are seeded and each shows its source and date, never "placeholder".
- `ui/ManualView` renders a manual. It prints ink on white A4 or Letter pages with line-art isometric box diagrams: earlier parts muted, the new part bold, large step numbers, and "×2" callouts. Keep the text short.
- No engine-speak in the main UI. No REPLAYED or SEEDED badges, no "prices come from the pack". Price provenance (source, date, kind) still has to exist; show it in a small ⓘ popover on the price, which still satisfies `evidence.md`.
- Every sample flow reaches a finished manual in under 60 seconds of clicking. Both mobile and desktop must work.

## Who owns what (avoid editing another workstream's files)

| Workstream           | Owns                                                           |
| -------------------- | -------------------------------------------------------------- |
| Engine (Instruct)    | `core/**`, `.kiro/specs/skeleton/**`                           |
| Design system        | `ui/**`                                                        |
| Closet Necromancer   | `apps/closet-necromancer/**`, `packs/costume/**`               |
| Paper Haunt          | `apps/paper-haunt/**`, `packs/papercraft/**`                    |
| Library page         | `apps/site/**`, `packs/example/**`, `scripts/new-pack.mjs`     |
| Deploy + live reader | `api/**`, `vercel.json`, `scripts/build-site.mjs`, `server/**` |
| Story + docs         | `README.md`, `docs/**`, other `.kiro/steering/*.md`            |

## Done means

`npm run typecheck`, `npm run lint`, `npm test` and `npm run conformance` all pass. Tick the matching boxes in the workstream's `tasks.md` only when their tests pass. Commit with a clear message. Honesty rules in `evidence.md` and `docs/HONESTY.md` still apply: no invented numbers, no "live prices" for seeded data.
