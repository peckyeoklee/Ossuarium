import { useMemo, useState, type Dispatch } from "react";
import { formatDollars, type Model, type PartResult, type Price, type ShoppingLine, type Skill } from "../../../../core/index";
import pack, { previewSolids, type PaperPart, type Tool } from "../../../../packs/papercraft";
import { ExplainPanel } from "../../../hero/ExplainPanel";
import { MeshView } from "../../../hero/MeshView";
import type { Solid as MeshSolid } from "../../../hero/mesh";
import type { Action, Dissected, Setup } from "../flow";
import { useSolution, type Solution } from "../solve";
import { copy, crayon, STATUS_COLOR } from "../theme";

const SKILLS: Skill[] = [1, 2, 3, 4, 5];
const HEIGHTS = [100, 150, 200];

function Segmented<V extends string | number>(props: { label: string; values: readonly V[]; value: V; name: (v: V) => string; onPick: (v: V) => void }) {
  return (
    <fieldset className="control">
      <legend>{props.label}</legend>
      <div className="segmented">
        {props.values.map((v) => (
          <button key={v} aria-pressed={v === props.value} onClick={() => props.onPick(v)}>
            {props.name(v)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Controls({ setup, parts, dispatch }: { setup: Setup; parts: number; dispatch: Dispatch<Action> }) {
  const set = (patch: Partial<Setup>) => dispatch({ type: "setup", patch });
  const limit = setup.maxMakes ?? parts;
  const [budgetText, setBudgetText] = useState(setup.budget === undefined ? "" : (setup.budget / 100).toFixed(2));
  const setBudget = (text: string) => {
    setBudgetText(text);
    const n = Number(text);
    if (text.trim() === "") set({ budget: undefined });
    else if (Number.isFinite(n) && n >= 0) set({ budget: Math.round(n * 100) });
  };
  return (
    <aside className="controls">
      <Segmented label={copy.ageBand!} values={SKILLS} value={setup.skill} name={(v) => pack.skillScale[v].label} onPick={(skill) => set({ skill })} />
      <label className="control">
        <span className="legend">
          {copy.maxMakes} <output>{setup.maxMakes === undefined ? "no limit" : `${limit} of ${parts}`}</output>
        </span>
        <input
          type="range"
          min={0}
          max={parts}
          step={1}
          value={limit}
          aria-label={copy.maxMakes}
          onChange={(e) => {
            const n = Number(e.target.value);
            set({ maxMakes: n >= parts ? undefined : n });
          }}
        />
      </label>
      <Segmented label={copy.height!} values={HEIGHTS} value={setup.heightMm} name={(v) => `${v / 10} cm`} onPick={(heightMm) => set({ heightMm })} />
      <label className="control">
        <span className="legend">{copy.budget} (USD, empty = no limit)</span>
        <input className="budget" inputMode="decimal" value={budgetText} placeholder="no limit" onChange={(e) => setBudget(e.target.value)} />
      </label>
    </aside>
  );
}

const statusOf = (r: PartResult): keyof typeof STATUS_COLOR =>
  r.status === "chosen" ? (r.option.kind === "recipe" ? "make" : "buy") : "stuck";

function badge(r: PartResult): string {
  switch (r.status) {
    case "chosen":
      return r.option.kind === "recipe" ? "Make" : r.option.kind === "purchase" ? "Buy" : "Own";
    case "blocked":
      return "Too hard";
    case "unpriced":
      return "No price";
    case "notFree":
      return "Not free";
    case "needsConfirm":
      return "Check";
  }
}

function summary(r: PartResult): string {
  switch (r.status) {
    case "chosen":
      return `${r.option.tier}${r.option.cost === null ? "" : `, ${formatDollars(r.option.cost)}`}`;
    case "blocked":
      return `needs ${pack.skillScale[r.lowestSkillNeeded].label}`;
    case "unpriced":
      return "no price found";
    case "notFree":
      return `budget is 0; cheapest is ${formatDollars(r.gapCents)}`;
    case "needsConfirm":
      return "waiting for you to confirm";
  }
}

function why(r: PartResult): string[] {
  if (r.status === "needsConfirm") return ["The reader was not sure about this part. Go back and confirm it."];
  const lines: string[] = [];
  if (r.status === "chosen") {
    lines.push(`Chosen: ${r.option.tier} (${r.option.kind === "recipe" ? "make" : "buy"}), for ${pack.skillScale[r.option.skill].label}.`);
    if (r.option.kind === "recipe") lines.push("Card is shared by every part you make, so the shopping list counts it once.");
    if (r.option.price) lines.push(`Price: ${priceText(r.option.price)}.`);
  }
  for (const e of r.excluded) lines.push(`Not ${e.option.tier}: ${e.reason}.`);
  if (r.status === "blocked") lines.push(`Every way to build it needs ${pack.skillScale[r.lowestSkillNeeded].label} or older.`);
  return lines;
}

const priceText = (p: Price) => `${formatDollars(p.cents)} ${p.currency}, ${p.kind}, ${p.source}, captured ${p.capturedAt}`;

function PartList({ plan, parts }: { plan: Solution["plan"]; parts: readonly PaperPart[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <ul className="part-list">
      {plan.parts.map((r) => {
        const part = parts.find((p) => p.id === r.partId)!;
        const open = openId === r.partId;
        const colour = STATUS_COLOR[statusOf(r)];
        return (
          <li key={r.partId} style={{ borderColor: colour }}>
            <button className="part-row" aria-expanded={open} onClick={() => setOpenId(open ? null : r.partId)}>
              <span className="tier" style={{ background: colour }}>
                {badge(r)}
              </span>
              <span className="part-name">
                <span className="swatch" style={{ background: crayon(part.category as Tool) }} /> {part.label}
              </span>
              <span className="part-option">{summary(r)}</span>
            </button>
            {open && <ExplainPanel title={`Why this for ${part.label}?`} lines={why(r)} />}
          </li>
        );
      })}
    </ul>
  );
}

function lineLabel(l: ShoppingLine): string {
  if (!l.key.startsWith("material:")) return l.label;
  const recipe = pack.recipes?.[l.key.slice("material:".length)];
  return recipe ? `A4 card × ${l.qty} ${l.qty === 1 ? "sheet" : "sheets"} (estimated from the part sizes)` : l.label;
}

export function Shopping({ plan, parts }: { plan: Solution["plan"]; parts: readonly PaperPart[] }) {
  const unpriced = plan.parts.filter((r) => r.status === "unpriced");
  return (
    <section className="shopping">
      <h2>Shopping list</h2>
      <p className="note">{copy.seededPrices}</p>
      <ul>
        {plan.shopping.map((l) => (
          <li key={l.key}>
            <span className="shop-name">{lineLabel(l)}</span>
            <span className="shop-cents">{formatDollars(l.cents)}</span>
            <span className="shop-evidence">
              <span className="tag">{l.price.kind}</span> {l.price.source}, <a href={l.price.url}>{l.price.url}</a>, captured {l.price.capturedAt}
            </span>
          </li>
        ))}
        {unpriced.map((r) => (
          <li key={r.partId} className="is-unpriced">
            <span className="shop-name">{parts.find((p) => p.id === r.partId)?.label ?? r.partId}</span>
            <span className="shop-cents">no price found</span>
          </li>
        ))}
      </ul>
      <p className="shop-total">
        Total <strong>{formatDollars(plan.totalCents)}</strong>
        {plan.unpriced > 0 && <> + {plan.unpriced} with no price found</>}
        {plan.sharedSavings > 0 && <> · shared card saves {formatDollars(plan.sharedSavings)}</>}
        {plan.overage ? <> · {formatDollars(plan.overage)} over budget</> : null}
      </p>
      <p className="note">Also needed and not priced: scissors and a glue stick.</p>
    </section>
  );
}

/** The engine's own box model (core model step), as solids the hero viewer can turn. */
function boxSolids(model: Model, parts: readonly PaperPart[]): MeshSolid[] {
  return model.solids.map((s) => {
    const [cx, cy, cz] = s.center;
    const [w, h, d] = s.size.map((v) => v / 2) as [number, number, number];
    const p = (x: number, y: number, z: number) => ({ x: cx + x * w, y: cy + y * h, z: cz + z * d });
    const part = parts.find((q) => q.id === s.partId);
    return {
      partId: `${s.partId}#${s.copy}`,
      label: part?.label ?? s.partId,
      tint: part ? crayon(part.category as Tool) : "#999999",
      faces: [
        { poly: [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], front: true },
        { poly: [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)] },
        { poly: [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)] },
        { poly: [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)] },
        { poly: [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)] },
        { poly: [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)] },
      ],
    };
  });
}

function PaperModel({ solution }: { solution: Solution }) {
  const [view, setView] = useState<"paper" | "boxes">("paper");
  const paper = useMemo(() => previewSolids(solution.build), [solution.build]);
  const model = solution.plan.model;
  const boxes = useMemo(() => (model === "model unavailable" ? [] : boxSolids(model, solution.build.parts)), [model, solution.build.parts]);
  const solids = view === "paper" ? paper : boxes;
  return (
    <figure className="paper-model">
      <div className="segmented model-toggle">
        <button aria-pressed={view === "paper"} onClick={() => setView("paper")}>
          Folded paper
        </button>
        <button aria-pressed={view === "boxes"} onClick={() => setView("boxes")}>
          Engine box model
        </button>
      </div>
      {solids.length > 0 ? (
        <MeshView solids={solids} label={`${copy.previewTitle}: ${solids.map((s) => s.label).join(", ")}. ${copy.previewHint}.`} />
      ) : (
        <p className="note">{view === "paper" ? "Nothing to fold: every part is a craft supply." : "model unavailable"}</p>
      )}
      <figcaption>
        <strong>{view === "paper" ? copy.previewTitle : "Engine box model"}</strong>
        <span>{view === "paper" ? `Only the parts you make are shown. ${copy.previewHint}` : `Boxes from the pack's shape priors, scaled to ${solution.settings.heightMm / 10} cm.`}</span>
      </figcaption>
    </figure>
  );
}

function Result({ solution }: { solution: Solution }) {
  const { plan, paper } = solution;
  return (
    <div className="plan-top">
      <PaperModel solution={solution} />
      <div className="plan-summary">
        <header className={`verdict${paper.ok ? "" : " is-bad"}`}>
          <h2>{plan.verdict}</h2>
          <p>{paper.headline}</p>
          {paper.reasons.length > 0 && (
            <ul className="reasons">
              {paper.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
        </header>
        <PartList plan={plan} parts={solution.build.parts} />
        <Shopping plan={plan} parts={solution.build.parts} />
      </div>
    </div>
  );
}

export function Plan({ flow, setup, dispatch }: { flow: Dissected; setup: Setup; dispatch: Dispatch<Action> }) {
  const solution = useSolution(flow, setup);
  return (
    <div className="plan">
      <div className="plan-head">
        <h1>
          {copy.planTitle}
          {flow.sample && <span className="tag">{copy.seeded}</span>}
        </h1>
      </div>
      <Controls setup={setup} parts={flow.parts.length} dispatch={dispatch} />
      <section className="plan-main">
        <Result solution={solution} />
        <p className="note">Slide the pieces to cut and fold, or change the age band, and watch each part switch between make and buy. Tap a part to see why.</p>
      </section>
      <nav className="steps-nav">
        <button className="ghost" onClick={() => dispatch({ type: "go", step: "check" })}>
          Back to the parts
        </button>
        <button className="primary" disabled={!solution.paper.ok} onClick={() => dispatch({ type: "go", step: "print" })}>
          Print the sheets
        </button>
      </nav>
    </div>
  );
}
