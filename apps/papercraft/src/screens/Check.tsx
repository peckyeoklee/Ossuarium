import { useState, type Dispatch } from "react";
import { kinds, PART_TOOLS, type Frame, type PaperPart, type PartTool, type ShapeHint, type View } from "../../../../packs/papercraft";
import { hasBody, ready, unsure, viewUnsure, type Action, type Fix, type Dissected } from "../flow";
import { copy, crayon } from "../theme";
import { DrawingPreview } from "./DrawingPreview";

const HINTS: { hint: ShapeHint; label: string }[] = [
  { hint: "blocky", label: "Blocky, like a box" },
  { hint: "round", label: "Round" },
  { hint: "pointy", label: "Pointy" },
  { hint: "thin", label: "Thin" },
];
const hintLabel = (hint: ShapeHint) => HINTS.find((h) => h.hint === hint)!.label;

const VIEWS: { view: View; label: string }[] = [
  { view: "front", label: "Looking at me" },
  { view: "side", label: "Walking sideways" },
];

function Facing({ frame, onPick }: { frame: Frame; onPick: (view: View) => void }) {
  const asking = viewUnsure(frame);
  return (
    <section className={`facing${asking ? " is-unsure" : ""}`} aria-label="Which way is your monster facing?">
      <h2>Which way is your monster facing?</h2>
      <div className="facing-choices">
        {VIEWS.map((v) => (
          <button key={v.view} aria-pressed={!asking && frame.view.value === v.view} onClick={() => onPick(v.view)}>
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
      <button className={`chip${part.needsConfirmation ? " is-unsure" : ""}`} aria-expanded={open} onClick={onTap}>
        <span className="swatch" style={{ background: crayon(part.category as PartTool) }} />
        <span className="chip-name">{part.label}</span>
        <span className="chip-hint">{hintLabel(part.attrs.hint)}</span>
        {part.needsConfirmation && (
          <span className="chip-unsure" aria-label="not sure">
            ?
          </span>
        )}
      </button>
    </li>
  );
}

function Editor({ part, onFix, onLeaveOff, onDone }: { part: PaperPart; onFix: (fix: Fix) => void; onLeaveOff: () => void; onDone: () => void }) {
  return (
    <section className="editor" aria-label={`Fix ${part.label}`}>
      <h2>What is {part.label}?</h2>
      <div className="choices">
        {PART_TOOLS.map((id) => (
          <button key={id} aria-pressed={id === part.category} onClick={() => onFix({ category: id })}>
            <span className="swatch" style={{ background: crayon(id) }} />
            {kinds[id].label}
          </button>
        ))}
      </div>
      <h2>What shape is it?</h2>
      <div className="choices">
        {HINTS.map((h) => (
          <button key={h.hint} aria-pressed={h.hint === part.attrs.hint} onClick={() => onFix({ hint: h.hint })}>
            {h.label}
          </button>
        ))}
      </div>
      <div className="row">
        {part.needsConfirmation && (
          <button className="primary" onClick={() => onFix({})}>
            Yes, that's right
          </button>
        )}
        {part.category !== "body" && (
          <button className="ghost" onClick={onLeaveOff}>
            Leave it off
          </button>
        )}
        <button className="ghost" onClick={onDone}>
          Done
        </button>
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
  const nextLabel = facing
    ? "Say which way it faces first"
    : pending > 0
      ? `Check the ${pending === 1 ? "part" : `${pending} parts`} with a ? first`
      : "Make the plan";

  return (
    <div className="check">
      <h1>{copy.checkTitle}</h1>
      {!hasBody(parts) && <p className="alert">{copy.noBody}</p>}
      <Facing frame={flow.frame} onPick={(view) => dispatch({ type: "view", view })} />
      <p className="note">{pending > 0 ? copy.unsure : "Tap a part to change what it is or its shape."}</p>
      <div className="check-layout">
        <DrawingPreview drawing={flow.drawing} highlight={open?.attrs.box ?? null} />
        <div className="check-parts">
          <ul className="chips">
            {parts.map((p) => (
              <Chip key={p.id} part={p} open={p.id === openId} onTap={() => setOpenId(p.id === openId ? null : p.id)} />
            ))}
          </ul>
          {open && (
            <Editor
              part={open}
              onFix={(fix) => dispatch({ type: "fix", id: open.id, fix })}
              onLeaveOff={() => {
                dispatch({ type: "leaveOff", id: open.id });
                setOpenId(null);
              }}
              onDone={() => setOpenId(null)}
            />
          )}
        </div>
      </div>
      <nav className="steps-nav">
        <button className="ghost" onClick={() => dispatch({ type: "go", step: "draw" })}>
          Back to drawing
        </button>
        <button className="primary" disabled={!ready(flow)} onClick={() => dispatch({ type: "go", step: "plan" })}>
          {nextLabel}
        </button>
      </nav>
    </div>
  );
}
