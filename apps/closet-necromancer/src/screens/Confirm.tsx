import {
  Button,
  PlanFooter,
  Stage,
  type StageItem,
} from "../../../../ui/index";
import { unsure } from "../flow";
import type { Reading } from "../reading";
import { Voice } from "../Voice";
import { say } from "../lines";

interface Props {
  reading: Reading;
  keep: Record<string, boolean>;
  onKeep: (partId: string, keep: boolean) => void;
  onRemove: (partId: string) => void;
  onBack: () => void;
  onNext: () => void;
}

/** The photo frame on the 1000 x 640 stage: centred in x 350 to 650, at most 600 tall, aspect ratio kept. */
function frameOf(reading: Reading) {
  const w = reading.photo?.width ?? 2;
  const h = reading.photo?.height ?? 3;
  const k = Math.min(300 / w, 600 / h);
  const fw = w * k;
  const fh = h * k;
  return { x: 500 - fw / 2, y: 320 - fh / 2, w: fw, h: fh };
}

const words = (category: string) => {
  const s = category.replace(/[-_]+/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Check the parts: answer for each unsure one (it stays out until kept), remove anything the reader got wrong. */
export function Confirm({
  reading,
  keep,
  onKeep,
  onRemove,
  onBack,
  onNext,
}: Props) {
  const doubts = unsure(reading);
  const doubtIds = doubts.map((p) => p.id);
  const shown = reading.parts.filter((p) => p.category !== "brim");
  const frame = frameOf(reading);
  const photo = reading.photo;

  const items: StageItem[] = shown.map((p, i) => {
    const r = reading.boxes[p.id];
    const anchor: [number, number] = r
      ? [
          frame.x + (r.x + r.w / 2) * frame.w,
          frame.y + (r.y + r.h / 2) * frame.h,
        ]
      : [500, 320];
    const doubt = doubtIds.includes(p.id);
    const answer = keep[p.id];
    return {
      id: p.id,
      n: i + 1,
      name: p.label,
      sub: doubt ? `${words(p.category)}, not sure` : words(p.category),
      anchor,
      removed: doubt && answer !== true,
      right:
        !doubt && p.parent !== null ? (
          <button
            type="button"
            className="cn-remove"
            onClick={() => onRemove(p.id)}
            aria-label={`Remove ${p.label}`}
          >
            Remove
          </button>
        ) : undefined,
      below: doubt ? (
        <div
          className="cn-choice"
          role="group"
          aria-label={`${p.label}: keep it or leave it out`}
        >
          <button
            type="button"
            aria-pressed={answer === true}
            onClick={() => onKeep(p.id, true)}
          >
            Keep it
          </button>
          <button
            type="button"
            aria-pressed={answer !== true}
            onClick={() => onKeep(p.id, false)}
          >
            Leave it out
          </button>
        </div>
      ) : undefined,
    };
  });

  const svg = (
    <svg
      viewBox="0 0 1000 640"
      width="100%"
      height="100%"
      fill="none"
      stroke="var(--ink)"
      strokeWidth={2}
      strokeLinejoin="round"
    >
      {photo && (
        <image
          href={photo.url}
          x={frame.x}
          y={frame.y}
          width={frame.w}
          height={frame.h}
          preserveAspectRatio="xMidYMid slice"
        />
      )}
      <rect
        x={frame.x}
        y={frame.y}
        width={frame.w}
        height={frame.h}
        fill={photo ? "none" : "var(--card)"}
      />
    </svg>
  );

  return (
    <section className="cn-screen" aria-labelledby="confirm-title">
      <Voice>{say.confirm(shown.length, doubts.length)}</Voice>
      <h1 id="confirm-title" className="cn-title" tabIndex={-1}>
        Check the parts
      </h1>
      <Stage
        label={
          photo
            ? "The costume photo, with each part numbered"
            : "The costume, with each part numbered"
        }
        model={{ svg }}
        items={items}
      />
      {photo?.credit && <p className="cn-credit">Photo: {photo.credit}</p>}
      <PlanFooter
        hint={
          doubts.length > 0
            ? "Parts marked not sure stay out of the plan until you keep them."
            : "Every part is accounted for."
        }
      >
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>Next: skill and budget</Button>
      </PlanFooter>
    </section>
  );
}
