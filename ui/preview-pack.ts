// A small pack for the UI preview and tests: four paper and felt Halloween decorations (bat, jack-o'-lantern,
// ghost, witch hat). DEMO DATA: every price is seeded from "UI preview fixture" at example.com and is not a real
// shop price. The manuals in ui/fixtures.ts come from running the real engine on these samples.
import { definePack, type Pack, type Sample } from "../core/pack";
import { formatDollars, type Part, type Price, type RawOption, type Recipe, type Shape, type Shapes } from "../core/types";

export const PREVIEW_SOURCE = "UI preview fixture";
export const PREVIEW_URL = "https://example.com/ui-fixture";
export const PREVIEW_CAPTURED = "2026-12-01";

const seeded = (cents: number): Price => ({ cents, currency: "USD", source: PREVIEW_SOURCE, url: PREVIEW_URL, capturedAt: PREVIEW_CAPTURED, kind: "seeded" });

/** Seeded demo prices: a material id or a ready-made item id, to one pack's price. */
export const PREVIEW_PRICES: Record<string, Price> = {
  "black-card": seeded(499),
  "white-felt": seeded(549),
  "black-felt": seeded(549),
  glue: seeded(249),
  "felt-wings": seeded(599),
  "foam-pumpkin": seeded(699),
  ribbon: seeded(249),
};

const A4 = 210 * 297; // mm² in one A4 sheet
const recipes: Record<string, Recipe> = {
  "black-card": { name: "Black card, A4, 10 sheets", unit: "sheet", per: "area", factor: 1 / A4, packSize: 10 },
  "white-felt": { name: "White felt, A4, 6 sheets", unit: "sheet", per: "area", factor: 1 / A4, packSize: 6 },
  "black-felt": { name: "Black felt, A4, 6 sheets", unit: "sheet", per: "area", factor: 1 / A4, packSize: 6 },
  // glue cannot be seen in a picture, so it is an assumed material: about 1 ml per 20 cm² of glued surface
  glue: { name: "PVA glue, 120 ml (assumed)", unit: "ml", per: "area", factor: 1 / 2000, packSize: 120 },
};

// Silhouettes for cutouts: (u, v) in 0..1 of w×h, u to the right, v down from the top edge.
/** A left bat wing: the edge that meets the body is on the right (u = 1), the tip on the left, a scalloped hem. */
const WING: [number, number][] = [
  [1, 0.16], [0.72, 0.04], [0.38, 0], [0, 0.06], [0.1, 0.62], [0.22, 0.46], [0.36, 0.86], [0.52, 0.62], [0.68, 1], [0.84, 0.72], [1, 0.82],
];
const TRIANGLE_DOWN: [number, number][] = [[0, 0], [1, 0], [0.5, 1]];
const TRIANGLE_UP: [number, number][] = [[0.5, 0], [1, 1], [0, 1]];
/** A jack-o'-lantern grin with two teeth. */
const GRIN: [number, number][] = [
  [0, 0], [0.18, 0.3], [0.3, 0.3], [0.36, 0.08], [0.44, 0.34], [0.56, 0.34], [0.64, 0.08], [0.7, 0.3], [0.82, 0.3], [1, 0], [0.86, 0.72], [0.5, 1], [0.14, 0.72],
];
/** An 8-sided oval (ghost eyes and mouth). */
const OVAL: [number, number][] = Array.from({ length: 8 }, (_, i) => {
  const t = (Math.PI * 2 * i) / 8;
  return [Math.round((0.5 + 0.5 * Math.cos(t)) * 100) / 100, Math.round((0.5 + 0.5 * Math.sin(t)) * 100) / 100];
});
/** A sheet ghost's body: rounded shoulders, flared sides, a wavy hem. */
const SHEET: [number, number][] = [
  [0.22, 0], [0.78, 0], [0.9, 0.2], [0.95, 0.58], [1, 0.9], [0.9, 1], [0.8, 0.9], [0.7, 1], [0.6, 0.9], [0.5, 1], [0.4, 0.9], [0.3, 1], [0.2, 0.9], [0.1, 1], [0, 0.9], [0.05, 0.58], [0.1, 0.2],
];
/** A stubby ghost arm, joined to the body on the right (u = 1). */
const ARM: [number, number][] = [[1, 0], [0.35, 0.1], [0, 0.45], [0.2, 0.9], [0.5, 0.75], [1, 1]];

