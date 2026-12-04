import type { ReactNode } from "react";
import { ANCHORS, PRIMITIVES } from "skeleton-key";
import { CodeBlock, Highlighted } from "../Code";
import { QUICKSTART } from "../sources";

type Row = [name: string, type: string, note: ReactNode];
interface Entry {
  id: string;
  name: string;
  sig: string;
  about: ReactNode;
  rows?: Row[];
  rowsTitle?: string;
}

const ANCHOR_NAMES = Object.keys(ANCHORS);

const ENTRIES: Entry[] = [
  {
    id: "api-runpipeline",
    name: "runPipeline",
    sig: `runPipeline(args: {
  pack: Pack; picture: unknown; settings: Settings;
  price?: (key: string) => Price | null;
  reader?: Reader; confirmed?: string[];
}): Promise<{ plan: Plan; parts: Part[] }>`,
    about: (
      <>
        All 8 steps in one call. Parts below 0.6 stay out of the plan unless their ids are in <code>confirmed</code>. Without a{" "}
        <code>reader</code> it uses the pack's own.
      </>
    ),
  },
  {
    id: "api-createsession",
    name: "createSession",
    sig: `createSession(opts: {
  pack: Pack; settings: Settings;
  price?: (key: string) => Price | null; // default: no price found
  reader?: Reader;                       // default: pack.reader
}): Session`,
    about: "A session holds the parts and settings between edits, and re-runs Enumerate only for parts whose inputs changed. Apps use it for the Confirm step.",
    rowsTitle: "Session",
    rows: [
      ["read(picture)", "Promise<void>", "Read: runs the reader (15 s timeout) and replaces the parts."],
      ["parts()", "Part[]", "The current parts, with needsConfirm resolved by confirmations."],
      ["confirmPart(id)", "void", "Counts a part that was below 0.6."],
      ["addPart(p) / removePart(id) / renamePart(id, label)", "Part / void", "Edits by the user. A removed part's children move up to its parent."],
      ["setParts(parts)", "void", "Replaces the parts without reading."],
      ["setSettings(patch) / setPrice(fn)", "void", "Skill, height, budget, maxMakes, own; or a new price function."],
      ["plan()", "Plan", "Model, Enumerate, Decide, Assemble, Instruct and Verdict. Throws TreeError on a bad tree."],
    ],
  },
  {
    id: "api-definepack",
    name: "definePack",
    sig: `definePack(input: PackInput): Pack`,
    about: (
      <>
        Checks the pack and fills the defaults (<code>objective</code>, <code>judge</code>, <code>reader</code>, <code>links</code>). It runs{" "}
        <code>options()</code> over every sample part and throws a <code>PackError</code> naming the field, for example a priced option without a
        source and date.
      </>
    ),
    rowsTitle: "PackInput",
    rows: [
      ["id, name", "string", "Required."],
      ["categories", "Record<string, { label; kinds: Kind[] }>", "Required. Kind is purchase, recipe or free."],
      ["shapes", "Record<string, Shape | null>", "Required, one per category. null means no solid (glue, finish)."],
      ["skillScale", "Record<1…5, { label; example }>", "Required."],
      ["options(part, ctx)", "RawOption[]", "Required. ctx has price(key), settings, parent, children and solid."],
      ["verdict(plan)", "string", "Required. The one-line answer."],
      ["samples", "Sample[]", "Required, at least 1: id, name, picture, reading and prices."],
      ["recipes", "Record<string, Recipe>", "Required when any option is a recipe. Quantity comes from the solid's area or volume."],
      ["instruct(part, chosen, ctx)", "InstructText", "Optional. Step wording; see below."],
      ["objective, judge, reader, links, realise, theme", "…", "Optional, with core defaults. objective defaults to integer cents, lower is better."],
    ],
  },
  {
    id: "api-manual",
    name: "Manual",
    sig: `interface Manual {
  title: string;
  inTheBox: BoxLine[];        // one line per included part, in step order
  materials: ShoppingLine[];  // shared materials and purchases, each counted once
  steps: ManualStep[];
}
type GetHow = "own" | "buy" | "make" | "missing";`,
    about: (
      <>
        <code>plan.manual</code>, written by Instruct. Steps start at the root and walk the tree depth first; siblings with the same parent,
        category and <code>how</code> share a step. Parts waiting for confirmation are left out.
      </>
    ),
    rowsTitle: "BoxLine and ManualStep",
    rows: [
      ["BoxLine.how", "GetHow", "free → own, purchase → buy, recipe → make; blocked, unpriced or not free → missing."],
      ["BoxLine.cents", "number | null", "For all copies. null means no price found; it is never estimated."],
      ["BoxLine.copies, label, note", "number, string, string?", "note is the option tier, or why the part is missing."],
      ["ManualStep.n, title, text, tips", "number, string, string, string[]", "n starts at 1. Wording comes from instruct, or a generic sentence."],
      ["ManualStep.partIds, onto", "string[], string | null", "The parts added and the part they attach to (null for step 1)."],
      ["ManualStep.scene", "{ solids, highlight, explode }", "Everything built so far, the new parts, and an mm offset to draw them pulled out."],
    ],
  },
  {
    id: "api-instruct",
    name: "instruct hook",
    sig: `instruct?(part: Part, chosen: Option | null, ctx: {
  parent: Part | null;   // the part this step attaches to
  siblings: Part[];      // the other parts in the same step
}): { title?: string; text: string; tips?: string[] }`,
    about: "Optional. Called with each step's first part. Core still decides the order, the grouping and the drawings; the hook only writes the words. Empty text throws a PackError.",
  },
  {
    id: "api-shape",
    name: "Shape",
    sig: `interface Shape {
  w: number; h: number; d: number;  // bounding box, relative units
  kind?: Primitive;                 // default "box"
  axis?: "x" | "y" | "z";           // default "y" (points up)
  outline?: [number, number][];     // cutout only: silhouette in 0..1 of w × h
  anchor?: Anchor;                  // face of the parent; default "top"
  at?: [number, number];            // position on that face, -1..1; default centred
  mirror?: boolean;                 // copies alternate to the opposite face
}`,
    about: "The model scales the whole tree to the requested height, so only proportions matter. center and size on each Solid stay the bounding box; area and volume use the real primitive.",
    rowsTitle: "Values",
    rows: [
      ["Primitive", PRIMITIVES.map((p) => `"${p}"`).join(" | "), "Drawn as low-poly line art in the manual."],
      ["Anchor", ANCHOR_NAMES.map((a) => `"${a}"`).join(" | "), "Side anchors sit flush against that face of the parent."],
    ],
  },
];

