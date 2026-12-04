import type { Sample } from "../../../core/pack";
import type { Part } from "../../../core/types";
import type { Reader } from "../../../core/vision";
import { prices } from "../catalogue";
import { withBrims } from "../hats";
import { recorded } from "./recorded";

const part = (id: string, category: string, label: string, confidence: number, parent: string | null): Part => ({
  id, category, label, confidence, parent, copies: 1, needsConfirm: confidence < 0.6,
});

/** An original character, drawn and labelled by hand for the demo (seeded). The broom is unsure on purpose. */
export const lanternWitch: Part[] = [
  part("blouse", "top", "Black blouse", 0.92, null),
  part("wig", "hair", "Grey wig", 0.85, "blouse"),
  part("hat", "headwear", "Pointed witch hat", 0.95, "wig"),
  part("face-paint", "makeup", "Green face paint", 0.7, "blouse"),
  part("cape", "outer", "Tattered cape", 0.88, "blouse"),
  part("skirt", "bottom", "Ragged skirt", 0.9, "blouse"),
  part("boots", "footwear", "Buckled boots", 0.8, "skirt"),
  part("lantern", "prop", "Jar lantern", 0.75, "blouse"),
  part("broom", "prop", "Gnarled broom", 0.55, "blouse"),
];

/** The pack's samples. Each reading is the recorded one plus the brims the pack adds under brimmed hats (hats.ts). */
export const samples: Sample[] = [
  { id: "lantern-witch", name: "Lantern witch (drawn, hand-labelled)", picture: "lantern-witch", reading: withBrims(lanternWitch), prices },
  ...recorded.map((r): Sample => ({ id: r.id, name: r.name, picture: r.id, reading: withBrims(r.parts), prices })),
];

/** Fixture reader: answers with the recorded reading of a sample (by id), labelled "replayed". */
export const costumeReader: Reader = async (picture) => {
  const id = typeof picture === "string" ? picture : (picture as { sample?: string } | null)?.sample;
  const found = samples.find((s) => s.id === id);
  if (!found) throw new Error(`no sample "${String(id)}"`);
  return { parts: found.reading.map((p) => ({ ...p })), label: "replayed" };
};

export { recorded };
