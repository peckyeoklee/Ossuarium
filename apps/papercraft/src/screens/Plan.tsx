import { useMemo, useState, type Dispatch } from "react";
import type { Skill } from "../../../../core/types";
import pack, { previewSolids, type PaperPlan, type PaperSettings } from "../../../../packs/papercraft";
import { ExplainPanel } from "../../../hero/ExplainPanel";
import { FrontierChart } from "../../../hero/FrontierChart";
import { MeshView } from "../../../hero/MeshView";
import { LESSON, type Action, type Dissected, type Setup } from "../flow";
import { useSolution, type Solution } from "../solve";
import { copy, TIER_COLOR } from "../theme";

type Ready = Extract<Solution, { kind: "ready" }>;

const HEIGHTS: PaperSettings["heightCm"][] = [10, 15, 20];
const SHEETS = { min: 1, max: 10 };

function Segmented<V extends string | number>(props: {
  label: string;
  values: readonly V[];
  value: V;
  name: (v: V) => string;
  onPick: (v: V) => void;
}) {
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

function Controls({ setup, dispatch }: { setup: Setup; dispatch: Dispatch<Action> }) {
  const { settings, lesson } = setup;
  const set = (patch: Partial<PaperSettings>) => dispatch({ type: "settings", patch });
  const sheets = (n: number) => set({ sheetLimit: Math.min(SHEETS.max, Math.max(SHEETS.min, n)) });
  return (
    <aside className="controls">
      <Segmented
        label={copy.ageBand!}
        values={pack.difficulty.map((l) => l.level)}
        value={settings.ageBand}
        name={(v: Skill) => pack.difficulty[v - 1]!.label}
        onPick={(ageBand) => set({ ageBand })}
      />
      <label className="control">
        <span className="legend">
          {copy.lessonLength} <output>{lesson} min</output>
        </span>
        <input
          type="range"
          min={LESSON.min}
          max={LESSON.max}
          step={1}
          value={lesson}
          onChange={(e) => dispatch({ type: "lesson", minutes: Number(e.target.value) })}
        />
      </label>
      <Segmented label={copy.height!} values={HEIGHTS} value={settings.heightCm} name={(v) => `${v} cm`} onPick={(heightCm) => set({ heightCm })} />
      <fieldset className="control">
        <legend>{copy.sheetLimit}</legend>
        <div className="stepper">
          <button aria-label="Fewer sheets" disabled={settings.sheetLimit <= SHEETS.min} onClick={() => sheets(settings.sheetLimit - 1)}>
            −
          </button>
          <output>{settings.sheetLimit === 1 ? "1 sheet" : `${settings.sheetLimit} sheets`}</output>
          <button aria-label="More sheets" disabled={settings.sheetLimit >= SHEETS.max} onClick={() => sheets(settings.sheetLimit + 1)}>
            +
          </button>
        </div>
      </fieldset>
    </aside>
  );
}

function PartList({ plan }: { plan: PaperPlan }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <ul className="part-list">
      {plan.chosen.map(({ part, option, explain }) => {
        const excluded = plan.excluded.filter((e) => e.partId === part.id).map((e) => `${e.label}: ${e.reason}`);
        const open = openId === part.id;
        return (
          <li key={part.id} style={{ borderColor: TIER_COLOR[option.tier] }}>
            <button className="part-row" aria-expanded={open} onClick={() => setOpenId(open ? null : part.id)}>
              <span className="tier" style={{ background: TIER_COLOR[option.tier] }}>
                {pack.tiers[option.tier].label}
              </span>
              <span className="part-name">{part.label}</span>
              <span className="part-option">{option.label}</span>
              <span className="part-minutes">{option.minutes} min</span>
            </button>
            {open && <ExplainPanel title={`Why ${option.label.toLowerCase()} for ${part.label}?`} lines={[...explain, ...excluded]} />}
          </li>
        );
      })}
    </ul>
  );
}

function PaperModel({ plan }: { plan: PaperPlan }) {
  const solids = useMemo(() => previewSolids(plan), [plan]);
  const parts = solids.map((s) => s.label).join(", ");
  return (
    <figure className="paper-model">
      <MeshView solids={solids} label={`${copy.previewTitle}, folded from paper: ${parts}. ${copy.previewHint}.`} />
      <figcaption>
        <strong>{copy.previewTitle}</strong>
        <span>{copy.previewHint}</span>
      </figcaption>
    </figure>
  );
}

function Result({ solution, lesson, dispatch }: { solution: Ready; lesson: number; dispatch: Dispatch<Action> }) {
  const { outcome, picked } = solution;
  const current = picked.kind === "planned" ? picked.result : picked.result.closest;
  const fastest = outcome.frontier.points.at(-1)!;
  return (
    <>
      {picked.kind === "planned" ? (
        <div className="plan-top">
          <PaperModel plan={picked.plan} />
          <div className="plan-summary">
            <header className={`verdict${picked.verdict.ok ? "" : " is-bad"}`}>
              <h2>{picked.verdict.headline}</h2>
              <p>
                Minutes are {copy.estimated}. Simplification {picked.plan.totals.costLabel} (0 means just like the drawing).
              </p>
              {picked.verdict.reasons.length > 0 && (
                <ul className="reasons">
                  {picked.verdict.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </header>
            <PartList plan={picked.plan} />
          </div>
        </div>
      ) : (
        <header className="verdict is-bad">
          <h2>Won't fit in {lesson} minutes</h2>
          <p>The quickest version takes about {fastest.minutes} min ({copy.estimated}).</p>
          <button className="primary" onClick={() => dispatch({ type: "lesson", minutes: fastest.minutes })}>
            Use {Math.max(LESSON.min, fastest.minutes)} minutes
          </button>
        </header>
      )}
      <FrontierChart
        title="Best plans: closer to the drawing (left) or quicker to make (down)"
        xLabel="Simplification (points; 0 = just like the drawing)"
        yLabel="Minutes (estimated)"
        limitLabel={`lesson: ${lesson} min`}
        points={outcome.frontier.points}
        current={current}
        limit={lesson}
        format={(n) => pack.objective.format(n)}
        onPick={(p) => dispatch({ type: "lesson", minutes: p.minutes })}
      />
      <p className="note">Tap a dot or slide the lesson length. Tap a part to see why it was chosen.</p>
    </>
  );
}

export function Plan({ flow, setup, dispatch }: { flow: Dissected; setup: Setup; dispatch: Dispatch<Action> }) {
  const solution = useSolution(flow.parts, setup, flow.sample !== null);
  const printable = solution.kind === "ready" && solution.picked.kind === "planned";
  return (
    <div className="plan">
      <div className="plan-head">
        <h1>
          {copy.planTitle}
          {flow.sample && <span className="tag">{copy.seeded}</span>}
        </h1>
      </div>
      <Controls setup={setup} dispatch={dispatch} />
      <section className="plan-main">
        {solution.kind === "solving" && <p className="note">Working out the plan…</p>}
        {solution.kind === "blocked" && (
          <header className="verdict is-bad">
            <h2>Can't plan this yet</h2>
            <ul className="reasons">
              {solution.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </header>
        )}
        {solution.kind === "ready" && <Result solution={solution} lesson={setup.lesson} dispatch={dispatch} />}
      </section>
      <nav className="steps-nav">
        <button className="ghost" onClick={() => dispatch({ type: "go", step: "check" })}>
          Back to the parts
        </button>
        <button className="primary" disabled={!printable} onClick={() => dispatch({ type: "go", step: "print" })}>
          Print the sheets
        </button>
      </nav>
    </div>
  );
}
