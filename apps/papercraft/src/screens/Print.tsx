import { useMemo, type Dispatch } from "react";
import type { Verdict } from "../../../../core/types";
import pack, { drawings, layoutSheets, previewSolids, renderSheetSvg, type PaperPlan, type PaperSettings } from "../../../../packs/papercraft";
import { MeshView } from "../../../hero/MeshView";
import type { Action, Dissected, Setup } from "../flow";
import { useSolution } from "../solve";
import { copy } from "../theme";

const ageBand = (skill: number) => pack.difficulty[skill - 1]!.label;

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface Sheet {
  title: string;
  plan: PaperPlan;
  verdict: Verdict;
  settings: PaperSettings;
  lesson: number;
}

function BuildSteps({ title, plan, verdict, settings, lesson }: Sheet) {
  const left = new Set(plan.byTier.skip ?? []);
  const leftOff = plan.chosen.filter((c) => left.has(c.part.id)).map((c) => c.part.label);
  const solids = useMemo(() => previewSolids(plan), [plan]);
  return (
    <article className="page steps-page">
      <figure className="steps-model">
        <MeshView still solids={solids} label={`${copy.previewTitle}, folded from paper`} />
        <figcaption>{copy.previewTitle}</figcaption>
      </figure>
      <h1>{title}</h1>
      <p className="steps-verdict">{verdict.headline}</p>
      <p>
        {ageBand(settings.ageBand)} · {settings.heightCm} cm tall · {lesson}-minute lesson · up to {settings.sheetLimit} sheets of A4. All
        minutes are {copy.estimated}.
      </p>
      {verdict.reasons.length > 0 && (
        <ul className="reasons">
          {verdict.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      <h2>Build steps</h2>
      <ol className="steps">
        {plan.steps
          .filter((s) => !left.has(s.partId))
          .map((s) => (
            <li key={`${s.partId}:${s.text}`}>
              <span>{s.text}</span>
              <span className="step-meta">
                {ageBand(s.skill)} · about {s.minutes} min
              </span>
            </li>
          ))}
      </ol>
      {leftOff.length > 0 && <p>Left off to fit the lesson: {leftOff.join(", ")}.</p>}
      <p className="steps-hint">{copy.printHint}</p>
    </article>
  );
}

export function Print({ flow, setup, dispatch }: { flow: Dissected; setup: Setup; dispatch: Dispatch<Action> }) {
  const solution = useSolution(flow.parts, setup, flow.sample !== null);
  const back = (
    <button className="ghost" onClick={() => dispatch({ type: "go", step: "plan" })}>
      Back to the plan
    </button>
  );
  if (solution.kind !== "ready" || solution.picked.kind !== "planned") {
    return (
      <div className="print">
        <p className="note">{solution.kind === "solving" ? "Getting the sheets ready…" : "This plan does not fit yet."}</p>
        {back}
      </div>
    );
  }

  const { plan, verdict } = solution.picked;
  const name = drawings.find((d) => d.id === flow.sample)?.title ?? "Our monster";
  const title = `${name}${plan.seeded ? ` (${copy.seeded})` : ""}`;
  const sheets = layoutSheets(plan);
  const exportJson = () =>
    download(`${flow.sample ?? "monster"}-plan.json`, {
      packId: plan.packId,
      title,
      settings: solution.settings,
      lessonMinutes: setup.lesson,
      verdict,
      plan,
    });

  return (
    <div className="print">
      <div className="print-bar no-print">
        {back}
        <h1>{copy.printTitle}</h1>
        <button className="primary" onClick={() => window.print()}>
          Print
        </button>
        <button className="ghost" onClick={exportJson}>
          {copy.exportJson}
        </button>
      </div>
      <p className="note no-print">{copy.printHint}</p>
      <div className="pages">
        <BuildSteps title={title} plan={plan} verdict={verdict} settings={solution.settings} lesson={setup.lesson} />
        {sheets.map((sheet, i) => {
          const heading = `${title} · sheet ${i + 1} of ${sheets.length} · ${verdict.headline} (${copy.estimated})`;
          const svg = renderSheetSvg(sheet, { heading });
          return (
            <img
              key={i}
              className="page"
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
              alt={`Sheet ${i + 1} of ${sheets.length}: ${sheet.placements.map((p) => p.label).join(", ")}`}
            />
          );
        })}
      </div>
    </div>
  );
}
