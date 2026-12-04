import { useEffect, useRef, useState, type Dispatch } from "react";
import { Button } from "../../../../ui/Button";
import { PlanFooter, TitleRow } from "../../../../ui/shell";
import { Stage, type StageItem } from "../../../../ui/StageView";
// A supplied model is drawn over the whole 1000 x 640 stage, so the frame is placed in stage coordinates.
import { STAGE } from "../../../../ui/stage";
import {
  kinds,
  PART_TOOLS,
  type Drawing,
  type Frame,
  type PaperPart,
  type PartTool,
  type ShapeHint,
  type View,
} from "../../../../packs/papercraft";
import {
  hasBody,
  ready,
  unsure,
  viewUnsure,
  type Action,
  type Dissected,
  type Fix,
} from "../flow";
import { copy, crayon } from "../theme";
import { DrawingPreview } from "./DrawingPreview";

const HINTS: { hint: ShapeHint; label: string }[] = [
  { hint: "blocky", label: "Blocky" },
  { hint: "round", label: "Round" },
  { hint: "pointy", label: "Pointy" },
  { hint: "thin", label: "Flat" },
];
const hintLabel = (hint: ShapeHint) =>
  HINTS.find((h) => h.hint === hint)!.label;

const VIEWS: { view: View; label: string }[] = [
  { view: "front", label: "Towards me" },
  { view: "side", label: "Sideways" },
];

function Facing({
  frame,
  onPick,
}: {
  frame: Frame;
  onPick: (view: View) => void;
}) {
  return (
    <section className="ph-facing" aria-labelledby="facing-title">
      <h2 id="facing-title">Which way is it facing?</h2>
      <div className="ph-seg">
        {VIEWS.map((v) => (
          <button
            key={v.view}
            type="button"
            aria-pressed={!viewUnsure(frame) && frame.view.value === v.view}
            onClick={() => onPick(v.view)}
          >
            {v.label}
          </button>
        ))}
      </div>
    </section>
  );
}

/** The callout's right-hand button. Its accessible name is still "<part> <shape>" (plus "not sure"); the words show in the callout. */
function Chip({
  part,
  open,
  onTap,
}: {
  part: PaperPart;
  open: boolean;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      className={`ph-chip${part.needsConfirmation ? " is-unsure" : ""}`}
      aria-expanded={open}
      onClick={onTap}
    >
      <span
        className="ph-swatch"
        style={{ background: crayon(part.category) }}
        aria-hidden="true"
      />
      <span className="ph-chip__name sk-visually-hidden">{part.label}</span>
      <span className="ph-chip__hint sk-visually-hidden">
        {hintLabel(part.attrs.hint)}
      </span>
      <span className="ph-chip__go" aria-hidden="true">
        Change
      </span>
      {part.needsConfirmation && (
        <span className="ph-chip__unsure" aria-label="not sure, check it">
          ?
        </span>
      )}
    </button>
  );
}

// The drawing sits in a 2px ink frame in the middle of the stage (x 350 to 650), whole, at its own aspect ratio.
const FRAME = { cx: 500, top: 40, w: 300, h: 560 };
const frameOf = (d: Drawing) => {
  const k = Math.min(FRAME.w / d.width, FRAME.h / d.height);
  const [w, h] = [d.width * k, d.height * k];
  return { k, x: FRAME.cx - w / 2, y: FRAME.top + (FRAME.h - h) / 2, w, h };
};
const pct = (v: number, o: number, size: number) =>
  `${(((v - o) / size) * 100).toFixed(2)}%`;

