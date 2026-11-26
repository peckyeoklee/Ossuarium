import type { Box, Drawing } from "../../../../packs/papercraft";
import { crayon } from "../theme";

const PAD = 12;

export function DrawingPreview({ drawing, highlight }: { drawing: Drawing; highlight: Box | null }) {
  return (
    <svg className="preview" viewBox={`0 0 ${drawing.width} ${drawing.height}`} role="img" aria-label="Your drawing">
      <rect width={drawing.width} height={drawing.height} className="preview-paper" />
      {drawing.strokes.map((s, i) => (
        <polyline
          key={i}
          points={s.points.map((p) => `${p.x},${p.y}`).join(" ")}
          stroke={crayon(s.tool)}
          strokeWidth={s.tool === "pen" ? 4 : 10}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {highlight && (
        <rect
          className="preview-focus"
          x={highlight.x - PAD}
          y={highlight.y - PAD}
          width={highlight.w + 2 * PAD}
          height={highlight.h + 2 * PAD}
          rx={PAD}
        />
      )}
    </svg>
  );
}