const categories = {
  body: { label: "Body", kinds: ["recipe", "purchase"] },
  pumpkin: { label: "Pumpkin", kinds: ["purchase", "recipe"] },
  sheet: { label: "Sheet", kinds: ["recipe"] },
  brim: { label: "Brim", kinds: ["recipe"] },
  head: { label: "Head", kinds: ["recipe"] },
  crown: { label: "Crown", kinds: ["recipe"] },
  band: { label: "Hat band", kinds: ["purchase"] },
  stem: { label: "Stem", kinds: ["free", "recipe"] },
  ear: { label: "Ear", kinds: ["recipe"] },
  wing: { label: "Wing", kinds: ["purchase", "recipe"] },
  arm: { label: "Arm", kinds: ["recipe"] },
  eye: { label: "Eye", kinds: ["free", "recipe"] },
  face: { label: "Face piece", kinds: ["recipe"] },
  fang: { label: "Fang", kinds: ["purchase"] },
  buckle: { label: "Buckle", kinds: ["free"] },
} satisfies Record<string, { label: string; kinds: ("purchase" | "recipe" | "free")[] }>;
type Category = keyof typeof categories;

// Shape priors, relative units; the engine scales each model to the target height.
const shapes: Record<Category, Shape> = {
  body: { w: 2.6, h: 3.1, d: 2.2, kind: "sphere" },
  pumpkin: { w: 4, h: 3, d: 4, kind: "sphere" },
  sheet: { w: 3.2, h: 3.6, d: 1.2, kind: "cutout", outline: SHEET },
  brim: { w: 5.2, h: 0.16, d: 5.2, kind: "cylinder" },
  head: { w: 2.3, h: 2, d: 2, kind: "sphere" },
  crown: { w: 2.8, h: 4.4, d: 2.8, kind: "cone" },
  band: { w: 2.92, h: 0.42, d: 2.92, kind: "cylinder" },
  stem: { w: 0.42, h: 0.75, d: 0.42, kind: "cylinder" },
  ear: { w: 0.62, h: 1.05, d: 0.5, kind: "cone" },
  wing: { w: 4.2, h: 2.8, d: 0.12, kind: "cutout", outline: WING, anchor: "left", mirror: true, at: [0, 0.25] },
  arm: { w: 1, h: 0.75, d: 0.3, kind: "cutout", outline: ARM, anchor: "left", mirror: true, at: [0, 0.3] },
  eye: { w: 0.42, h: 0.42, d: 0.1, kind: "cylinder", axis: "z", anchor: "front" },
  face: { w: 0.7, h: 0.55, d: 0.08, kind: "cutout", outline: TRIANGLE_DOWN, anchor: "front" },
  fang: { w: 0.2, h: 0.32, d: 0.06, kind: "cutout", outline: TRIANGLE_DOWN, anchor: "front", at: [0, -0.55] },
  buckle: { w: 0.62, h: 0.36, d: 0.08, anchor: "front" },
};

/** A part as a reader would return it; `at` or `shape` override the category prior for that part only. */
const part = (id: string, category: Category, label: string, parent: string | null, extra: Partial<Part> & { at?: [number, number] } = {}): Part => {
  const { at, ...rest } = extra;
  return {
    id,
    category,
    label,
    parent,
    copies: 1,
    confidence: 0.92,
    needsConfirm: false,
    ...(at ? { shape: { ...shapes[category], at } } : {}),
    ...rest,
  };
};

const BAT: Part[] = [
  part("body", "body", "Body", null),
  part("head", "head", "Head", "body"),
  part("ear-l", "ear", "Left ear", "head", { at: [-0.4, 0] }),
  part("ear-r", "ear", "Right ear", "head", { at: [0.4, 0] }),
  part("eye-l", "eye", "Left eye", "head", { at: [-0.34, 0.22] }),
  part("eye-r", "eye", "Right eye", "head", { at: [0.34, 0.22] }),
  // the reader was unsure about the fangs (below 0.6); the fixture confirms them, as a user would
  part("fang", "fang", "Fang", "head", { copies: 2, confidence: 0.55, needsConfirm: true }),
  part("wing", "wing", "Wing", "body", { copies: 2 }),
];

