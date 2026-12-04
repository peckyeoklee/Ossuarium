import { useMemo, type Dispatch } from "react";
import type {
  GetHow,
  ManualStep,
  Plan,
  ShoppingLine,
  Skill,
  Solid,
} from "../../../../core/types";
import { Button } from "../../../../ui/Button";
import { IsoDiagram } from "../../../../ui/IsoDiagram";
import { PriceInfo } from "../../../../ui/PriceInfo";
import { linesFor, money, NO_PRICE } from "../../../../ui/price";
import { TitleRow } from "../../../../ui/shell";
import { Stage, type StageItem } from "../../../../ui/StageView";
import pack, {
  drawings,
  layoutSheets,
  previewSolids,
  renderPartSvg,
  renderSheetSvg,
  sheetsText,
  type PaperBuild,
} from "../../../../packs/papercraft";
import { MeshView } from "../hero/MeshView";
import type { Action, Dissected, Setup } from "../flow";
import { useSolution, type Solution } from "../solve";
import { copy } from "../theme";

// A paper decoration is looked at from the front, where its face (eyes, mouth) is glued. Turning the drawing
// 35 degrees puts that face towards the reader instead of on the round body's edge.
const FRONT_YAW = 35;

const HOW_WORDS: Record<GetHow, string> = {
  own: "You have it",
  buy: "Bought, glued on",
  make: "Cut from card, folded and glued",
  missing: "Not available yet",
};

const SKILLS: Skill[] = [1, 2, 3, 4, 5];
const AGE_SHORT: Record<Skill, string> = {
  1: "5–6",
  2: "7–8",
  3: "9–10",
  4: "11+",
  5: "Adult",
};
const HEIGHTS = [80, 100, 120, 150];

const svgUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const sizeOf = (svg: string) => {
  const m = /width="([\d.]+)mm" height="([\d.]+)mm"/.exec(svg);
  return m ? { w: Number(m[1]), h: Number(m[2]) } : { w: 50, h: 50 };
};

