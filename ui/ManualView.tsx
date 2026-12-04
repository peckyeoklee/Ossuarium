import { useId } from "react";
import type { BoxLine, GetHow, Manual, ManualStep, ShoppingLine, Solid } from "../core/types";
import { Button } from "./Button";
import { HowBadge } from "./HowBadge";
import { IsoDiagram } from "./IsoDiagram";
import { PriceInfo } from "./PriceInfo";
import { formatDay, HOW_LABEL, linesFor, money, NO_PRICE } from "./price";
import type { Accent } from "./theme";

export interface ManualViewProps {
  manual: Manual;
  /** sets data-accent on the manual; otherwise it inherits the page's accent. */
  accent?: Accent;
  /** names a part id; defaults to the part's "In the box" label. */
  partLabel?: (partId: string) => string;
  /** replaces window.print() for the Print button. */
  onPrint?: () => void;
  /** hide the screen-only toolbar with the Print button (default false). */
  hideToolbar?: boolean;
  className?: string;
}

const HOW_ORDER: GetHow[] = ["make", "buy", "own", "missing"];
const HOW_COUNT: Record<GetHow, (n: number) => string> = {
  make: (n) => `${n} to make`,
  buy: (n) => `${n} to buy`,
  own: (n) => `${n} you own`,
  missing: (n) => `${n} missing`,
};
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The scene with the most solids: the last step's scene holds everything built so far. */
function finalSolids(steps: readonly ManualStep[]): Solid[] {
  let best: Solid[] = [];
  for (const s of steps) if (s.scene.solids.length >= best.length) best = s.scene.solids;
  return best;
}

function partSolids(partId: string, all: readonly Solid[], steps: readonly ManualStep[]): Solid[] {
  const pick = (solids: readonly Solid[]) => solids.filter((s) => s.partId === partId).sort((a, b) => a.copy - b.copy).slice(0, 1);
  const own = pick(all);
  if (own.length) return own;
  for (const s of steps) {
    const found = pick(s.scene.solids);
    if (found.length) return found;
  }
  return [];
}

function PriceTag({ cents, lines, label }: { cents: number | null; lines: readonly ShoppingLine[]; label: string }) {
  return (
    <span className="sk-price">
      {cents === null ? <span className="sk-price__none">{NO_PRICE}</span> : <span className="sk-price__amount">{money(cents)}</span>}
      {lines.length > 0 && <PriceInfo label={label} sources={lines.map((l) => ({ label: lines.length > 1 ? l.label : undefined, price: l.price }))} />}
    </span>
  );
}

/** A note worth showing: not a repeat of the badge ("make") or of the price ("no price found"). */
function usefulNote(line: BoxLine): string | null {
  const n = line.note?.trim();
  if (!n) return null;
  const same = (a: string) => a.toLowerCase() === n.toLowerCase();
  if (same(HOW_LABEL[line.how]) || same(line.how) || same(NO_PRICE)) return null;
  const skill = /^needs skill (\d)$/i.exec(n);
  if (skill) return `Needs skill level ${skill[1]}, above the level you chose`;
  return n.charAt(0).toUpperCase() + n.slice(1);
}

/**
 * A made part's cents are what its materials would cost if it were the only part made. When every material it uses
 * is shared with other parts, that figure overstates it, so the tile points to the shared materials list instead.
 */
const sharesMaterials = (line: BoxLine, lines: readonly ShoppingLine[]): boolean =>
  line.how === "make" && lines.length > 0 && lines.every((l) => l.partIds.some((id) => id !== line.partId));

function BoxTile({ line, solids, lines }: { line: BoxLine; solids: Solid[]; lines: ShoppingLine[] }) {
  const note = usefulNote(line);
  return (
    <li className={`sk-tile sk-tile--${line.how}`}>
      <div className="sk-tile__art">
        <IsoDiagram variant="thumb" solids={solids} title={line.label} />
        {line.copies > 1 && (
          <span className="sk-tile__copies" aria-label={`${line.copies} copies`}>
            ×{line.copies}
          </span>
        )}
      </div>
      <div className="sk-tile__body">
        <p className="sk-tile__label">{line.label}</p>
        <HowBadge how={line.how} />
        {note && <p className="sk-tile__note">{note}</p>}
        {sharesMaterials(line, lines) ? (
          <span className="sk-price sk-price--shared">
            <span className="sk-price__shared">Shared materials</span>
            <PriceInfo label={line.label} sources={lines.map((l) => ({ label: l.label, price: l.price }))} />
          </span>
        ) : line.how === "missing" && note && line.cents === null ? null : (
          <PriceTag cents={line.cents} lines={lines} label={line.label} />
        )}
      </div>
    </li>
  );
}

