import {
  ChoiceToggle,
  linesFor,
  money,
  PriceInfo,
  type StageItem,
} from "../../../../ui/index";
import type { Manual, Part, Skill } from "../../../../core/index";
import { brimOf, canGet, type Want } from "../manual";

const WANTS: { want: Want; label: string }[] = [
  { want: "own", label: "Own it" },
  { want: "buy", label: "Buy it" },
  { want: "make", label: "Make it" },
];

const subOf = (how: string, note: string | undefined) =>
  how === "own"
    ? "You own this"
    : how === "missing"
      ? (note ?? "No way to get it yet")
      : `${how === "buy" ? "Buy" : "Make"}${note ? `: ${note}` : ""}`;

/** One stage callout per "in the box" line (a hat's brim goes with the hat): the price, and Own it / Buy it / Make it. */
export function changeItems(
  raw: Manual,
  shown: Manual,
  parts: readonly Part[],
  skill: Skill,
  anchors: Record<string, [number, number]>,
  onWant: (partId: string, want: Want | null) => void,
): StageItem[] {
  const lines = shown.inTheBox.filter(
    (l) => parts.find((p) => p.id === l.partId)?.category !== "brim",
  );
  return lines.map((l, i) => {
    const brim = brimOf(parts, l.partId);
    const how = l.how;
    const both = brim
      ? raw.inTheBox.find((b) => b.partId === brim.id)
      : undefined;
    const cents =
      l.cents === null || (both && both.cents === null)
        ? null
        : l.cents + (both?.cents ?? 0);
    const shops = [
      ...linesFor(l.partId, raw.materials),
      ...(brim ? linesFor(brim.id, raw.materials) : []),
    ];
    const unique = [...new Map(shops.map((s) => [s.key, s])).values()];
    return {
      id: l.partId,
      n: i + 1,
      name: l.label,
      sub: subOf(how, l.note),
      anchor: anchors[l.partId] ?? [500, 320],
      right: (
        <span className="cn-price">
          {how === "own" ? "$0.00" : money(cents)}
          {unique.length > 0 && how !== "own" && (
            <PriceInfo
              label={l.label}
              sources={unique.map((s) => ({
                label: unique.length > 1 ? s.label : undefined,
                price: s.price,
              }))}
            />
          )}
        </span>
      ),
      below: (
        <ChoiceToggle
          part={l.label.toLowerCase()}
          value={how === "own" || how === "buy" || how === "make" ? how : null}
          onChange={(id) => onWant(l.partId, id as Want)}
          options={WANTS.map(({ want: w, label }) => {
            const bad = [
              canGet(parts, l.partId, w, skill),
              ...(brim ? [canGet(parts, brim.id, w, skill)] : []),
            ].find((x) => !x.ok);
            return {
              id: w,
              label,
              ...(bad && !bad.ok ? { disabled: true, why: bad.why } : {}),
            };
          })}
        />
      ),
    };
  });
}

/** Unsure parts the wearer left out, each with "Add it back". */
export function LeftOut({
  leftOut,
  onKeep,
}: {
  leftOut: Part[];
  onKeep: (partId: string) => void;
}) {
  if (leftOut.length === 0) return null;
  return (
    <section className="cn-leftout sk-no-print" aria-labelledby="left-title">
      <h2 id="left-title" className="cn-subtitle">
        Left out
      </h2>
      <ul className="cn-left">
        {leftOut.map((p) => (
          <li key={p.id}>
            <span>{p.label}</span>
            <button
              type="button"
              className="cn-link"
              onClick={() => onKeep(p.id)}
            >
              Add it back
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
