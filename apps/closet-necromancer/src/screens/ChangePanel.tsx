import { linesFor, money, PriceInfo } from "../../../../ui/index";
import type { GetHow, Part, Plan, Skill } from "../../../../core/index";
import { brimOf, canGet, type Want } from "../manual";

const WANTS: { want: Want; label: string }[] = [
  { want: "own", label: "Own it" },
  { want: "buy", label: "Buy it" },
  { want: "make", label: "Make it" },
];

interface Props {
  plan: Plan;
  parts: readonly Part[];
  skill: Skill;
  /** unsure parts the wearer left out, with their names. */
  leftOut: Part[];
  onWant: (partId: string, want: Want | null) => void;
  onKeep: (partId: string) => void;
}

/** "Change a part": own it, buy it or make it, one row per part; the manual updates as you choose. */
export function ChangePanel({ plan, parts, skill, leftOut, onWant, onKeep }: Props) {
  const lines = plan.manual.inTheBox.filter((l) => parts.find((p) => p.id === l.partId)?.category !== "brim");
  return (
    <section className="cn-change" aria-labelledby="change-title">
      <h2 id="change-title" className="cn-subtitle">
        Change a part
      </h2>
      <ul className="cn-change__list">
        {lines.map((l) => {
          const brim = brimOf(parts, l.partId);
          const how: GetHow = l.how;
          const both = brim ? plan.manual.inTheBox.find((b) => b.partId === brim.id) : undefined;
          const cents = l.cents === null || (both && both.cents === null) ? null : l.cents + (both?.cents ?? 0);
          const shops = [...linesFor(l.partId, plan.manual.materials), ...(brim ? linesFor(brim.id, plan.manual.materials) : [])];
          const unique = [...new Map(shops.map((s) => [s.key, s])).values()];
          return (
            <li key={l.partId} className={`cn-row cn-row--${how}`}>
              <div className="cn-row__head">
                <span className="cn-row__name">{l.label}</span>
                <span className="cn-row__price">
                  {how === "own" ? "$0.00" : money(cents)}
                  {unique.length > 0 && how !== "own" && <PriceInfo label={l.label} sources={unique.map((s) => ({ label: unique.length > 1 ? s.label : undefined, price: s.price }))} />}
                </span>
              </div>
              <div className="cn-seg" role="radiogroup" aria-label={`How you get the ${l.label.toLowerCase()}`}>
                {WANTS.map(({ want: w, label }) => {
                  const ok = [canGet(parts, l.partId, w, skill), ...(brim ? [canGet(parts, brim.id, w, skill)] : [])].find((x) => !x.ok) ?? { ok: true as const };
                  const on = how === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={!ok.ok}
                      title={ok.ok ? undefined : ok.why}
                      onClick={() => onWant(l.partId, w)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {how === "missing" && <p className="cn-row__why">{l.note ?? "No way to get it yet"}</p>}
            </li>
          );
        })}
      </ul>
      {leftOut.length > 0 && (
        <>
          <h3 className="cn-change__sub">Left out</h3>
          <ul className="cn-left">
            {leftOut.map((p) => (
              <li key={p.id}>
                <span>{p.label}</span>
                <button type="button" className="cn-link" onClick={() => onKeep(p.id)}>
                  Add it back
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
