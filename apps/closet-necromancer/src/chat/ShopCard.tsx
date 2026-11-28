import { useMemo, useState } from "react";
import { shoppingList } from "../shopping";
import { useSolution, type Reading } from "../solve";
import { copy, money } from "../theme";
import { SKILL } from "./PlanCard";
import { settingsOf, type Answers, type ChatEvent } from "./script";

interface Props {
  read: Reading;
  answers: Required<Answers>;
  today: string;
  active: boolean;
  dispatch: (e: ChatEvent) => void;
}

/** The shopping list, with boxes to tick off what is in the basket. */
export function ShopCard({ read, answers, today, active, dispatch }: Props) {
  const settings = useMemo(() => settingsOf(answers, today), [answers, today]);
  const solution = useSolution(read, settings, SKILL, answers.budget);
  const [got, setGot] = useState<ReadonlySet<string>>(new Set());
  if (solution.kind === "solving") return <div className="card">Gathering ingredients…</div>;
  if (solution.kind !== "ready" || solution.picked.kind !== "planned") return <div className="card">There is no plan to shop for yet.</div>;

  const { plan, verdict } = solution.picked;
  const lines = shoppingList(plan);
  const owned = plan.chosen.filter((c) => c.option.tier === "own");
  const total = lines.reduce((s, l) => s + l.cost, 0);
  const toggle = (id: string) => setGot((g) => (g.has(id) ? new Set([...g].filter((x) => x !== id)) : new Set([...g, id])));
  // Slowest deliveries first: those need ordering tonight.
  const sorted = [...lines].sort((a, b) => b.deliveryDays - a.deliveryDays);

  const download = () => {
    const blob = new Blob([JSON.stringify({ verdict, settings, plan, shoppingList: lines }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "costume-plan.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="card shop-card">
      <div className="verdict-line good">{verdict.headline.replace(" (placeholder prices)", "")}</div>
      {lines.length === 0 ? (
        <p>Nothing to buy. Everything comes from your wardrobe.</p>
      ) : (
        <ul className="shop-lines">
          {sorted.map((l) => (
            <li key={l.materialId} className={got.has(l.materialId) ? "got" : undefined}>
              <label>
                <input type="checkbox" checked={got.has(l.materialId)} onChange={() => toggle(l.materialId)} disabled={!active} />
                <span className="grow">
                  <strong>
                    {l.listing.kind === "live" ? (
                      <a href={l.listing.url} target="_blank" rel="noopener noreferrer">
                        {l.name} ↗
                      </a>
                    ) : (
                      l.name
                    )}
                  </strong>
                  <span className="small muted">
                    {l.packs} × {l.packQty > 1 ? `pack of ${l.packQty}` : l.unit} · for {l.forParts.join(", ").toLowerCase()} ·{" "}
                    {l.listing.kind === "live" ? `delivery about ${l.deliveryDays} days (estimate)` : `arrives in ${l.deliveryDays} ${l.deliveryDays === 1 ? "day" : "days"}`}
                  </span>
                </span>
                <span className="price">
                  {money(l.cost)}
                  {l.listing.placeholder ? (
                    <span className="badge warn">{copy.placeholder}</span>
                  ) : (
                    <span className="small muted block">
                      {l.listing.source}
                      {l.listing.kind === "live" && <span className="badge live">live</span>}
                    </span>
                  )}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="shop-total">
        <span>Total, in whole packs</span>
        <strong>{money(total)}</strong>
      </div>
      {owned.length > 0 && <p className="small muted">From your wardrobe: {owned.map((c) => c.part.label.toLowerCase()).join(", ")}.</p>}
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
