import { useMemo, useState, type Dispatch } from "react";
import { Button } from "../../../../ui/Button";
import { TitleRow } from "../../../../ui/shell";
import { PhotoPicker, type PhotoSample } from "../../../../ui/PhotoPicker";
import {
  drawings,
  drawingSvg,
  kinds,
  PART_TOOLS,
  readDrawing,
  type Tool,
} from "../../../../packs/papercraft";
import type { Action, Sketch } from "../flow";
import { copy, crayon } from "../theme";
import { Canvas } from "./Canvas";

const TOOLS: { tool: Tool; label: string }[] = [
  ...PART_TOOLS.map((id) => ({ tool: id as Tool, label: kinds[id].label })),
  { tool: "pen", label: copy.pen! },
];

const svgUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function Crayons({
  tool,
  onPick,
}: {
  tool: Tool;
  onPick: (tool: Tool) => void;
}) {
  return (
    <div className="ph-crayons" role="group" aria-label="Crayons">
      {TOOLS.map((t) => (
        <button
          key={t.tool}
          type="button"
          className="ph-crayon"
          aria-pressed={t.tool === tool}
          onClick={() => onPick(t.tool)}
        >
          <span
            className="ph-swatch"
            style={{ background: crayon(t.tool) }}
            aria-hidden="true"
          />
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Draw({
  flow,
  dispatch,
}: {
  flow: Sketch;
  dispatch: Dispatch<Action>;
}) {
  const [tool, setTool] = useState<Tool>("body");
  const empty = flow.drawing.strokes.length === 0;
  const samples: PhotoSample[] = useMemo(
    () =>
      drawings.map((d) => ({
        id: d.id,
        label: d.title,
        src: svgUrl(drawingSvg(d.drawing, crayon)),
        alt: "",
      })),
    [],
  );

  // Read: the pack's stroke reader runs on this device, from the crayon strokes alone.
  const next = () =>
    dispatch({ type: "read", dissection: readDrawing(flow.drawing) });

  return (
    <div className="ph-choose">
      <TitleRow
        title="Make a paper Halloween decoration"
        sub="Pick one below or draw your own. You get cut-out patterns to print on A4 card and a step-by-step manual to fold and glue it."
      />

      <PhotoPicker
        className="ph-picker"
        samples={samples}
        selected={flow.sample}
        onSample={(id) => dispatch({ type: "pick", id })}
        label="Start from one of these"
      />

      <section className="ph-draw" aria-labelledby="draw-title">
        <div className="ph-draw__text">
          <h2 id="draw-title">Or draw your own</h2>
          <p>
            Draw each part with its own crayon: the body first, then a head,
            stem, ears, wings and so on. Use the pen for a face.
          </p>
        </div>
        <div className="ph-draw__grid">
          <Crayons tool={tool} onPick={setTool} />
          <div className="ph-paper">
            <Canvas
              drawing={flow.drawing}
              tool={tool}
              label={`Drawing paper, ${TOOLS.find((t) => t.tool === tool)!.label} crayon`}
              onStroke={(stroke) => dispatch({ type: "stroke", stroke })}
            />
          </div>
          <div className="ph-draw__actions">
            <Button variant="primary" disabled={empty} onClick={next}>
              Check my drawing
            </Button>
            <div className="ph-row">
              <Button
                variant="ghost"
                size="sm"
                disabled={empty}
                onClick={() => dispatch({ type: "undo" })}
              >
                {copy.undo}
              </Button>
              <Button
                variant="quiet"
                size="sm"
                disabled={empty}
                onClick={() => dispatch({ type: "clear" })}
              >
                {copy.clear}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