export function ApiRef() {
  return (
    <section id="api" className="api wrap" aria-labelledby="api-title" tabIndex={-1}>
      <header className="section-head section-head--side">
        <h2 id="api-title">API reference</h2>
        <p>
          Import the engine as <code>skeleton-key</code> and the React components as <code>skeleton-key/ui</code>. Money is integer cents, skill
          is 1 to 5 and models are in millimetres.
        </p>
      </header>
      <div className="api__grid">
        <nav className="api__toc" aria-label="API reference">
          <ul>
            <li>
              <a href="#api-quickstart">Quick start</a>
            </li>
            {ENTRIES.map((e) => (
              <li key={e.id}>
                <a href={`#${e.id}`}>{e.name}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="api__entries">
          <article id="api-quickstart" className="api__entry">
            <h3>Quick start</h3>
            <p>From a pack and one of its samples to a printable manual.</p>
            <CodeBlock source={QUICKSTART.source} file="quickstart.ts" />
          </article>
          {ENTRIES.map((e) => (
            <article key={e.id} id={e.id} className="api__entry">
              <h3>
                <code>{e.name}</code>
              </h3>
              <pre className="api__sig">
                <Highlighted source={e.sig} />
              </pre>
              <p>{e.about}</p>
              {e.rows && (
                <div className="api__table-wrap">
                  <table className="api__table">
                    <caption>{e.rowsTitle}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Name</th>
                        <th scope="col">Type</th>
                        <th scope="col">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {e.rows.map(([n, t, note]) => (
                        <tr key={n}>
                          <th scope="row">
                            <code>{n}</code>
                          </th>
                          <td>
                            <code>{t}</code>
                          </td>
                          <td>{note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
