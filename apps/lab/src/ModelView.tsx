import { useMemo } from "react";
import type { Model } from "../../../core/types";
import { isoFaces, type Tone } from "./lib";

interface Props {
  model: Model | "model unavailable" | null;
  tones: Record<string, Tone>;
  names: Record<string, string>;
  hover: string | null;
  onHover: (id: string | null) => void;
}

export function ModelView({ model, tones, names, hover, onHover }: Props) {
  const solids = model && model !== "model unavailable" ? model.solids : [];
  const { faces, viewBox } = useMemo(() => isoFaces(solids), [solids]);

  if (model === "model unavailable") {
    return <div className="model-empty">The engine could not build a model. The plan still prices.</div>;
  }
  if (faces.length === 0) return <div className="model-empty">No solids to draw yet.</div>;

  return (
    <figure className="model">
      <svg viewBox={viewBox} role="img" aria-label="3D model of the parts" onMouseLeave={() => onHover(null)}>
        {faces.map((f, i) => (
          <polygon
            key={i}
            points={f.points.map((p) => p.join(",")).join(" ")}
            className={`face side-${f.side} tone-${tones[f.partId] ?? "wait"}${hover && hover !== f.partId ? " dim" : ""}${hover === f.partId ? " lit" : ""}`}
            onMouseEnter={() => onHover(f.partId)}
          >
            <title>{names[f.partId] ?? f.partId}</title>
          </polygon>
        ))}
      </svg>
      <figcaption>
        {model?.heightMm} mm tall · {solids.length} solid{solids.length === 1 ? "" : "s"} · hover a part to find it
      </figcaption>
    </figure>
  );
}
