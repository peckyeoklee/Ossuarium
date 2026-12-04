// Recorded readings of four sample photos, replayed. Each was the answer of anthropic/claude-sonnet-5.5
// to the costume reading prompt (old engine branch, evals/costume/recordings), captured on the date shown.
// Only id, category, label, confidence, parent and copies are kept; boxes live in the app for its overlay.
import type { Part } from "../../../core/types";

export interface Recorded {
  id: string;
  name: string;
  model: string;
  recordedAt: string;
  parts: Part[];
}

const p = (id: string, category: string, label: string, confidence: number, parent: string | null, copies = 1): Part => ({
  id, category, label, confidence, parent, copies, needsConfirm: confidence < 0.6,
});

export const recorded: Recorded[] = [
  {
    id: "witch-stairs",
    name: "Witch on the stairs",
    model: "anthropic/claude-sonnet-5.5",
    recordedAt: "2026-11-26T20:28:04.469Z",
    parts: [
      p("dress", "top", "black long-sleeve dress", 0.9, null),
      p("cape", "outer", "black cape with neck tie", 0.9, "dress"),
      p("leggings", "bottom", "black leggings", 0.6, "dress"),
      p("sandals", "footwear", "black strappy sandals", 0.85, "leggings"),
      p("witch-hat", "headwear", "black pointed witch hat", 0.92, "dress"),
      p("bracelet", "accessory", "bead bracelet", 0.4, "dress"),
    ],
  },
  {
    id: "witch-pink-skirt",
    name: "Witch with a pink skirt",
    model: "anthropic/claude-sonnet-5.5",
    recordedAt: "2026-11-26T20:28:05.567Z",
    parts: [
      p("black-top", "top", "black blouse with collar", 0.8, null),
      p("velvet-cloak", "outer", "black velvet hooded cloak", 0.92, "black-top"),
      p("pink-skirt", "bottom", "magenta skirt with black tattered overlay", 0.88, "black-top"),
      p("skirt-sash", "accessory", "black tie sash", 0.5, "pink-skirt"),
      p("lace-up-shoes", "footwear", "black lace-up shoes with striped laced socks", 0.7, "pink-skirt"),
      p("witch-hat", "headwear", "tall black witch hat with feather trim and web", 0.93, "black-top"),
      p("glasses", "accessory", "purple-framed glasses", 0.85, "black-top"),
      p("lipstick", "makeup", "dark pink lipstick", 0.5, "black-top"),
    ],
  },
  {
    id: "vampire-pirate-hat",
    name: "Vampire in a tricorn hat",
    model: "anthropic/claude-sonnet-5.5",
    recordedAt: "2026-11-26T20:28:17.438Z",
    parts: [
      p("dress", "top", "distressed white-grey ghost dress", 0.9, null),
      p("wig", "hair", "curly auburn wig", 0.9, "dress"),
      p("hat", "headwear", "grey wide-brim hat with black lace", 0.9, "wig"),
      p("makeup", "makeup", "white ghost face makeup with red eyes and lips", 0.85, "dress"),
      p("lace-shawl", "outer", "black spiderweb lace shawl", 0.7, "dress"),
      p("necklace", "accessory", "blue beaded necklace", 0.9, "dress"),
      p("cameo", "accessory", "cameo brooch with grey ribbon", 0.8, "dress"),
      p("belt", "accessory", "embellished gold lace waist belt", 0.7, "dress"),
      p("gloves", "accessory", "blue velvet fingerless gloves", 0.9, "dress"),
    ],
  },
  {
    id: "vampire-street",
    name: "Vampire in the street",
    model: "anthropic/claude-sonnet-5.5",
    recordedAt: "2026-11-26T20:30:02.896Z",
    parts: [
      p("shirt", "top", "torn burgundy satin shirt", 0.85, null),
      p("jacket", "outer", "black embroidered studded jacket", 0.88, "shirt"),
      p("cape", "outer", "blue lace cape", 0.85, "shirt"),
      p("jabot", "accessory", "white lace jabot", 0.85, "shirt"),
      p("cuffs", "accessory", "white lace cuffs", 0.7, "jacket", 2),
      p("trousers", "bottom", "paisley flared trousers", 0.9, "shirt"),
      p("shoes", "footwear", "black flat shoes", 0.8, "trousers"),
      p("hair", "hair", "long blonde hair", 0.5, "shirt"),
      p("hat", "headwear", "grey top hat", 0.92, "hair"),
      p("glasses", "accessory", "round dark glasses", 0.88, "shirt"),
      p("makeup", "makeup", "pale vampire makeup with fangs", 0.85, "shirt"),
    ],
  },
];
