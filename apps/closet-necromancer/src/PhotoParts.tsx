import type { Region, Reading } from "./reading";

interface Props {
  reading: Reading;
  /** the part to draw bold; the others are drawn thin. */
  active?: string | null;
  /** parts the reader was unsure of: dashed. */
  unsure: readonly string[];
  /** parts left out: not drawn. */
  hidden?: readonly string[];
}

/** The costume photo with a thin outline round each part the reader found. Parts without a box are not drawn. */
export function PhotoParts({ reading, active = null, unsure, hidden = [] }: Props) {
  const photo = reading.photo;
  if (!photo) return null;
  const { width: w, height: h } = photo;
  const u = w / 300;
  const boxes = reading.parts.flatMap((p) => {
    const r: Region | undefined = reading.boxes[p.id];
    return r && p.category !== "brim" && !hidden.includes(p.id) ? [{ id: p.id, label: p.label, r }] : [];
  });
  boxes.sort((a, b) => (a.id === active ? 1 : b.id === active ? -1 : b.r.w * b.r.h - a.r.w * a.r.h));
  return (
    <figure className="cn-photo">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="The costume photo, with the parts outlined">
        <image href={photo.url} width={w} height={h} />
        {boxes.map(({ id, r }) => (
          <rect
            key={id}
            className={`cn-photo__box${id === active ? " is-active" : ""}${unsure.includes(id) ? " is-unsure" : ""}`}
            x={r.x * w}
            y={r.y * h}
            width={r.w * w}
            height={r.h * h}
            rx={3 * u}
            strokeWidth={(id === active ? 3 : 1.5) * u}
            strokeDasharray={unsure.includes(id) ? `${5 * u} ${3 * u}` : undefined}
          />
        ))}
      </svg>
      {photo.credit && <figcaption>Photo: {photo.credit}</figcaption>}
    </figure>
  );
}