const PUMPKIN: Part[] = [
  part("pumpkin", "pumpkin", "Pumpkin", null),
  part("stem", "stem", "Stem", "pumpkin"),
  // kept close to the middle: the engine seats front pieces on the bounding box's flat front, so pieces far from
  // the centre of a round body would stand off its curved surface
  part("eye-l", "face", "Left eye", "pumpkin", { shape: { ...shapes.face, w: 0.56, h: 0.46, at: [-0.2, 0.3] } }),
  part("eye-r", "face", "Right eye", "pumpkin", { shape: { ...shapes.face, w: 0.56, h: 0.46, at: [0.2, 0.3] } }),
  part("nose", "face", "Nose", "pumpkin", { shape: { ...shapes.face, w: 0.3, h: 0.28, outline: TRIANGLE_UP, at: [0, 0.04] } }),
  part("mouth", "face", "Grin", "pumpkin", { shape: { ...shapes.face, w: 1.2, h: 0.5, outline: GRIN, at: [0, -0.3] } }),
];

const GHOST: Part[] = [
  part("sheet", "sheet", "Sheet body", null),
  part("head", "head", "Head", "sheet", { shape: { ...shapes.head, w: 2.5, h: 2.1, d: 1.7 } }),
  part("arm", "arm", "Arm", "sheet", { copies: 2 }),
  part("eye-l", "face", "Left eye", "head", { shape: { ...shapes.face, w: 0.36, h: 0.52, outline: OVAL, at: [-0.28, 0.26] } }),
  part("eye-r", "face", "Right eye", "head", { shape: { ...shapes.face, w: 0.36, h: 0.52, outline: OVAL, at: [0.28, 0.26] } }),
  part("mouth", "face", "Mouth", "head", { shape: { ...shapes.face, w: 0.4, h: 0.36, outline: OVAL, at: [0, -0.18] } }),
];

const WITCH_HAT: Part[] = [
  // the band is modelled as a short ring between brim and crown: a cylinder cannot wrap a cone in a box model
  part("brim", "brim", "Brim", null),
  part("band", "band", "Hat band", "brim"),
  part("crown", "crown", "Crown", "band"),
  part("buckle", "buckle", "Buckle", "band"),
];

const pricesFor = (keys: string[]): Record<string, Price> => Object.fromEntries(keys.map((k) => [k, PREVIEW_PRICES[k]!]));

export const PREVIEW_SAMPLES: Sample[] = [
  { id: "bat", name: "Cardboard bat", picture: "bat.jpg", reading: BAT, prices: pricesFor(["black-card", "glue", "felt-wings"]) },
  { id: "pumpkin", name: "Paper jack-o'-lantern", picture: "pumpkin.jpg", reading: PUMPKIN, prices: pricesFor(["black-card", "glue", "foam-pumpkin"]) },
  { id: "ghost", name: "Felt ghost", picture: "ghost.jpg", reading: GHOST, prices: pricesFor(["white-felt", "black-card", "glue"]) },
  { id: "witch-hat", name: "Witch hat", picture: "witch-hat.jpg", reading: WITCH_HAT, prices: pricesFor(["black-felt", "glue", "ribbon"]) },
];

const make = (id: string, skill: RawOption["skill"], materials: string[], tier: string): RawOption => ({ id, kind: "recipe", tier, skill, materials });
const buy = (id: string, key: string, price: (k: string) => Price | null): RawOption => {
  const p = price(key);
  return p ? { id, kind: "purchase", tier: "ready-made", skill: 1, cost: p.cents, price: p } : { id, kind: "purchase", tier: "ready-made", skill: 1, cost: null };
};