function Segmented<V extends string | number>(props: {
  label: string;
  values: readonly V[];
  value: V;
  name: (v: V) => string;
  title?: (v: V) => string;
  onPick: (v: V) => void;
}) {
  return (
    <fieldset className="ph-control">
      <legend>{props.label}</legend>
      <div className="ph-seg">
        {props.values.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === props.value}
            title={props.title?.(v)}
            onClick={() => props.onPick(v)}
          >
            {props.name(v)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** A price shown only with where it came from (the ⓘ popover); never estimated. */
function Price({
  cents,
  lines,
  label,
}: {
  cents: number | null;
  lines: readonly ShoppingLine[];
  label: string;
}) {
  return (
    <span className="ph-price">
      {cents === null ? (
        <span className="ph-price__none">{NO_PRICE}</span>
      ) : (
        <span>{money(cents)}</span>
      )}
      {lines.length > 0 && (
        <PriceInfo
          label={label}
          sources={lines.map((l) => ({
            label: lines.length > 1 ? lineLabel(l) : undefined,
            price: l.price,
          }))}
        />
      )}
    </span>
  );
}

const isCard = (l: ShoppingLine) => l.key === "material:card";
/** The card to buy is the engine's estimate from the parts' surface; the sheets are what the layout prints. */
const cardNote = (qty: number, sheets: number) =>
  sheets > 0 && qty > sheets
    ? `thin card (160–220 gsm): ${sheets} to print on, ${qty - sheets} spare`
    : "thin card (160–220 gsm) to print on";
function lineLabel(l: ShoppingLine): string {
  if (isCard(l)) return `A4 card, ${l.qty} ${l.qty === 1 ? "sheet" : "sheets"}`;
  const tier = /\(([^)]+)\)$/.exec(l.label)?.[1];
  return tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : l.label;
}

function InTheBox({ plan, sheets }: { plan: Plan; sheets: number }) {
  const card = plan.shopping.filter(isCard);
  const supplies = plan.shopping.filter((l) => !isCard(l));
  const unpriced = plan.manual.inTheBox.filter(
    (l) => l.how === "missing" && l.note === NO_PRICE,
  );
  return (
    <section className="ph-box" aria-labelledby="box-title">
      <h2 id="box-title">In the box</h2>
      <ul className="ph-box__list">
        {sheets > 0 && (
          <li>
            <span className="ph-box__what">
              Printed sheets{" "}
              <span className="ph-box__note">
                {sheetsText(sheets)}, at the end of this manual
              </span>
            </span>
          </li>
        )}
        {card.map((l) => (
          <li key={l.key}>
            <span className="ph-box__what">
              {lineLabel(l)}{" "}
              <span className="ph-box__note">{cardNote(l.qty, sheets)}</span>
            </span>
            <Price cents={l.cents} lines={[l]} label={lineLabel(l)} />
          </li>
        ))}
        {supplies.map((l) => (
          <li key={l.key}>
            <span className="ph-box__what">
              {lineLabel(l)}{" "}
              <span className="ph-box__note">bought, to glue on</span>
            </span>
            <Price cents={l.cents} lines={[l]} label={lineLabel(l)} />
          </li>
        ))}
        {unpriced.map((l) => (
          <li key={l.partId}>
            <span className="ph-box__what">
              {l.label} <span className="ph-box__note">to buy</span>
            </span>
            <Price cents={null} lines={[]} label={l.label} />
          </li>
        ))}
        <li>
          <span className="ph-box__what">
            Glue stick, scissors, a ruler{" "}
            <span className="ph-box__note">assumed: you have these</span>
          </span>
          <span className="ph-price ph-price__none">not priced</span>
        </li>
      </ul>
      {plan.shopping.length > 0 && (
        <p className="ph-box__total">
          <span>Total</span>
          <Price
            cents={plan.totalCents}
            lines={plan.shopping}
            label="everything in the box"
          />
          {plan.unpriced > 0 && (
            <span className="ph-box__note">
              plus {plan.unpriced} with no price found
            </span>
          )}
        </p>
      )}
    </section>
  );
}

function Basics() {
  return (
    <section className="ph-basics" aria-labelledby="basics-title">
      <h2 id="basics-title">Before you start</h2>
      <ol>
        <li>
          <span>
            <strong>Print</strong> the sheets on A4 card at 100% scale. The 50
            mm line on each sheet should measure 50 mm.
          </span>
        </li>
        <li>
          <span>
            <strong>Cut</strong> along the solid lines{" "}
            <svg viewBox="0 0 48 8" aria-hidden="true">
              <line x1="2" y1="4" x2="46" y2="4" className="ph-key-cut" />
            </svg>
          </span>
        </li>
        <li>
          <span>
            <strong>Fold</strong> on the dashed lines{" "}
            <svg viewBox="0 0 48 8" aria-hidden="true">
              <line x1="2" y1="4" x2="46" y2="4" className="ph-key-fold" />
            </svg>
            . Score them first with an empty pen and a ruler.
          </span>
        </li>
        <li>
          <span>
            <strong>Glue</strong> each grey tab{" "}
            <svg viewBox="0 0 48 8" aria-hidden="true">
              <rect x="2" y="1" width="44" height="6" className="ph-key-tab" />
            </svg>{" "}
            under the edge with its matching letter.
          </span>
        </li>
      </ol>
    </section>
  );
}

function Nets({
  step,
  build,
  plan,
}: {
  step: ManualStep;
  build: PaperBuild;
  plan: Plan;
}) {
  // twins with the same net (two ears) show once, as "cut 2"
  const nets: { id: string; svg: string; labels: string[] }[] = [];
  for (const id of step.partIds) {
    const svg = renderPartSvg(build, id);
    if (!svg) continue;
    const label = build.parts.find((p) => p.id === id)?.label ?? id;
    const key = (x: string) => x.replace(/>[^<]*</g, "><");
    const same = nets.find((n) => key(n.svg) === key(svg));
    if (same) same.labels.push(label);
    else nets.push({ id, svg, labels: [label] });
  }
  if (nets.length > 0) {
    return (
      <div className="ph-nets">
        {nets.map((n) => {
          const { w, h } = sizeOf(n.svg);
          return (
            <figure key={n.id} className="ph-net">
              <img
                src={svgUrl(n.svg)}
                alt={`Cut-out pattern for ${n.labels.join(" and ")}`}
                style={{
                  width: `${(w * 0.45).toFixed(1)}mm`,
                  aspectRatio: `${w} / ${h}`,
                }}
              />
              <figcaption>
                {n.labels.length > 1
                  ? `${n.labels.join(" and ")}: cut ${n.labels.length}`
                  : n.labels[0]}
              </figcaption>
            </figure>
          );
        })}
      </div>
    );
  }
  const r = plan.parts.find((x) => x.partId === step.partIds[0]);
  const what = r?.status === "chosen" ? r.option.tier : null;
  return (
    <p className="ph-nets ph-nets--none">
      {what
        ? `Nothing to cut: use the ${what}.`
        : "Nothing to cut for this step."}
    </p>
  );
}

function Steps({ plan, build }: { plan: Plan; build: PaperBuild }) {
  const name = (id: string) =>
    build.parts.find((p) => p.id === id)?.label ?? id;
  return (
    <ol className="ph-steps">
      {plan.manual.steps.map((s) => (
        <li key={s.n} className="ph-step">
          <div className="ph-step__head">
            <span className="ph-step__n" aria-hidden="true">
              {s.n}
            </span>
            <div>
              <h3>
                <span className="sk-visually-hidden">Step {s.n}: </span>
                {s.title}
              </h3>
              <p>{s.text}</p>
              {s.tips.map((t) => (
                <p key={t} className="ph-step__tip">
                  {t}
                </p>
              ))}
            </div>
          </div>
          <div className="ph-step__art">
            <div className="ph-step__iso">
              <IsoDiagram
                solids={s.scene.solids}
                highlight={s.scene.highlight}
                explode={s.scene.explode}
                yaw={FRONT_YAW}
                title={
                  s.onto
                    ? `Step ${s.n}: ${s.partIds.map(name).join(", ")} going onto the ${name(s.onto).toLowerCase()}`
                    : `Step ${s.n}: the ${s.partIds.map(name).join(", ").toLowerCase()}`
                }
              />
            </div>
            <Nets step={s} build={build} plan={plan} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function Preview({ solution }: { solution: Solution }) {
  const solids = useMemo(() => previewSolids(solution.build), [solution.build]);
  const bought = solids.some((s) => s.standIn);
  return (
    <figure className="ph-preview">
      {solids.length > 0 ? (
        <MeshView
          solids={solids}
          label={`The folded decoration: ${solids.map((s) => s.label).join(", ")}. ${copy.previewHint}.`}
        />
      ) : (
        <p className="ph-preview__none">
          Nothing to fold: every part is a craft supply.
        </p>
      )}
      <figcaption>
        Folded from the sheets. {copy.previewHint}.
        {bought && " Grey parts are bought."}
      </figcaption>
    </figure>
  );
}

const lastSolids = (plan: Plan): Solid[] =>
  plan.manual.steps[plan.manual.steps.length - 1]?.scene.solids ?? [];

export function Make({
  flow,
  setup,
  dispatch,
}: {
  flow: Dissected;
  setup: Setup;
  dispatch: Dispatch<Action>;
}) {
  const solution = useSolution(flow, setup);
  const { plan, build, paper } = solution;
  const title =
    drawings.find((d) => d.id === flow.sample)?.title ?? "Your decoration";
  const sheets = useMemo(
    () => (paper.ok ? layoutSheets(build) : []),
    [paper.ok, build],
  );
  const set = (patch: Partial<Setup>) => dispatch({ type: "setup", patch });
  const boxItems: StageItem[] = plan.manual.inTheBox.map((l, i) => ({
    id: l.partId,
    n: i + 1,
    name: l.label,
    sub: `${l.copies > 1 ? `${l.copies} copies. ` : ""}${HOW_WORDS[l.how]}`,
    // a made part's cents are the shared card, counted once in "In the box"; repeating it per part would add up wrong
    right:
      l.how === "make" ? (
        <span className="ph-price__none">from the card</span>
      ) : (
        <Price
          cents={l.cents}
          lines={linesFor(l.partId, plan.shopping)}
          label={l.label}
        />
      ),
  }));

  return (
    <div className="ph-make">
      <div className="sk-no-print">
        <TitleRow id="make-title" title={title} sub={plan.verdict} />
        <Stage
          label={`The finished ${title.toLowerCase()}, with its parts numbered`}
          model={{ solids: lastSolids(plan), yaw: FRONT_YAW }}
          items={boxItems}
        />
      </div>
      <section
        className="ph-top sk-no-print"
        aria-label="Age, height and printing"
      >
        <div className="ph-top__text">
          <div className="ph-controls">
            <Segmented
              label="Age"
              values={SKILLS}
              value={setup.skill}
              name={(v) => AGE_SHORT[v]}
              title={(v) => pack.skillScale[v].example}
              onPick={(skill) => set({ skill })}
            />
            <Segmented
              label="Height"
              values={HEIGHTS}
              value={setup.heightMm}
              name={(v) => `${v / 10} cm`}
              onPick={(heightMm) => set({ heightMm })}
            />
          </div>
          {!paper.ok && (
            <div className="ph-alert" role="alert">
              <p>
                <strong>{paper.headline}.</strong>
              </p>
              <ul>
                {paper.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="ph-row">
            <Button
              variant="primary"
              size="lg"
              disabled={!paper.ok}
              onClick={() => window.print()}
            >
              Print the manual and sheets
            </Button>
            <Button
              variant="ghost"
              onClick={() => dispatch({ type: "go", step: "check" })}
            >
              Back to the parts
            </Button>
          </div>
          {paper.ok && (
            <p className="ph-fine">
              {paper.sheets > 0
                ? `The patterns print on ${sheetsText(paper.sheets)}. ${copy.printHint}`
                : paper.headline}
            </p>
          )}
        </div>
        <Preview solution={solution} />
      </section>

      <article className="ph-manual" aria-label={`Manual: ${title}`}>
        <header className="ph-cover">
          <div className="ph-cover__text">
            <p className="ph-cover__kicker">Paper Haunt cut-out manual</p>
            <h2 className="ph-cover__title">{title}</h2>
            <p className="ph-cover__meta">
              {pack.skillScale[setup.skill].label} · {setup.heightMm / 10} cm
              tall · {plan.manual.steps.length} steps
            </p>
          </div>
          <div className="ph-cover__art">
            <IsoDiagram
              variant="hero"
              yaw={FRONT_YAW}
              solids={lastSolids(plan)}
              title={`The finished ${title.toLowerCase()}`}
            />
          </div>
        </header>
        <div className="ph-manual__intro">
          <InTheBox plan={plan} sheets={paper.ok ? paper.sheets : 0} />
          <Basics />
        </div>
        <Steps plan={plan} build={build} />
      </article>

      {sheets.length > 0 && (
        <section className="ph-sheets" aria-labelledby="sheets-title">
          <h2 id="sheets-title" className="sk-no-print">
            Cut-out sheets
          </h2>
          {sheets.map((sheet, i) => {
            const heading = `Paper Haunt · ${title} · sheet ${i + 1} of ${sheets.length} · print at 100% on A4 card`;
            return (
              <div key={i} className="ph-sheet">
                <img
                  src={svgUrl(renderSheetSvg(sheet, { heading }))}
                  alt={`Sheet ${i + 1} of ${sheets.length}: ${sheet.placements.map((p) => p.label).join(", ")}`}
                />
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
