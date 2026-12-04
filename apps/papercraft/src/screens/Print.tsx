import { useMemo, type Dispatch } from "react";
import pack, { drawings, layoutSheets, previewSolids, renderSheetSvg } from "../../../../packs/papercraft";
import { MeshView } from "../../../hero/MeshView";
import type { Action, Dissected, Setup } from "../flow";
import { useSolution, type Solution } from "../solve";
import { copy } from "../theme";
import { Shopping } from "./Plan";

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function BuildSteps({ title, solution }: { title: string; solution: Solution }) {
  const { plan, build, paper, settings } = solution;
  const solids = useMemo(() => previewSolids(build), [build]);
  const stuck = plan.parts.filter((r) => r.status !== "chosen");
  const label = (id: string) => build.parts.find((p) => p.id === id)?.label ?? id;
  return (
    <article className="page steps-page">
      {solids.length > 0 && (
        <figure className="steps-model">
          <MeshView still solids={solids} label={`${copy.previewTitle}, folded from paper`} />
          <figcaption>{copy.previewTitle}</figcaption>
        </figure>
      )}
      <h1>{title}</h1>
      <p className="steps-verdict">{plan.verdict}</p>
      <p>
        {pack.skillScale[settings.skill].label} · {settings.heightMm / 10} cm tall
        {settings.maxMakes !== undefined && <> · up to {settings.maxMakes} pieces to cut and fold</>} · {paper.headline}
      </p>
      <h2>Build steps</h2>
      <ol className="steps">
        {build.steps.map((s) => (
          <li key={`${s.partId}:${s.text}`}>
            <span>{s.text}</span>
            <span className="step-meta">{pack.skillScale[s.skill].label}</span>
          </li>
        ))}
      </ol>
      {stuck.length > 0 && <p>Not in this build: {stuck.map((r) => `${label(r.partId)} (${r.status === "blocked" ? "too hard for this age band" : r.status === "unpriced" ? "no price found" : r.status})`).join(", ")}.</p>}
      <Shopping plan={plan} parts={build.parts} />
      <p className="steps-hint">{copy.printHint}</p>
    </article>
  );
}

export function Print({ flow, setup, dispatch }: { flow: Dissected; setup: Setup; dispatch: Dispatch<Action> }) {
  const solution = useSolution(flow, setup);
  const back = (
    <button className="ghost" onClick={() => dispatch({ type: "go", step: "plan" })}>
      Back to the plan
    </button>
  );
  if (!solution.paper.ok) {
    return (
      <div className="print">
        <p className="note">This plan does not glue together yet.</p>
        {back}
      </div>
    );
  }
  const { plan, build, paper } = solution;
  const name = drawings.find((d) => d.id === flow.sample)?.title ?? "Our monster";
  const title = `${name}${flow.sample ? ` (${copy.seeded})` : ""}`;
  const sheets = layoutSheets(build);
  const exportJson = () => download(`${flow.sample ?? "monster"}-plan.json`, { packId: pack.id, title, settings: solution.settings, verdict: plan.verdict, paper, plan });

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
        <BuildSteps title={title} solution={solution} />
        {sheets.map((sheet, i) => {
          const heading = `${title} · sheet ${i + 1} of ${sheets.length} · ${paper.headline}`;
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
