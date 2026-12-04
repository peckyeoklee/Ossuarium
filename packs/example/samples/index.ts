import type { Part, Price } from "../../../core/types";
import type { Sample } from "../../../core/pack";
import type { Reader } from "../../../core/vision";

// Seeded demo prices. They are illustrative placeholders for the example pack, not captured from a shop.
const seeded = (cents: number, slug: string): Price => ({
  cents,
  currency: "USD",
  source: "Skeleton Key seeded demo catalogue",
  url: `https://example.com/seeded/birdhouse/${slug}`,
  capturedAt: "2026-12-02",
  kind: "seeded",
});

export const prices: Record<string, Price> = {
  "base-board": seeded(899, "base-board"),
  "dowel-pack": seeded(349, "dowel-pack"),
  "ready-box": seeded(1499, "ready-box"),
  "roof-kit": seeded(1299, "roof-kit"),
  "cup-hook": seeded(199, "cup-hook"),
  "pine-plank": seeded(1099, "pine-plank"),
  // "eye-screw" is deliberately missing: it shows as "no price found".
};

const part = (id: string, category: string, label: string, confidence: number, parent: string | null, copies = 1): Part => ({
  id, category, label, confidence, parent, copies, needsConfirm: confidence < 0.6,
});

const full: Part[] = [
  part("base", "base", "Base board", 0.95, null),
  part("post", "post", "Corner posts", 0.9, "base", 2),
  part("body", "body", "Birdhouse body", 0.97, "base"),
  part("roof", "roof", "Pitched roof", 0.85, "body"),
  part("perch", "perch", "Perch", 0.72, "body"),
  part("hook", "hook", "Hanging hook", 0.4, "roof"), // below 0.6: needs confirming
];

export const samples: Sample[] = [
  { id: "birdhouse-full", name: "Birdhouse with hook", picture: "birdhouse-full", reading: full, prices },
  {
    id: "birdhouse-plain",
    name: "Plain birdhouse",
    picture: "birdhouse-plain",
    reading: full.filter((p) => p.id !== "hook" && p.id !== "perch").map((p) => ({ ...p })),
    prices,
  },
  {
    // A birdhouse on a pole: the perch sits at exactly 0.6, which passes; the hook (0.45) waits for the user.
    id: "birdhouse-pole",
    name: "Birdhouse on a pole",
    picture: "birdhouse-pole",
    reading: [
      part("base", "base", "Ground plate", 0.93, null),
      part("pole", "pole", "Pole", 0.88, "base"),
      part("body", "body", "Birdhouse body", 0.96, "pole"),
      part("roof", "roof", "Pitched roof", 0.82, "body"),
      part("perch", "perch", "Perch", 0.6, "body"),
      part("hook", "hook", "Hanging hook", 0.45, "roof"),
    ],
    prices,
  },
];

/** Fixture reader: answers with the recorded reading of a sample, labelled "replayed". */
export const exampleReader: Reader = async (picture) => {
  const id = typeof picture === "string" ? picture : (picture as { sample?: string } | null)?.sample;
  const found = samples.find((s) => s.id === id);
  if (!found) throw new Error(`no sample "${String(id)}"`);
  return { parts: found.reading.map((p) => ({ ...p })), label: "replayed" };
};
