import type { Sample } from "../../../core/pack";
import type { Price } from "../../../core/types";
import type { Reader } from "../../../core/vision";
import { readDrawing } from "../adapter";
import { toCoreParts } from "../reading";
import type { Drawing } from "../types";
import { drawings } from "./drawings";

// Seeded demo prices. They are illustrative placeholders for the papercraft pack, not captured from a shop,
// and are labelled "seeded" everywhere they appear. "foam-cones" is deliberately missing: it shows as "no price found".
const CAPTURED = "2026-12-03";
const seeded = (cents: number, slug: string): Price => ({
  cents,
  currency: "USD",
  source: "Paper Haunt example prices (not from a shop)",
  url: `https://example.com/seeded/papercraft/${slug}`,
  capturedAt: CAPTURED,
  kind: "seeded",
});

export const prices: Record<string, Price> = {
  card: seeded(45, "a4-card-sheet"),
  "gift-box": seeded(399, "cardboard-gift-box-small"),
  "foam-ball": seeded(249, "craft-foam-ball"),
  "googly-eyes": seeded(249, "googly-eyes-pack"),
  "pipe-cleaners": seeded(199, "pipe-cleaners-pack"),
  "craft-feathers": seeded(299, "craft-feathers-pack"),
};

const isDrawing = (x: unknown): x is Drawing => typeof x === "object" && x !== null && Array.isArray((x as Drawing).strokes);

export const samples: Sample[] = drawings.map((d) => ({
  id: d.id,
  name: d.title,
  picture: d.id,
  reading: toCoreParts(readDrawing(d.drawing).parts),
  prices,
}));

/**
 * The stroke reader. A Drawing is read on the device from its crayon strokes (no model, no network). A sample id
 * answers with that sample's recorded reading, labelled "replayed".
 */
export const strokeReader: Reader = async (picture) => {
  if (isDrawing(picture)) return { parts: toCoreParts(readDrawing(picture).parts) };
  const found = samples.find((s) => s.id === picture);
  if (!found) throw new Error(`no sample "${String(picture)}"`);
  return { parts: found.reading.map((p) => ({ ...p })), label: "replayed" };
};

export { drawings };
