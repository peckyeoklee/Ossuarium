import { useState, type Dispatch } from "react";
import { drawings, kinds, PART_TOOLS, readDrawing, type Tool } from "../../../../packs/papercraft";
import type { Action, Sketch } from "../flow";
import { copy, crayon } from "../theme";
import { Canvas } from "./Canvas";

const TOOLS: { tool: Tool; label: string }[] = [
  ...PART_TOOLS.map((id) => ({ tool: id as Tool, label: kinds[id].label })),
  { tool: "pen", label: copy.pen! },
];

function Crayons({ tool, onPick }: { tool: Tool; onPick: (tool: Tool) => void }) {
  return (
    <div className="crayons" role="group" aria-label="Crayons">
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          className={`crayon${t.tool === "pen" ? " is-pen" : ""}`}
          aria-pressed={t.tool === tool}
          onClick={() => onPick(t.tool)}
        >
          <span className="swatch" style={{ background: crayon(t.tool) }} />
          {t.label}
        </button>
      ))}
    </div>
  );
}

function Samples({ current, onPick }: { current: string | null; onPick: (id: string) => void }) {
  return (
    <section className="samples">
      <h2>{copy.samples}</h2>
      {drawings.map((d) => (
        <button key={d.id} className="sample" aria-pressed={d.id === current} onClick={() => onPick(d.id)}>
          {d.title}
          <span className="tag">{copy.seeded}</span>
        </button>
      ))}
    </section>
  );
}

export function Draw({ flow, dispatch }: { flow: Sketch; dispatch: Dispatch<Action> }) {
  const [tool, setTool] = useState<Tool>("body");
  const empty = flow.drawing.strokes.length === 0;

  // Read step: the pack's stroke reader runs on this device, from the crayon strokes alone.
  const next = () => dispatch({ type: "read", dissection: readDrawing(flow.drawing) });

  return (
    <div className="draw">
      <aside className="draw-tools">
        <Crayons tool={tool} onPick={setTool} />
      </aside>
      <section className="draw-paper">
        <h1 className="prompt">{copy.drawPrompt}</h1>
        <Canvas drawing={flow.drawing} tool={tool} label="Drawing paper" onStroke={(stroke) => dispatch({ type: "stroke", stroke })} />
        <p className="privacy">{copy.privacy}</p>
      </section>
      <aside className="draw-actions">
        <div className="row">
          <button className="ghost" disabled={empty} onClick={() => dispatch({ type: "undo" })}>
            {copy.undo}
          </button>
          <button className="ghost" disabled={empty} onClick={() => dispatch({ type: "clear" })}>
            {copy.clear}
          </button>
        </div>
        <button className="primary" disabled={empty} onClick={next}>
          Next: check my monster
        </button>
        <Samples current={flow.sample} onPick={(id) => dispatch({ type: "sample", id })} />
      </aside>
    </div>
  );
}
