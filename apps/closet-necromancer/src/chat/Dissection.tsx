import type { CSSProperties, KeyboardEvent } from "react";
import type { Tier } from "../../../../packs/costume";
import type { Reading } from "../reading";
import { TIER_COLOR } from "../theme";
import { regionBox, sizeOf, Stage } from "../Witch";

const TAG: Record<Tier, string> = { buy: "BUY", own: "OWN", modify: "CHANGE", build: "MAKE" };

interface Props {
  reading: Reading;
  /** reveal: boxes drawn in one by one. own: tap boxes to mark owned. plan: boxes coloured by the chosen way. */
  mode: "reveal" | "own" | "plan";
  confirmed: readonly string[];
  own: readonly string[];
  tiers?: ReadonlyMap<string, Tier>;
  onTap?: (partId: string) => void;
}

/** The costume picture with every part boxed and labelled: the Necromancer's x-ray of the outfit. */
export function Dissection({ reading, mode, confirmed, own, tiers, onTap }: Props) {
  const size = sizeOf(reading.photo);
  const u = size.w / 300;
  const boxed = reading.parts.flatMap((p) => {
    const r = reading.boxes[p.id];
    return r ? [{ p, b: regionBox(r, size) }] : [];
  });
  // Big boxes first, so the small ones inside them stay on top and can be tapped.
  boxed.sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h);
  const font = 11 * u;
  const unboxed = reading.parts.filter((p) => !reading.boxes[p.id]);

  return (
    <div className={`dissection ${mode}`}>
      <Stage photo={reading.photo} dim={mode !== "own"}>
        {mode === "reveal" && <rect className="scan" x={0} y={0} width={size.w} height={6 * u} style={{ "--scan-to": `${size.h}px` } as CSSProperties} />}
        {boxed.map(({ p, b }, i) => {
          const tier = tiers?.get(p.id);
          const owned = own.includes(p.id);
          const unsure = p.needsConfirm && !confirmed.includes(p.id);
          const colour = mode === "plan" && tier ? TIER_COLOR[tier] : mode === "own" && owned ? "var(--tier-own)" : unsure ? "var(--unsure)" : "var(--lantern)";
          const tag = mode === "plan" && tier ? `${TAG[tier]} · ${p.label}` : mode === "own" && owned ? `✓ ${p.label}` : `${p.label}${unsure ? " ?" : ""}`;
          const tx = Math.min(b.x + 3 * u, size.w - tag.length * font * 0.55);
          const ty = Math.max(b.y + font + 2 * u, font + 2 * u);
          const tappable = mode === "own" && onTap;
          return (
            <g
              key={p.id}
              className={`bone${owned && mode === "own" ? " owned" : ""}`}
              style={{ animationDelay: mode === "reveal" ? `${300 + i * 140}ms` : undefined, color: colour }}
              {...(tappable
                ? {
                    role: "button",
                    tabIndex: 0,
                    "aria-pressed": owned,
                    "aria-label": `${p.label}${owned ? ", owned" : ""}`,
                    onClick: () => onTap(p.id),
                    onKeyDown: (e: KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onTap(p.id)),
                  }
                : {})}
            >
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={3 * u}
                pathLength={100}
                strokeWidth={(mode === "plan" ? 4 : mode === "own" && owned ? 3 : 2) * u}
                strokeDasharray={unsure && mode !== "plan" ? "3 2" : undefined}
                className="bone-box"
              />
              {mode !== "plan" && (
                <text x={tx} y={ty} fontSize={font} className="bone-tag" style={{ strokeWidth: 3 * u }}>
                  {tag}
                </text>
              )}
              {mode === "plan" && <title>{tag}</title>}
            </g>
          );
        })}
      </Stage>
      {(mode === "own" || mode === "reveal") && unboxed.length > 0 && (
        <div className="chips">
          {unboxed.map((p) => {
            const owned = own.includes(p.id);
            const unsure = p.needsConfirm && !confirmed.includes(p.id);
            return mode === "own" && onTap ? (
              <button key={p.id} type="button" className={`chip${owned ? " primary" : ""}`} aria-pressed={owned} onClick={() => onTap(p.id)}>
                {owned ? "✓ " : ""}
                {p.label}
              </button>
            ) : (
              <span key={p.id} className={`chip${unsure ? " unsure" : ""}`}>
                {p.label}
                {unsure ? " ?" : ""} <span className="muted small">{Math.round(p.confidence * 100)}%</span>
              </span>
            );
          })}
        </div>
      )}
      {reading.photo?.credit && <p className="small muted credit">Photo: {reading.photo.credit}</p>}
    </div>
  );
}

/** One part cut out of the picture, for "is this part of it?" questions. Falls back to its name when there is no box. */
export function Crop({ reading, partId }: { reading: Reading; partId: string }) {
  const r = reading.boxes[partId];
  if (!r) return null;
  const size = sizeOf(reading.photo);
  const b = regionBox(r, size);
  const padX = Math.max(b.w * 0.2, size.w * 0.04);
  const padY = Math.max(b.h * 0.2, size.h * 0.04);
  const x = Math.max(0, b.x - padX);
  const y = Math.max(0, b.y - padY);
  const w = Math.min(size.w - x, b.w + 2 * padX);
  const h = Math.min(size.h - y, b.h + 2 * padY);
  const u = Math.max(w, h) / 150;
  return (
    <div className="crop">
      <Stage photo={reading.photo} viewBox={`${x} ${y} ${w} ${h}`}>
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={2 * u} className="crop-box" strokeWidth={1.5 * u} />
      </Stage>
    </div>
  );
}
