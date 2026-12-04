import { useMemo, useState } from "react";
import { findLive, COUNTRIES } from "../listings";
import type { Option, Part, PartResult, Price } from "../../../../core/index";
import pack, { describeOption, listingKey, LISTING_OPTION, materials, type Tier } from "../../../../packs/costume";
import { solve } from "../solve";
import { money, TIER_COLOR, TIER_LABEL } from "../theme";
import { Dissection } from "./Dissection";
import type { ChatEvent, Snapshot } from "./script";

const ORDER: Tier[] = ["buy", "modify", "build", "own"];

/** A price's evidence in one line: kind, source, date. A live price shows its capture time and links to the listing. */
export function Evidence({ price }: { price: Price }) {
  const when = price.kind === "live" ? `captured ${new Date(price.capturedAt).toLocaleString()}` : price.capturedAt;
  return (
    <span className="small muted evidence">
      <span className={`badge ${price.kind}`}>{price.kind}</span> {price.kind === "live" ? <a href={price.url} target="_blank" rel="noopener noreferrer">{price.source} ↗</a> : price.source} · {when}
    </span>
  );
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function why(e: { option: Option; reason: string }, part: Part): string {
  const what = describeOption(part, e.option.id).label;
  return `${what}: ${e.reason}${e.option.cost !== null && !/price/.test(e.reason) ? ` (${money(e.option.cost)})` : ""}`;
}

/** Asks the sourcing finder for a live listing of one part; a USD listing becomes the part's listing price. */
function FindButton({ part, country, dispatch }: { part: Part; country: string | null; dispatch: (e: ChatEvent) => void }) {
  const [state, setState] = useState<"idle" | "busy" | string>("idle");
  if (!country) return null;
  const go = async () => {
    setState("busy");
    try {
      const { price } = await findLive(part.label, country);
      if (!price) return setState("No live listing found. The shopping list has search links.");
      if (price.currency !== "USD") return setState(`Found ${price.source} at ${(price.cents / 100).toFixed(2)} ${price.currency}; the plan compares USD only, so it is not used.`);
      setState("idle");
      dispatch({ type: "listing", key: listingKey(part.id), price });
    } catch (e) {
      setState(e instanceof Error ? `The finder failed: ${e.message}` : "The finder failed");
    }
  };
  return (
    <span className="block">
      <button type="button" className="ghost small-btn" disabled={state === "busy"} onClick={() => void go()}>
        {state === "busy" ? "Searching the shops…" : "Find a live shop listing"}
      </button>
      {state !== "idle" && state !== "busy" && <span className="small muted block">{state}</span>}
    </span>
  );
}

function Row({ r, part, find }: { r: Extract<PartResult, { status: "chosen" }>; part: Part; find?: { country: string | null; dispatch: (e: ChatEvent) => void } }) {
  const o = r.option;
  const d = describeOption(part, o.id);
  const total = o.cost! * part.copies;
  return (
    <li>
      <strong>{part.label}</strong>: {d.label} <span className="muted">· {money(total)}</span>
      {o.price && (
        <>
          <br />
          <Evidence price={o.price} />
        </>
      )}
      {find && o.tier === "buy" && o.id !== LISTING_OPTION && <FindButton part={part} {...find} />}
      {o.materials && o.materials.length > 0 && <span className="small muted block">from: {o.materials.map((m) => lower(materials[m.material]?.name ?? m.material)).join(", ")}</span>}
      {r.excluded.length > 0 && (
        <details className="small muted">
          <summary>other ways</summary>
          <ul>
            {r.excluded.map((e) => (
              <li key={e.option.id}>{why(e, part)}</li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function Unsettled({ r, part }: { r: PartResult; part: Part }) {
  const text =
    r.status === "needsConfirm"
      ? "waiting for you to confirm it"
      : r.status === "blocked"
        ? `needs skill ${r.lowestSkillNeeded} (${pack.skillScale[r.lowestSkillNeeded].label.toLowerCase()})`
        : r.status === "unpriced"
          ? "no price found"
          : r.status === "notFree"
            ? `not free: ${money(r.gapCents)} to get it`
            : "";
  return (
    <li>
      <strong>{part.label}</strong>: <span className="warn-text">{text}</span>
    </li>
  );
}

interface Props {
  at: Snapshot;
  active: boolean;
  dispatch: (e: ChatEvent) => void;
  /** where shops must ship, for live listings; null until the wearer picks one */
  country?: string | null;
}

export function PlanCard({ at, active, dispatch, country = null }: Props) {
  const { plan, parts } = useMemo(() => solve(at.reading, at.choices, at.listings), [at]);
  const recipeParts = useMemo(() => parts.filter((p) => !p.needsConfirm && !at.choices.own.includes(p.id)).length, [parts, at.choices.own]);
  const [makes, setMakes] = useState<number>(at.choices.maxMakes ?? recipeParts);

  if (!active) {
    return (
      <div className="card plan-card past">
        <span className="small muted">Earlier mix</span> <strong>{plan.verdict}</strong>
      </div>
    );
  }

  const byId = new Map(parts.map((p) => [p.id, p]));
  const chosen = plan.parts.flatMap((r) => (r.status === "chosen" ? [r] : []));
  const tiers = new Map(chosen.map((r) => [r.partId, r.option.tier as Tier]));
  const groups = ORDER.map((t) => ({ t, rows: chosen.filter((r) => r.option.tier === t) })).filter((g) => g.rows.length > 0);
  const unsettled = plan.parts.filter((r) => r.status !== "chosen");
  const ignored = Object.entries(at.choices.want).filter(([id, t]) => tiers.has(id) && tiers.get(id) !== t);
  const seeded = chosen.some((r) => r.option.price?.kind === "seeded") || plan.shopping.some((l) => l.price.kind === "seeded");
  const commitMakes = (n: number) => {
    const none = n >= recipeParts;
    if ((at.choices.maxMakes ?? recipeParts) === n || (none && at.choices.maxMakes === undefined)) return;
    dispatch({ type: "tap", label: none ? "Make as many as is cheapest" : `At most ${n} ${n === 1 ? "thing" : "things"} to make`, actions: [{ type: "maxMakes", n: none ? null : n }] });
  };

  return (
    <div className="card plan-card">
      <div className={`verdict-line ${plan.overage || plan.unpriced ? "bad" : "good"}`}>{plan.verdict}</div>
      <p className="small muted">
        <span className="badge">{at.reading.label === "live" ? "live reading" : "replayed"}</span> {at.reading.source}
        {seeded && (
          <>
            {" "}
            · <span className="badge seeded">seeded</span> demo prices, illustrative, not from a shop
          </>
        )}
      </p>
      {plan.overage !== undefined && plan.ranked && (
        <p className="small warn-text">
          {money(plan.overage)} over your {money(at.choices.budget!)}. Biggest costs: {plan.ranked.slice(0, 3).map((id) => lower(byId.get(id)?.label ?? id)).join(", ")}. Tell me what you own, or raise your skill.
        </p>
      )}
      {ignored.map(([id, t]) => (
        <p key={id} className="small warn-text">
          {byId.get(id)?.label}: there is no usable way to {t === "build" ? "make it" : t === "modify" ? "change one" : "buy it"} at your skill, so I picked another.
        </p>
      ))}
      <div className="plan-body">
        {(at.reading.photo || Object.keys(at.reading.boxes).length > 0) && (
          <div className="plan-figure">
            <Dissection reading={at.reading} mode="plan" confirmed={at.choices.confirmed} own={at.choices.own} tiers={tiers} />
          </div>
        )}
        <div className="plan-groups">
          {groups.map(({ t, rows }) => (
            <div key={t} className="group">
              <div className="group-head">
                <span className="swatch" style={{ background: TIER_COLOR[t] }} />
                <strong>{TIER_LABEL[t]}</strong>
              </div>
              <ul className="small">
                {rows.map((r) => (
                  <Row key={r.partId} r={r} part={byId.get(r.partId)!} find={{ country, dispatch }} />
                ))}
              </ul>
            </div>
          ))}
          {unsettled.length > 0 && (
            <div className="group">
              <div className="group-head">
                <span className="swatch" style={{ background: "var(--unsure)" }} />
                <strong>Not in the total</strong>
              </div>
              <ul className="small">
                {unsettled.map((r) => (
                  <Unsettled key={r.partId} r={r} part={byId.get(r.partId)!} />
                ))}
              </ul>
            </div>
          )}
          {plan.sharedSavings > 0 && <p className="small">Shared materials bought once save {money(plan.sharedSavings)}.</p>}
          <p className="small muted">The model is {plan.model === "model unavailable" ? "unavailable, so recipes are unpriced" : `${plan.model.solids.length} boxes scaled to a ${plan.model.heightMm} mm wearer; recipe quantities come from them`}.</p>
        </div>
      </div>

      <div className="controls">
        <div className="small">
          Your skill:{" "}
          {([1, 2, 3, 4, 5] as const).map((s) => (
            <button key={s} type="button" className={`chip${s === at.choices.skill ? " primary" : ""}`} title={pack.skillScale[s].example} onClick={() => s !== at.choices.skill && dispatch({ type: "tap", label: `Skill ${s}: ${pack.skillScale[s].label}`, actions: [{ type: "skill", skill: s }] })}>
              {s}
            </button>
          ))}{" "}
          <span className="muted">{pack.skillScale[at.choices.skill].label}</span>
        </div>
        <label className="small slider">
          Things to make yourself, at most: <strong>{makes >= recipeParts ? "no limit" : makes}</strong>
          <input
            type="range"
            min={0}
            max={recipeParts}
            value={Math.min(makes, recipeParts)}
            onChange={(e) => setMakes(Number(e.target.value))}
            onPointerUp={() => commitMakes(makes)}
            onKeyUp={() => commitMakes(makes)}
            aria-label="Most things to make yourself"
          />
        </label>
      </div>
      <label className="small">
        Live shop listings ship to:{" "}
        <select value={country ?? ""} onChange={(e) => e.target.value && dispatch({ type: "quiet", actions: [{ type: "country", code: e.target.value }] })} aria-label="Country for shop listings">
          <option value="">pick a country</option>
          {Object.entries(COUNTRIES).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="chips">
        <button type="button" className="chip primary" onClick={() => dispatch({ type: "shop" })}>
          Shopping list →
        </button>
      </div>
      <p className="small muted hint">Or type: "I have the {lower(parts.find((p) => p.parent !== null)?.label ?? "boots")}", "I'd rather make the hat", "budget $80" or "at most 1 make".</p>
    </div>
  );
}
