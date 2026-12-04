// A hand-written Manual for the UI preview and tests: a cardboard bat decoration about 25 cm tall.
// Demo data only. Every price is seeded from "UI preview fixture" at example.com and is not a real shop price.
import type { BoxLine, Manual, ManualStep, Price, ShoppingLine, Solid } from "../core/types";

const price = (cents: number): Price => ({
  cents,
  currency: "USD",
  source: "UI preview fixture",
  url: "https://example.com/ui-fixture",
  capturedAt: "2026-12-01",
  kind: "seeded",
});

// mm; y is up. Body on the floor, head on the body, ears on the head, eyes and fangs on the head's front face,
// wings beside the body.
const body: Solid[] = [{ partId: "body", copy: 0, center: [0, 70, 0], size: [90, 140, 70] }];
const head: Solid[] = [{ partId: "head", copy: 0, center: [0, 175, 0], size: [80, 70, 64] }];
const ears: Solid[] = [
  { partId: "ear", copy: 0, center: [-24, 230, 0], size: [22, 40, 16] },
  { partId: "ear", copy: 1, center: [24, 230, 0], size: [22, 40, 16] },
];
const eyes: Solid[] = [
  { partId: "eye", copy: 0, center: [-18, 186, 34], size: [16, 16, 4] },
  { partId: "eye", copy: 1, center: [18, 186, 34], size: [16, 16, 4] },
];
const fangs: Solid[] = [
  { partId: "fang", copy: 0, center: [-10, 158, 34], size: [8, 12, 4] },
  { partId: "fang", copy: 1, center: [10, 158, 34], size: [8, 12, 4] },
];
const wings: Solid[] = [
  { partId: "wing", copy: 0, center: [-130, 95, 0], size: [170, 110, 8] },
  { partId: "wing", copy: 1, center: [130, 95, 0], size: [170, 110, 8] },
];

const inTheBox: BoxLine[] = [
  { partId: "body", label: "Body tube", copies: 1, how: "make", cents: 180, optionId: "body-card", note: "Rolled from corrugated card" },
  { partId: "head", label: "Head box", copies: 1, how: "make", cents: 120, optionId: "head-card" },
  { partId: "ear", label: "Pointed ear", copies: 2, how: "make", cents: 40, optionId: "ear-card" },
  { partId: "eye", label: "Button eye", copies: 2, how: "own", cents: 0, optionId: "eye-own", note: "Two buttons from the sewing box" },
  { partId: "fang", label: "Fang", copies: 2, how: "missing", cents: null, note: "No seller found. Cut two triangles from white card instead." },
  { partId: "wing", label: "Felt wing", copies: 2, how: "buy", cents: 1198, optionId: "wing-felt" },
];

const materials: ShoppingLine[] = [
  { key: "card", label: "Corrugated card, A3 sheet", qty: 2, cents: 398, partIds: ["body", "head", "ear"], price: price(199) },
  { key: "paint", label: "Black acrylic paint, 75 ml", qty: 1, cents: 349, partIds: ["body", "head", "ear"], price: price(349) },
  { key: "glue", label: "PVA glue, 120 ml", qty: 1, cents: 249, partIds: ["head", "ear", "wing"], price: price(249) },
  { key: "wing-felt", label: "Felt bat wing", qty: 2, cents: 1198, partIds: ["wing"], price: price(599) },
];

const steps: ManualStep[] = [
  {
    n: 1,
    partIds: ["body"],
    onto: null,
    title: "Start with the body",
    text: "Roll the card into a tube, tape the seam inside and paint it black.",
    tips: ["Score the card every 2 cm so it rolls without creasing."],
    how: "make",
    scene: { solids: [...body], highlight: ["body"], explode: [0, 0, 0] },
  },
  {
    n: 2,
    partIds: ["head"],
    onto: "body",
    title: "Attach the head to the body",
    text: "Fold the head box, then glue it centred on top of the body.",
    tips: [],
    how: "make",
    scene: { solids: [...body, ...head], highlight: ["head"], explode: [0, 70, 0] },
  },
  {
    n: 3,
    partIds: ["ear"],
    onto: "head",
    title: "Attach the 2 ears to the head",
    text: "Glue one ear near each top corner of the head.",
    tips: ["Hold each ear for 30 seconds while the glue grabs."],
    how: "make",
    scene: { solids: [...body, ...head, ...ears], highlight: ["ear"], explode: [0, 50, 0] },
  },
  {
    n: 4,
    partIds: ["eye"],
    onto: "head",
    title: "Sew or glue on the 2 eyes",
    text: "Place the buttons level, a little above the middle of the face.",
    tips: [],
    how: "own",
    scene: { solids: [...body, ...head, ...ears, ...eyes], highlight: ["eye"], explode: [0, 0, 50] },
  },
  {
    n: 5,
    partIds: ["fang"],
    onto: "head",
    title: "Add the 2 fangs",
    text: "Glue the fangs just under the eyes, points down.",
    tips: [],
    how: "missing",
    scene: { solids: [...body, ...head, ...ears, ...eyes, ...fangs], highlight: ["fang"], explode: [0, 0, 40] },
  },
  {
    n: 6,
    partIds: ["wing"],
    onto: "body",
    title: "Attach the 2 wings to the body",
    text: "Glue one wing to each side of the body, tops level with the shoulders.",
    tips: ["Let it dry flat for an hour before you hang it."],
    how: "buy",
    scene: { solids: [...body, ...head, ...ears, ...eyes, ...fangs, ...wings], highlight: ["wing"], explode: [0, 70, 0] },
  },
];

export const batManual: Manual = { title: "Cardboard bat", inTheBox, materials, steps };

/** The same manual as if modelling had failed: every scene is empty, the text and prices stay. */
export const batManualNoModel: Manual = {
  ...batManual,
  steps: batManual.steps.map((s) => ({ ...s, scene: { ...s.scene, solids: [] } })),
};