function Editor({
  part,
  onFix,
  onLeaveOff,
  onDone,
}: {
  part: PaperPart;
  onFix: (fix: Fix) => void;
  onLeaveOff: () => void;
  onDone: () => void;
}) {
  return (
    <section className="ph-editor" aria-label={`Change ${part.label}`}>
      {part.needsConfirmation && (
        <p className="ph-editor__ask">
          Is this a {hintLabel(part.attrs.hint).toLowerCase()}{" "}
          {kinds[part.category as PartTool].label.toLowerCase()}?
        </p>
      )}
      <h3>What is it?</h3>
      <div className="ph-options">
        {PART_TOOLS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === part.category}
            onClick={() => onFix({ category: id })}
          >
            <span
              className="ph-swatch"
              style={{ background: crayon(id) }}
              aria-hidden="true"
            />
            {kinds[id].label}
          </button>
        ))}
      </div>
      <h3>What shape is it?</h3>
      <div className="ph-options">
        {HINTS.map((h) => (
          <button
            key={h.hint}
            type="button"
            aria-pressed={h.hint === part.attrs.hint}
            onClick={() => onFix({ hint: h.hint })}
          >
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

export function Check({
  flow,
  dispatch,
}: {
  flow: Dissected;
  dispatch: Dispatch<Action>;
}) {
  const { parts } = flow;
  const [openId, setOpenId] = useState<string | null>(
    () => unsure(parts)[0]?.id ?? null,
  );
  const open = parts.find((p) => p.id === openId) ?? null;
  const pending = unsure(parts).length;
  const facing = viewUnsure(flow.frame);
  // why "Make the manual" is not available yet, in the footer instead of in the button's name
  const why = facing
    ? "Say which way it faces first."
    : pending > 0
      ? `Check the ${pending === 1 ? "part" : `${pending} parts`} marked ? first.`
      : undefined;

  // bring the editor into view when a part is tapped (not on first show)
  const editor = useRef<HTMLDivElement>(null);
  const tapped = useRef(false);
  useEffect(() => {
    if (tapped.current && openId)
      editor.current?.scrollIntoView?.({ block: "nearest" });
    tapped.current = false;
  }, [openId]);

  const f = frameOf(flow.drawing);
  const items: StageItem[] = parts.map((p, i) => ({
    id: p.id,
    n: i + 1,
    name: p.label,
    sub: `${hintLabel(p.attrs.hint)} shape${p.needsConfirmation ? ", check it" : ""}`,
    right: (
      <Chip
        part={p}
        open={p.id === openId}
        onTap={() => {
          tapped.current = true;
          setOpenId(p.id === openId ? null : p.id);
        }}
      />
    ),
    anchor: [
      f.x + (p.attrs.box.x + p.attrs.box.w / 2) * f.k,
      f.y + (p.attrs.box.y + p.attrs.box.h / 2) * f.k,
    ],
  }));

  return (
    <div className="ph-check">
      <TitleRow
        title="Check the parts"
        sub={
          parts.length === 0
            ? "No parts yet."
            : pending > 0
              ? `${parts.length} parts found. The ones marked ? need a yes before they go in the manual.`
              : `${parts.length} parts found. Tap a part to change what it is or its shape.`
        }
      />
      {!hasBody(parts) && (
        <p className="ph-alert" role="alert">
          {copy.noBody}: go back and draw one with the body crayon.
        </p>
      )}
      {facing && (
        <Facing
          frame={flow.frame}
          onPick={(view) => dispatch({ type: "view", view })}
        />
      )}
      <Stage
        label="Your drawing, with its parts numbered"
        items={items}
        model={{
          svg: (
            <div
              className="ph-frame"
              style={{
                left: pct(f.x, 0, STAGE.w),
                top: pct(f.y, 0, STAGE.h),
                width: `${((f.w / STAGE.w) * 100).toFixed(2)}%`,
              }}
            >
              <DrawingPreview
                drawing={flow.drawing}
                highlight={open?.attrs.box ?? null}
              />
            </div>
          ),
        }}
      />
      <div className="ph-check__parts">
        <div ref={editor} className="ph-check__editor">
          {open && (
            <Editor
              part={open}
              onFix={(fix) => {
                dispatch({ type: "fix", id: open.id, fix });
                if (Object.keys(fix).length === 0)
                  setOpenId(
                    unsure(parts).find((p) => p.id !== open.id)?.id ?? null,
                  );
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
      <PlanFooter hint={why}>
        <Button
          variant="ghost"
          onClick={() => dispatch({ type: "go", step: "draw" })}
        >
          Back to the drawing
        </Button>
        <Button
          variant="primary"
          disabled={!ready(flow)}
          onClick={() => dispatch({ type: "go", step: "make" })}
        >
          Make the manual
        </Button>
      </PlanFooter>
    </div>
  );
}
