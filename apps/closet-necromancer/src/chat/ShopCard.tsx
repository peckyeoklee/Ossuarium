import { useMemo, useState } from "react";
import { solve } from "../solve";
import { money } from "../theme";
import { Evidence } from "./PlanCard";
import type { ChatEvent, Snapshot } from "./script";

interface Props {
  at: Snapshot;
  active: boolean;
  dispatch: (e: ChatEvent) => void;
}

/** The engine's shopping list: each purchase once, materials in whole packs, every price with its evidence. */
export function ShopCard({ at, active, dispatch }: Props) {
  const { plan, parts } = useMemo(() => solve(at.reading, at.choices, at.listings), [at]);
  const [got, setGot] = useState<ReadonlySet<string>>(new Set());
  const label = (id: string) => parts.find((p) => p.id === id)?.label.toLowerCase() ?? id;
  const owned = plan.parts.filter((r) => r.status === "chosen" && r.option.tier === "own").map((r) => label(r.partId));
  const unpriced = plan.parts.filter((r) => r.status === "unpriced").map((r) => label(r.partId));
  const toggle = (k: string) => setGot((g) => (g.has(k) ? new Set([...g].filter((x) => x !== k)) : new Set([...g, k])));

  const download = () => {
    const blob = new Blob([JSON.stringify({ verdict: plan.verdict, choices: at.choices, shopping: plan.shopping, totalCents: plan.totalCents, unpriced: plan.unpriced, links: plan.links }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "costume-plan.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="card shop-card">
      <div className="verdict-line good">{plan.verdict}</div>
      {plan.shopping.length === 0 ? (
        <p>Nothing to buy. Everything comes from your wardrobe.</p>
      ) : (
        <ul className="shop-lines">
          {plan.shopping.map((l) => (
            <li key={l.key} className={got.has(l.key) ? "got" : undefined}>
              <label>
                <input type="checkbox" checked={got.has(l.key)} onChange={() => toggle(l.key)} disabled={!active} />
                <span className="grow">
                  <strong>{l.label}</strong>
                  <span className="small muted block">
                    {l.qty > 1 ? `${l.qty} × ${money(l.price.cents)} · ` : ""}for {l.partIds.map(label).join(", ")}
                  </span>
                  <Evidence price={l.price} />
                </span>
                <span className="price">{money(l.cents)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="shop-total">
        <span>Total, in whole packs{plan.unpriced ? `, + ${plan.unpriced} unpriced` : ""}</span>
        <strong>{money(plan.totalCents)}</strong>
      </div>
      {plan.sharedSavings > 0 && <p className="small">Materials shared between parts are counted once: {money(plan.sharedSavings)} saved against buying them per part.</p>}
      {unpriced.length > 0 && <p className="small warn-text">No price found for: {unpriced.join(", ")}. Search links below carry no price.</p>}
      {owned.length > 0 && <p className="small muted">From your wardrobe: {owned.join(", ")}.</p>}
      {plan.links.length > 0 && (
        <details className="small">
          <summary>Search links (no price)</summary>
          <ul>
            {plan.links.map((k) => (
              <li key={k.url}>
                <a href={k.url} target="_blank" rel="noopener noreferrer">
                  {k.label}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {active && (
        <div className="chips">
          <button type="button" className="chip" onClick={() => dispatch({ type: "backToPlan" })}>
            ← Back to the plan
          </button>
          <button type="button" className="chip" onClick={() => window.print()}>
            Print
          </button>
          <button type="button" className="chip" onClick={download}>
            Download (JSON)
          </button>
        </div>
      )}
    </div>
  );
}
