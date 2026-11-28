import type { Found } from "../../../../packs/costume";
import type { ChatEvent } from "./script";

/** A price in minor units, in its own currency ("$27.26", "£19.99", "¥2,500"). */
export function price(amount: number, currency: string): string {
  try {
    const f = new Intl.NumberFormat(undefined, { style: "currency", currency });
    const digits = f.resolvedOptions().maximumFractionDigits ?? 2;
    return f.format(amount / 10 ** digits);
  } catch {
    return `${(amount / 100).toFixed(2)} ${currency}`;
  }
}

const small = (url: string) => (url.includes("cdn.shopify.com") ? `${url}${url.includes("?") ? "&" : "?"}width=240` : url);
const age = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return mins < 1 ? "just now" : `${mins} min ago`;
};

interface Props {
  partId: string;
  found: readonly Found[] | undefined;
  /** The plan's currency; live prices in another one are shown but not used. */
  currency: string;
  active: boolean;
  dispatch: (e: ChatEvent) => void;
}

/** The closest shop listings for a part to buy. The first prices the plan; tapping another picks it instead. */
export function Matches({ partId, found, currency, active, dispatch }: Props) {
  if (!found) return null;
  if (found.length === 0) return <p className="small muted match-none">No close match in the shops, so this uses a placeholder price.</p>;
  const other = found[0]!.currency !== currency;
  return (
    <div className="matches">
      <ul>
        {found.map((m, i) => (
          <li key={m.url} className={i === 0 ? "chosen" : undefined}>
            <button
              type="button"
              className="match"
              disabled={!active || i === 0}
              onClick={() => dispatch({ type: "chooseMatch", partId, index: i })}
              title={m.why ? `${m.title}: ${m.why}` : m.title}
              aria-label={`${i === 0 ? "Chosen: " : "Pick "}${m.title}, ${price(m.amount, m.currency)} at ${m.store}`}
            >
              {m.imageUrl ? <img src={small(m.imageUrl)} alt="" loading="lazy" /> : <span className="no-img" />}
              <strong>{price(m.amount, m.currency)}</strong>
              <span className="store">{m.store}</span>
              {m.score !== null && <span className="score">{Math.round(m.score * 100)}% alike</span>}
            </button>
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="visit">
              View ↗
            </a>
          </li>
        ))}
      </ul>
      <p className="small muted">
        Live from the Shopify catalog, {age(found[0]!.capturedAt)}.
        {other && ` Prices are in ${found[0]!.currency}, so the plan keeps its placeholder ${currency} price.`}
      </p>
    </div>
  );
}