/** Words for each step, keyed by category; `{parent}` is the part it attaches to. */
const WORDS: Record<Category, { title: string; text: string; tips?: string[] }> = {
  body: { title: "Start with the body", text: "Fold the body from black card and glue the tabs inside.", tips: ["Score every fold line first so the card bends cleanly."] },
  pumpkin: { title: "Start with the pumpkin", text: "Unwrap the foam pumpkin and stand it on a flat surface." },
  sheet: { title: "Start with the sheet body", text: "Cut the body from white felt, wavy hem at the bottom.", tips: ["Pin the pattern to the felt so it does not slide."] },
  brim: { title: "Start with the brim", text: "Cut a felt ring and glue it to a card ring of the same size so it stays flat." },
  head: { title: "Glue the head on top", text: "Glue the head centred on top of the {parent}." },
  crown: { title: "Glue the crown inside the band", text: "Roll the felt into a cone, glue the seam, then glue the cone into the band so it stands upright." },
  band: { title: "Glue the band to the brim", text: "Glue the ribbon into a ring as wide as the crown's base and glue it centred on the brim.", tips: ["Put the ribbon's join at the back."] },
  stem: { title: "Add the stem", text: "Push the stem into the top of the pumpkin." },
  ear: { title: "Glue on the 2 ears", text: "Glue one ear near each top corner of the head." },
  wing: { title: "Attach the 2 wings", text: "Glue one wing to each side of the body, tops level with the shoulders.", tips: ["Let it dry flat for an hour before you hang it."] },
  arm: { title: "Attach the 2 arms", text: "Glue one arm to each side of the sheet, just below the head." },
  eye: { title: "Glue on the 2 eyes", text: "Place the eyes level, a little above the middle of the face." },
  face: { title: "Glue on the face", text: "Cut the face pieces from black card and glue them to the front." },
  fang: { title: "Add the 2 fangs", text: "Glue the fangs under the eyes, points down." },
  buckle: { title: "Add the buckle", text: "Glue the buckle to the front of the band." },
};

export const previewPack: Pack = definePack({
  id: "ui-preview",
  name: "Halloween decorations",
  categories,
  shapes: shapes as Shapes,
  skillScale: {
    1: { label: "Glue and stick", example: "stick on ready-made eyes" },
    2: { label: "Cut and fold card", example: "fold a bat body from a printed net" },
    3: { label: "Score and curve", example: "roll a cone for a witch hat" },
    4: { label: "Hand-sew felt", example: "sew felt arms with blanket stitch" },
    5: { label: "Sculpt and paint", example: "carve a foam pumpkin" },
  },
  recipes,
  options(p, ctx) {
    switch (p.category as Category) {
      case "body":
        return [make("card-body", 2, ["black-card", "glue"], "folded from black card")];
      case "pumpkin":
        return [buy("foam-pumpkin", "foam-pumpkin", ctx.price), make("carved-pumpkin", 5, ["black-card", "glue"], "sculpted")];
      case "sheet":
        return [make("felt-sheet", 2, ["white-felt", "glue"], "cut from white felt")];
      case "head":
        return [ctx.parent?.category === "sheet" ? make("felt-head", 2, ["white-felt", "glue"], "stuffed white felt") : make("card-head", 2, ["black-card", "glue"], "folded from black card")];
      case "brim":
      case "crown":
        return [make(`felt-${p.category}`, 3, ["black-felt", "glue"], p.category === "crown" ? "rolled from black felt" : "black felt on a card ring")];
      case "band":
        return [buy("ribbon", "ribbon", ctx.price)];
      case "stem":
        return [{ id: "garden-twig", kind: "free", tier: "a twig from the garden", skill: 1 }, make("card-stem", 2, ["black-card", "glue"], "rolled from card")];
      case "ear":
      case "face":
        return [make(`card-${p.category}`, 2, ["black-card", "glue"], "cut from black card")];
      case "wing":
        return [buy("felt-wings", "felt-wings", ctx.price), make("sewn-wings", 4, ["black-felt", "glue"], "sewn from felt")];
      case "arm":
        return [make("sewn-arms", 4, ["white-felt"], "sewn from felt")];
      case "eye":
        return [{ id: "button-eyes", kind: "free", tier: "buttons from the sewing box", skill: 1 }];
      case "fang":
        return [buy("plastic-fangs", "plastic-fangs", ctx.price)];
      case "buckle":
        return [{ id: "old-buckle", kind: "free", tier: "a buckle from an old belt", skill: 1 }];
    }
  },
  instruct(p, _chosen, ctx) {
    const w = WORDS[p.category as Category];
    const parent = ctx.parent ? ctx.parent.label.toLowerCase() : "base";
    return { title: w.title, text: w.text.replace("{parent}", parent), ...(w.tips ? { tips: w.tips } : {}) };
  },
  verdict(plan) {
    const missing = plan.manual.inTheBox.filter((l) => l.how === "missing").length;
    const total = `${formatDollars(plan.totalCents)} in materials and parts`;
    return missing ? `${total}; ${missing} part${missing === 1 ? "" : "s"} still to find.` : `${total}.`;
  },
  samples: PREVIEW_SAMPLES,
});