function StepPanel({ step, name }: { step: ManualStep; name: (id: string) => string }) {
  const titleId = useId();
  const parts = step.partIds.map(name).join(", ");
  const art = step.onto ? `Step ${step.n}: ${parts} attach to ${name(step.onto)}` : `Step ${step.n}: start with ${parts}`;
  return (
    <li className="sk-step" aria-labelledby={titleId}>
      <div className="sk-step__head">
        <span className="sk-step__n" aria-hidden="true">
          {step.n}
        </span>
        <div className="sk-step__headtext">
          <h3 id={titleId} className="sk-step__title">
            <span className="sk-visually-hidden">Step {step.n}: </span>
            {step.title}
          </h3>
          <HowBadge how={step.how} />
        </div>
      </div>
      <div className="sk-step__art">
        <IsoDiagram solids={step.scene.solids} highlight={step.scene.highlight} explode={step.scene.explode} title={art} />
      </div>
      {step.text && <p className="sk-step__text">{step.text}</p>}
      {step.tips.length > 0 && (
        <ul className="sk-step__tips" aria-label="Tips">
          {step.tips.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** A flat-pack manual: cover, "In the box", then one panel per step. White paper on screen and in print. */
export function ManualView({ manual, accent, partLabel, onPrint, hideToolbar = false, className }: ManualViewProps) {
  const coverId = useId();
  const boxId = useId();
  const stepsId = useId();
  const labels = new Map(manual.inTheBox.map((l) => [l.partId, l.label]));
  const name = partLabel ?? ((id: string) => labels.get(id) ?? id);
  const all = finalSolids(manual.steps);
  const pieces = manual.inTheBox.reduce((s, l) => s + l.copies, 0);
  const counts = HOW_ORDER.map((how) => [how, manual.inTheBox.filter((l) => l.how === how).length] as const).filter(([, n]) => n > 0);
  const sources = [...new Map([...manual.materials].map((m) => [`${m.price.source}|${m.price.capturedAt}`, m.price])).values()];
  const print = () => (onPrint ? onPrint() : window.print());

  return (
    <article className={["sk-manual", className].filter(Boolean).join(" ")} data-accent={accent} aria-labelledby={coverId}>
      {!hideToolbar && (
        <div className="sk-manual__toolbar sk-no-print">
          <p>
            Flat-pack manual <span aria-hidden="true">·</span> {plural(manual.steps.length, "step")}
          </p>
          <Button variant="primary" size="sm" icon="⎙" onClick={print}>
            Print manual
          </Button>
        </div>
      )}

      <section className="sk-sheet sk-cover" aria-labelledby={coverId}>
        <p className="sk-cover__kicker">Flat-pack manual</p>
        <h1 id={coverId} className="sk-cover__title">
          {manual.title}
        </h1>
        <div className="sk-cover__art">
          <IsoDiagram variant="hero" solids={all} title={`The finished ${manual.title}`} />
        </div>
        <div className="sk-cover__box">
          <p className="sk-cover__boxlabel">In the box</p>
          <dl className="sk-cover__stats">
            <div>
              <dt>parts</dt>
              <dd>{manual.inTheBox.length}</dd>
            </div>
            <div>
              <dt>pieces</dt>
              <dd>{pieces}</dd>
            </div>
            <div>
              <dt>steps</dt>
              <dd>{manual.steps.length}</dd>
            </div>
          </dl>
          {counts.length > 0 && (
            <p className="sk-cover__how">
              {counts.map(([how, n], i) => (
                <span key={how}>
                  {i > 0 && <span aria-hidden="true"> · </span>}
                  {HOW_COUNT[how](n)}
                </span>
              ))}
            </p>
          )}
        </div>
      </section>

      <section className="sk-sheet sk-box" aria-labelledby={boxId}>
        <header className="sk-sheet__head">
          <h2 id={boxId}>In the box</h2>
          <p>
            {plural(manual.inTheBox.length, "part")} <span aria-hidden="true">·</span> {plural(pieces, "piece")}
          </p>
        </header>
        <ul className="sk-box__grid">
          {manual.inTheBox.map((line) => (
            <BoxTile key={line.partId} line={line} solids={partSolids(line.partId, all, manual.steps)} lines={linesFor(line.partId, manual.materials)} />
          ))}
        </ul>
        {manual.materials.length > 0 && (
          <>
            <h3 className="sk-box__subhead">Materials and shopping</h3>
            <ul className="sk-materials">
              {manual.materials.map((m) => (
                <li key={m.key} className="sk-materials__row">
                  <span className="sk-materials__qty">×{m.qty}</span>
                  <span className="sk-materials__label">{m.label}</span>
                  <span className="sk-materials__for">for {m.partIds.map(name).join(", ")}</span>
                  <PriceTag cents={m.cents} lines={[m]} label={m.label} />
                </li>
              ))}
            </ul>
          </>
        )}
        {sources.length > 0 && (
          <p className="sk-sources sk-print-only">
            Prices:{" "}
            {sources.map((p, i) => (
              <span key={`${p.source}-${p.capturedAt}`}>
                {i > 0 && "; "}
                {p.source}, {p.kind === "live" ? "checked" : p.kind === "replayed" ? "recorded" : "example price dated"} {formatDay(p.capturedAt)} ({p.url})
              </span>
            ))}
            .
          </p>
        )}
      </section>

      <section className="sk-sheet sk-steps" aria-labelledby={stepsId}>
        <h2 id={stepsId} className="sk-visually-hidden">
          Steps
        </h2>
        <ol className="sk-steps__list">
          {manual.steps.map((s) => (
            <StepPanel key={s.n} step={s} name={name} />
          ))}
        </ol>
      </section>
    </article>
  );
}
