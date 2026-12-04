import { useId } from "react";
import type { ReactNode } from "react";
import type { Solid } from "../core/types";
import { IsoDiagram } from "./IsoDiagram";
import {
  CALLOUT,
  MODEL_AREA,
  STAGE,
  layoutCallouts,
  modelAnchors,
} from "./stage";

export interface StageItem {
  id: string;
  n: number;
  name: string;
  sub?: string;
  /** the right-hand element of row 1: a price, or a Remove / Keep control. */
  right?: ReactNode;
  /** row 2: usually a ChoiceToggle. */
  below?: ReactNode;
  /** removed or left out: the model part fades to 0.2, the callout and leader to 0.45. */
  removed?: boolean;
  /** stage coordinates (1000 x 640). Defaults to the engine model's anchor for this id. */
  anchor?: [number, number];
}

export type StageModel =
  | { solids: Solid[]; yaw?: number; removed?: string[] }
  | { svg: ReactNode };

export interface StageProps {
  /** accessible name of the model drawing. */
  label: string;
  model: StageModel;
  items: StageItem[];
}

export interface CalloutProps extends StageItem {
  side?: "L" | "R";
}

/** One callout box: number circle, name, sub-line and the right-hand element in row 1; the optional row 2 below. */
export function Callout({
  n,
  name,
  sub,
  right,
  below,
  removed,
  side,
}: CalloutProps) {
  const cls = [
    "sk-callout",
    side ? `sk-callout--${side}` : "",
    removed ? "is-removed" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cls}>
      <div className="sk-callout__row">
        <span className="sk-callout__n">{n}</span>
        <span className="sk-callout__text">
          <span className="sk-callout__name">{name}</span>
          {sub ? <span className="sk-callout__sub">{sub}</span> : null}
        </span>
        {right ? <span className="sk-callout__right">{right}</span> : null}
      </div>
      {below ? <div className="sk-callout__below">{below}</div> : null}
    </div>
  );
}

export interface ChoiceOption {
  id: string;
  label: string;
  disabled?: boolean;
  /** why the option is not offered; shown as the button's title. */
  why?: string;
}

export interface ChoiceToggleProps {
  part: string;
  options: readonly ChoiceOption[];
  value: string | null;
  onChange: (id: string) => void;
}

/** The Own / Buy / Make control: one row of equal buttons in a 2px ink border. */
export function ChoiceToggle({
  part,
  options,
  value,
  onChange,
}: ChoiceToggleProps) {
  return (
    <div className="sk-choice" role="group" aria-label={`How to get ${part}`}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className="sk-choice__btn"
          aria-pressed={value === o.id}
          disabled={o.disabled}
          title={o.disabled ? o.why : undefined}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** CSS-escape an attribute value inside double quotes (and keep it from closing the style element). */
const cssString = (s: string) =>
  s.replace(/[\\"]/g, "\\$&").replace(/</g, "\\3C ").replace(/\n/g, "\\A ");

/** The 1000 x 640 stage: model in the middle, a dot and a leader line per part, a callout box at each end. Below 1040px (or when the parts do not fit) the callouts stack as a numbered list. */
export function Stage({ label, model, items }: StageProps) {
  const uid = "sk-stage-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const drawn = "solids" in model ? model : null;
  const solids = drawn ? drawn.solids : null;
  const computed = solids ? modelAnchors(solids, { yaw: drawn?.yaw ?? 0 }) : {};
  const anchorOf = (it: StageItem): [number, number] | null =>
    it.anchor ?? computed[it.id] ?? null;
  const ordered = [...items].sort((a, b) => a.n - b.n);
  const anchors = ordered.map((it) => ({ it, anchor: anchorOf(it) }));
  const placed = anchors.every((a) => a.anchor !== null)
    ? layoutCallouts(anchors.map((a) => ({ id: a.it.id, anchor: a.anchor! })))
    : null;
  const slot = new Map((placed ?? []).map((p) => [p.id, p]));
  const spread = placed !== null;
  const removedModel = new Set([
    ...(drawn?.removed ?? []),
    ...items.filter((i) => i.removed).map((i) => i.id),
  ]);
  const fade = [...removedModel]
    .map((id) => `.${uid} g[data-part="${cssString(id)}"]{opacity:.2}`)
    .join("");
  const pct = (v: number, o: number, size: number) =>
    `${(((v - o) / size) * 100).toFixed(2)}%`;

  // A supplied drawing is in stage coordinates (viewBox 0 0 1000 640, anchors on the same grid), so it fills the
  // whole stage; the engine model is fitted into the central area.
  const full = "svg" in model;
  const area = full ? { x: 0, y: 0, w: STAGE.w, h: STAGE.h } : MODEL_AREA;

  return (
    <div className={`sk-stage ${uid}`} data-layout={spread ? "spread" : "list"}>
      {fade ? <style>{fade}</style> : null}
      <div
        className={
          full ? "sk-stage__model sk-stage__model--full" : "sk-stage__model"
        }
      >
        {"svg" in model ? (
          <div className="sk-stage__svg" role="img" aria-label={label}>
            {model.svg}
          </div>
        ) : (
          <IsoDiagram
            solids={model.solids}
            variant="hero"
            yaw={drawn?.yaw ?? 0}
            title={label}
          />
        )}
        {anchors.map(({ it, anchor }) =>
          anchor ? (
            <span
              key={it.id}
              className={`sk-stage__pin${it.removed ? " is-removed" : ""}`}
              aria-hidden="true"
              style={{
                left: pct(anchor[0], area.x, area.w),
                top: pct(anchor[1], area.y, area.h),
              }}
            >
              {it.n}
            </span>
          ) : null,
        )}
      </div>
      {spread ? (
        <svg
          className="sk-stage__leaders"
          viewBox={`0 0 ${STAGE.w} ${STAGE.h}`}
          aria-hidden="true"
          focusable="false"
        >
          {anchors.map(({ it, anchor }) => {
            const p = slot.get(it.id)!;
            const x2 = p.side === "L" ? 290 : 710;
            return (
              <g
                key={it.id}
                className={
                  it.removed
                    ? "sk-stage__leader is-removed"
                    : "sk-stage__leader"
                }
                data-id={it.id}
              >
                <line
                  x1={anchor![0]}
                  y1={anchor![1]}
                  x2={x2}
                  y2={p.y + CALLOUT.attachY}
                />
                <circle cx={anchor![0]} cy={anchor![1]} r={5} />
              </g>
            );
          })}
        </svg>
      ) : null}
      <ol className="sk-stage__list">
        {anchors.map(({ it }) => {
          const p = slot.get(it.id);
          return (
            <li
              key={it.id}
              className={`sk-stage__item${p ? ` sk-stage__item--${p.side}` : ""}`}
              data-id={it.id}
              style={
                p
                  ? ({
                      ["--x" as string]: `${p.side === "L" ? CALLOUT.leftX : CALLOUT.rightX}px`,
                      ["--y" as string]: `${p.y}px`,
                    } as React.CSSProperties)
                  : undefined
              }
            >
              <Callout {...it} side={p?.side} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
