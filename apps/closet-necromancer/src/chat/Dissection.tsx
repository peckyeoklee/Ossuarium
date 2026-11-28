import type { CSSProperties, KeyboardEvent } from "react";
import type { Tier } from "../../../../packs/costume";
import type { Reading } from "../solve";
import { TIER_COLOR } from "../theme";
import { regionBox, sizeOf, Stage } from "../Witch";
import { partsOf } from "./script";

const TAG: Record<Tier, string> = { buy: "BUY", own: "OWN", modify: "ALTER", build: "MAKE" };

interface Props {
  read: Reading;
  /** reveal: the hero moment, boxes drawn in one by one. own: tap boxes to mark owned. plan: boxes coloured by tier. */
  mode: "reveal" | "own" | "plan";
  tiers?: ReadonlyMap<string, Tier>;
  onTap?: (partId: string) => void;
}

/** The costume picture with every part boxed and labelled, the Necromancer's x-ray of the outfit. */
export function Dissection({ read, mode, tiers, onTap }: Props) {
  const size = sizeOf(read.photo);
  const u = size.w / 300;
  // Big boxes first, so the small ones inside them stay on top and can be tapped.
  const parts = partsOf(read)
    .map((p) => ({ p, b: regionBox(p.place.region, size) }))
    .sort((a, b) => b.b.w * b.b.h - a.b.w * a.b.h);
  const font = 11 * u;

  return (
    <div className={`dissection ${mode}`}>
      <Stage photo={read.photo} dim={mode !== "own"}>
        {mode === "reveal" && <rect className="scan" x={0} y={0} width={size.w} height={6 * u} style={{ "--scan-to": `${size.h}px` } as CSSProperties} />}
        {parts.map(({ p, b }, i) => {
          const tier = tiers?.get(p.id);
          const owned = p.attrs.owned !== "no";
          const unsure = p.needsConfirmation && !read.confirmed.has(p.id);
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
                strokeDasharray={unsure && mode !== "plan" ? `${3} ${2}` : undefined}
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
      {read.photo?.credit && <p className="small muted credit">Photo: {read.photo.credit}</p>}
    </div>
  );
}

/** One part cut out of the picture, for "is this part of it?" questions. */
export function Crop({ read, partId }: { read: Reading; partId: string }) {
  const part = read.parts.find((p) => p.id === partId);
  if (!part) return null;
  const size = sizeOf(read.photo);
  const b = regionBox(part.place.region, size);
  const padX = Math.max(b.w * 0.2, size.w * 0.04);
  const padY = Math.max(b.h * 0.2, size.h * 0.04);
  const x = Math.max(0, b.x - padX);
  const y = Math.max(0, b.y - padY);
  const w = Math.min(size.w - x, b.w + 2 * padX);
  const h = Math.min(size.h - y, b.h + 2 * padY);
  const u = Math.max(w, h) / 150;
  return (
    <div className="crop">
      <Stage photo={read.photo} viewBox={`${x} ${y} ${w} ${h}`}>
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={2 * u} className="crop-box" strokeWidth={1.5 * u} />
      </Stage>
    </div>
  );
}
