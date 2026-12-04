import type { Solid } from "../core/types";
import { Fragment } from "react";
import { isoScene, pointsAttr, segsPath, viewBoxAttr } from "./iso";
import type { Vec3, ViewBox } from "./iso";

export interface IsoDiagramProps {
  solids: readonly Solid[];
  /** part ids drawn bold as "new"; the rest are drawn as light grey earlier parts (variant "step"). */
  highlight?: readonly string[];
  /** mm offset applied to the highlighted solids, with a dashed arrow back to where they attach. */
  explode?: Vec3;
  /** "step": earlier parts grey, new parts bold. "hero" and "thumb": every part bold. */
  variant?: "step" | "hero" | "thumb";
  /** show "×N" next to the highlighted parts when there is more than one solid (default true). */
  callout?: boolean;
  /** turn the model about the vertical axis, in degrees, so its front faces the viewer more (see IsoOptions.yaw). */
  yaw?: number;
  /** accessible description of the drawing. */
  title: string;
  className?: string;
}

/** Black line-art isometric drawing of the solids (every primitive) on white. Shows a "diagram unavailable" placeholder when there are no solids. */
export function IsoDiagram({ solids, highlight = [], explode, variant = "step", callout = true, yaw = 0, title, className }: IsoDiagramProps) {
  const classes = ["sk-iso", `sk-iso--${variant}`, className].filter(Boolean).join(" ");
  if (solids.length === 0) {
    return (
      <div className={`${classes} sk-iso--empty`} role="img" aria-label={`${title} (diagram unavailable)`}>
        <svg viewBox="0 0 64 48" aria-hidden="true" className="sk-iso__empty-art">
          <path d="M32 6 54 18 32 30 10 18Z M10 18v14l22 12 22-12V18 M32 30v14" />
        </svg>
        <span>Diagram unavailable</span>
      </div>
    );
  }
  const step = variant === "step";
  const scene = isoScene(solids, step ? { highlight, explode, yaw } : { yaw });
  const count = step ? scene.highlightCount : 0;
  let vb: ViewBox = scene.viewBox;
  let label: { x: number; y: number; size: number } | null = null;
  if (step && callout && count > 1 && scene.highlightBounds) {
    const hb = scene.highlightBounds;
    const size = scene.unit * 8;
    const x = hb.x + hb.w + size * 0.35;
    const y = hb.y + size * 0.85;
    const right = x + size * 0.62 * (String(count).length + 1) + size * 0.3;
    if (right > vb.x + vb.w) vb = { ...vb, w: right - vb.x };
    if (y - size < vb.y) vb = { ...vb, y: y - size, h: vb.h + (vb.y - (y - size)) };
    label = { x, y, size };
  }
  return (
    <svg className={classes} viewBox={viewBoxAttr(vb)} role="img" aria-label={title} preserveAspectRatio="xMidYMid meet">
      {scene.boxes.map((b) => (
        <g key={b.key} className={b.highlight || !step ? "sk-iso__box is-new" : "sk-iso__box is-old"} data-part={b.partId} data-kind={b.kind}>
          {b.faces.map((f, i) => (
            <Fragment key={i}>
              <polygon className={`sk-iso__face sk-iso__face--${f.kind} sk-iso__face--t${f.tone}`} points={pointsAttr(f.points)} vectorEffect="non-scaling-stroke" />
              {f.creases.length > 0 && <path className="sk-iso__crease" d={segsPath(f.creases)} vectorEffect="non-scaling-stroke" />}
              {f.edges.length > 0 && <path className="sk-iso__edge" d={segsPath(f.edges)} vectorEffect="non-scaling-stroke" />}
            </Fragment>
          ))}
          {b.outline && <polygon className="sk-iso__outline" points={pointsAttr(b.outline)} vectorEffect="non-scaling-stroke" />}
        </g>
      ))}
      {scene.arrows.map((a) => (
        <g key={a.key} className="sk-iso__arrow">
          <line
            x1={a.from[0]}
            y1={a.from[1]}
            x2={a.to[0]}
            y2={a.to[1]}
            strokeWidth={scene.unit * 0.55}
            strokeDasharray={`${scene.unit * 1.8} ${scene.unit * 1.3}`}
            strokeLinecap="round"
          />
          <polygon points={pointsAttr(a.head)} />
        </g>
      ))}
      {label && (
        <text className="sk-iso__callout" x={label.x} y={label.y} fontSize={label.size}>
          ×{count}
        </text>
      )}
    </svg>
  );
}
