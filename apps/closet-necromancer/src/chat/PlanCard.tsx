import { useEffect, useMemo } from "react";
import { CURRENCY, lanternWitch, type Tier } from "../../../../packs/costume";
import { minutesFor, OPEN, useSolution, type Reading, type Solution } from "../solve";
import { copy, money, TIER_COLOR, TIER_LABEL } from "../theme";
import { Dissection } from "./Dissection";
import { Matches } from "./Matches";
import { settingsOf, type Answers, type ChatEvent } from "./script";

const ORDER: Tier[] = ["buy", "build", "modify", "own"];
export const SKILL = lanternWitch.skill;

export interface Nudges {
  cheaper: () => ChatEvent;
  faster: () => ChatEvent;
}

/** Budget moves for the Cheaper and Faster chips, from the plans that fit the time. */
export function nudges(solution: Solution, limit: number): Nudges | null {
  if (solution.kind !== "ready" || solution.picked.kind !== "planned") return null;
  const { cost, minutes } = solution.picked.plan.totals;
  const points = solution.solved.frontier.points.filter((p) => p.minutes <= limit);
  const cheaper = points.filter((p) => p.cost < cost).at(-1);
  const faster = points.filter((p) => p.minutes < minutes)[0];
  return {
    cheaper: () =>
      cheaper ? { type: "replan", label: "Cheaper", cents: cheaper.cost } : { type: "noop", label: "Cheaper", reply: "This is already the cheapest way to be ready in time." },
    faster: () =>
      faster ? { type: "replan", label: "Faster", cents: faster.cost } : { type: "noop", label: "Faster", reply: "No mix is quicker than this one, whatever you spend." },
  };
}

interface Props {
  read: Reading;
  answers: Required<Answers>;
  today: string;
  active: boolean;
  dispatch: (e: ChatEvent) => void;
  /** The live card hands its Cheaper/Faster moves up, so typed "cheaper" works too. */
  onNudges?: (n: Nudges | null) => void;
}

export function PlanCard({ read, answers, today, active, dispatch, onNudges }: Props) {
  const settings = useMemo(() => settingsOf(answers, today), [answers, today]);
  const solution = useSolution(read, settings, SKILL, answers.budget);
  const limit = minutesFor(settings);
  const moves = useMemo(() => nudges(solution, limit), [solution, limit]);
  useEffect(() => {
    if (active) onNudges?.(moves);
  }, [active, moves, onNudges]);

  if (solution.kind === "solving") return <div className="card plan-card">Consulting the bones…</div>;
  if (solution.kind === "blocked" || solution.picked.kind !== "planned") {
    const result = solution.kind === "blocked" ? null : solution.picked.result;
    const reasons: string[] = solution.kind === "blocked" ? solution.reasons : result && !result.feasible ? result.reasons : [];
    return (
      <div className="card plan-card bad">
        <strong>Even I cannot raise this in time.</strong>
        <ul className="small">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        {active && <p className="small muted">Try a later date or more hours, like "event in 3 weeks" or "3 hours a night".</p>}
      </div>
    );
  }

  const { plan, verdict } = solution.picked;
  if (!active) {
    return (
      <div className="card plan-card past">
        <span className="small muted">Earlier mix</span> <strong>{verdict.headline}</strong>
      </div>
    );
  }

  const tiers = new Map(plan.chosen.map((c) => [c.part.id, c.option.tier]));
  const groups = ORDER.map((t) => ({ t, rows: plan.chosen.filter((c) => c.option.tier === t) })).filter((g) => g.rows.length > 0);
  const over = answers.budget !== OPEN && plan.totals.cost > answers.budget;
  const ignored = read.parts.filter((p) => p.attrs.want && tiers.get(p.id) !== p.attrs.want);
  const placeholder = plan.chosen.some((c) => c.option.payload.materials.some((m) => m.listing.placeholder));

  return (
    <div className="card plan-card">
      <div className={`verdict-line ${verdict.ok ? "good" : "bad"}`}>{verdict.headline.replace(" (placeholder prices)", "")}</div>
      {verdict.reasons.length > 0 && <ul className="small">{verdict.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
      {over && <p className="small warn-text">That's more than your {money(answers.budget)}, but it is the cheapest way to be ready in time{read.parts.some((p) => p.attrs.want) ? " with the ways you chose" : ""}.</p>}
      {ignored.map((p) => (
        <p key={p.id} className="small warn-text">
          {p.label}: I couldn't {TIER_LABEL[p.attrs.want!].toLowerCase()} in time, so I picked another way.
        </p>
      ))}
      <div className="plan-body">
        <div className="plan-figure">
          <Dissection read={read} mode="plan" tiers={tiers} />
        </div>
        <div className="plan-groups">
          {groups.map(({ t, rows }) => (
            <div key={t} className="group">
              <div className="group-head">
                <span className="swatch" style={{ background: TIER_COLOR[t] }} />
                <strong>{TIER_LABEL[t]}</strong>
                <span className="small muted">{money(rows.reduce((s, c) => s + c.option.cost, 0))}</span>
              </div>
              <ul className="small">
                {rows.map((c) => (
                  <li key={c.part.id}>
                    {c.option.label} <span className="muted">· {money(c.option.cost)} · {c.option.minutes} min</span>
                    {t === "buy" && <Matches partId={c.part.id} found={c.part.attrs.found} currency={CURRENCY} active={active} dispatch={dispatch} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="small muted">
            {Math.round(plan.totals.minutes / 6) / 10} hours hands-on in total.
            {placeholder && <span className="badge warn">{copy.placeholder}s</span>}
          </p>
        </div>
      </div>
      <div className="chips">
        {moves && (
          <>
            <button type="button" className="chip" onClick={() => dispatch(moves.cheaper())}>
              Cheaper
            </button>
            <button type="button" className="chip" onClick={() => dispatch(moves.faster())}>
              Faster
            </button>
          </>
        )}
        <button type="button" className="chip" onClick={() => dispatch({ type: "changePart" })}>
          Change a part
        </button>
        <button type="button" className="chip primary" onClick={() => dispatch({ type: "shop" })}>
          Shopping list →
        </button>
      </div>
      <p className="small muted hint">Or type: "I'd rather make the {lower(read.parts.find((p) => p.place.parent.value !== null)?.label ?? "hat")}" or "event in 3 weeks".</p>
    </div>
  );
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
