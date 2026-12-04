import { useState, type Dispatch } from "react";
import { Button } from "../../../../ui/Button";
import { kinds, PART_TOOLS, type Frame, type PaperPart, type PartTool, type ShapeHint, type View } from "../../../../packs/papercraft";
import { hasBody, ready, unsure, viewUnsure, type Action, type Dissected, type Fix } from "../flow";
import { copy, crayon } from "../theme";
import { DrawingPreview } from "./DrawingPreview";

const HINTS: { hint: ShapeHint; label: string }[] = [
  { hint: "blocky", label: "Blocky" },
  { hint: "round", label: "Round" },
  { hint: "pointy", label: "Pointy" },
  { hint: "thin", label: "Flat" },
];
const hintLabel = (hint: ShapeHint) => HINTS.find((h) => h.hint === hint)!.label;

const VIEWS: { view: View; label: string }[] = [
  { view: "front", label: "Towards me" },
  { view: "side", label: "Sideways" },
];

function Facing({ frame, onPick }: { frame: Frame; onPick: (view: View) => void }) {
  return (
    <section className="ph-facing" aria-labelledby="facing-title">
      <h2 id="facing-title">Which way is it facing?</h2>
      <div className="ph-seg">
        {VIEWS.map((v) => (
          <button key={v.view} type="button" aria-pressed={!viewUnsure(frame) && frame.view.value === v.view} onClick={() => onPick(v.view)}>
            {v.label}
          </button>
        ))}
      </div>
    </section>
  );
}

function Chip({ part, open, onTap }: { part: PaperPart; open: boolean; onTap: () => void }) {
  return (
    <li>
      <button type="button" className={`ph-chip${part.needsConfirmation ? " is-unsure" : ""}`} aria-expanded={open} onClick={onTap}>
        <span className="ph-swatch" style={{ background: crayon(part.category) }} aria-hidden="true" />
        <span className="ph-chip__name">{part.label}</span>
        <span className="ph-chip__hint">{hintLabel(part.attrs.hint)}</span>
        {part.needsConfirmation && (
          <span className="ph-chip__unsure" aria-label="not sure, check it">
            ?
          </span>
        )}
      </button>
    </li>
  );
}

function Editor({ part, onFix, onLeaveOff, onDone }: { part: PaperPart; onFix: (fix: Fix) => void; onLeaveOff: () => void; onDone: () => void }) {
  return (
    <section className="ph-editor" aria-label={`Change ${part.label}`}>
      {part.needsConfirmation && <p className="ph-editor__ask">Is this a {hintLabel(part.attrs.hint).toLowerCase()} {kinds[part.category as PartTool].label.toLowerCase()}?</p>}
      <h3>What is it?</h3>
      <div className="ph-options">
        {PART_TOOLS.map((id) => (
          <button key={id} type="button" aria-pressed={id === part.category} onClick={() => onFix({ category: id })}>
            <span className="ph-swatch" style={{ background: crayon(id) }} aria-hidden="true" />
            {kinds[id].label}
          </button>
        ))}
      </div>
      <h3>What shape is it?</h3>
      <div className="ph-options">
        {HINTS.map((h) => (
          <button key={h.hint} type="button" aria-pressed={h.hint === part.attrs.hint} onClick={() => onFix({ hint: h.hint })}>
            {h.label}
          </button>
        ))}
      </div>
      <div className="ph-row">
        {part.needsConfirmation && (
          <Button variant="primary" size="sm" onClick={() => onFix({})}>
            Yes, that's right
          </Button>
        )}
        {part.category !== "body" && (
          <Button variant="ghost" size="sm" onClick={onLeaveOff}>
            Leave it off
          </Button>
        )}
        <Button variant="quiet" size="sm" onClick={onDone}>
          Close
        </Button>
      </div>
    </section>
  );
}

export function Check({ flow, dispatch }: { flow: Dissected; dispatch: Dispatch<Action> }) {
  const { parts } = flow;
  const [openId, setOpenId] = useState<string | null>(() => unsure(parts)[0]?.id ?? null);
  const open = parts.find((p) => p.id === openId) ?? null;
  const pending = unsure(parts).length;
  const facing = viewUnsure(flow.frame);
  const nextLabel = facing ? "Say which way it faces first" : pending > 0 ? `Check the ${pending === 1 ? "part" : `${pending} parts`} marked ? first` : "Make the manual";

  return (
    <div className="ph-check">
      <header className="ph-check__head">
        <h1>Check the parts</h1>
        <p>
          {parts.length === 0
            ? "No parts yet."
            : pending > 0
              ? `${parts.length} parts found. The ones marked ? need a yes before they go in the manual.`
              : `${parts.length} parts found. Tap a part to change what it is or its shape.`}
        </p>
      </header>
      {!hasBody(parts) && (
        <p className="ph-alert" role="alert">
          {copy.noBody}: go back and draw one with the body crayon.
        </p>
      )}
      <div className="ph-check__grid">
        <DrawingPreview drawing={flow.drawing} highlight={open?.attrs.box ?? null} />
        <div className="ph-check__parts">
          {facing && <Facing frame={flow.frame} onPick={(view) => dispatch({ type: "view", view })} />}
          <ul className="ph-chips" aria-label="Parts">
            {parts.map((p) => (
              <Chip key={p.id} part={p} open={p.id === openId} onTap={() => setOpenId(p.id === openId ? null : p.id)} />
            ))}
          </ul>
          {open && (
            <Editor
              part={open}
              onFix={(fix) => {
                dispatch({ type: "fix", id: open.id, fix });
                if (Object.keys(fix).length === 0) setOpenId(unsure(parts).find((p) => p.id !== open.id)?.id ?? null);
              }}
              onLeaveOff={() => {
                dispatch({ type: "leaveOff", id: open.id });
                setOpenId(null);
              }}
              onDone={() => setOpenId(null)}
            />
          )}
        </div>
      </div>
      <nav className="ph-nav" aria-label="Next">
        <Button variant="ghost" onClick={() => dispatch({ type: "go", step: "draw" })}>
          Back to the drawing
        </Button>
        <Button variant="primary" size="lg" disabled={!ready(flow)} onClick={() => dispatch({ type: "go", step: "make" })}>
          {nextLabel}
        </Button>
      </nav>
    </div>
  );
}
