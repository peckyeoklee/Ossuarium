import type { Skill } from "../../core/types";
import type { Tier } from "./types";

export interface Way {
  tier: Exclude<Tier, "own">;
  id: string;
  label: string;
  minutes: number;
  skill: Skill;
  steps: string[];
  materials: { id: string; qty: number }[];
  /** For `modify`: the base item you start from. Dropped when you own one that needs changes. */
  base?: { id: string; qty: number };
}

export interface Recipe {
  category: string;
  ways: Way[];
}

/** Hands-on minutes to order a ready-made item, unpack it and try it on. */
export const BUY_MINUTES = 25;
/** Hands-on minutes to find, check and try on something you own. */
export const OWN_MINUTES = 10;

const buy = (id: string, label: string): Way => ({
  tier: "buy",
  id: "buy",
  label,
  minutes: BUY_MINUTES,
  skill: 1,
  steps: [`order ${label.toLowerCase()} and try it on`],
  materials: [{ id, qty: 1 }],
});

export const recipes: Record<string, Recipe> = {
  "black-blouse": {
    category: "top",
    ways: [
      buy("ready-black-blouse", "A black peasant blouse"),
      {
        tier: "modify",
        id: "dye",
        label: "Dye a blouse black",
        minutes: 90,
        skill: 2,
        steps: ["dye the blouse black and let it dry"],
        base: { id: "thrift-blouse", qty: 1 },
        materials: [{ id: "fabric-dye", qty: 1 }],
      },
    ],
  },
  "grey-wig": {
    category: "hair",
    ways: [
      buy("ready-grey-wig", "A long grey wig"),
      {
        tier: "modify",
        id: "restyle",
        label: "Tease and grey a wig",
        minutes: 75,
        skill: 3,
        steps: ["tease the wig into tangles and set it with hairspray"],
        base: { id: "cheap-wig", qty: 1 },
        materials: [{ id: "hairspray", qty: 1 }],
      },
    ],
  },
  "pointed-hat": {
    category: "headwear",
    ways: [
      buy("ready-pointed-hat", "A pointed felt hat"),
      {
        tier: "modify",
        id: "crook",
        label: "Crook a party hat",
        minutes: 50,
        skill: 2,
        steps: ["bend the tip, glue on a felt band and a buckle"],
        base: { id: "cheap-hat", qty: 1 },
        materials: [
          { id: "felt-sheet", qty: 1 },
          { id: "hot-glue", qty: 4 },
          { id: "buckle", qty: 1 },
        ],
      },
      {
        tier: "build",
        id: "foam-hat",
        label: "Build a foam hat",
        minutes: 150,
        skill: 3,
        steps: ["cut a foam cone and brim", "hot-glue them, cover with felt"],
        materials: [
          { id: "craft-foam", qty: 2 },
          { id: "felt-sheet", qty: 3 },
          { id: "hot-glue", qty: 10 },
        ],
      },
    ],
  },
  "green-face-paint": {
    category: "makeup",
    ways: [
      buy("ready-face-paint", "A face paint kit"),
      {
        tier: "build",
        id: "mix-paint",
        label: "Mix your own face paint",
        minutes: 30,
        skill: 1,
        steps: ["mix cornstarch, face cream and food colouring", "patch-test on your arm first"],
        materials: [
          { id: "cornstarch", qty: 30 },
          { id: "face-cream", qty: 30 },
          { id: "food-colouring", qty: 1 },
        ],
      },
    ],
  },
  "tattered-cape": {
    category: "outer",
    ways: [
      buy("ready-cape", "A hooded black cape"),
      {
        tier: "modify",
        id: "tea-dye",
        label: "Tea-dye and tatter a sheet",
        minutes: 120,
        skill: 2,
        steps: ["soak the sheet in strong tea", "tear the hem into rags and pin it at the neck"],
        base: { id: "cotton-sheet", qty: 1 },
        materials: [{ id: "black-tea", qty: 20 }],
      },
      {
        tier: "build",
        id: "sew-cape",
        label: "Sew a cape",
        minutes: 300,
        skill: 4,
        steps: ["cut the cape from a pattern", "machine-sew the hem and the hood"],
        materials: [
          { id: "cape-fabric", qty: 3 },
          { id: "thread", qty: 1 },
        ],
      },
    ],
  },
  "ragged-skirt": {
    category: "bottom",
    ways: [
      buy("ready-ragged-skirt", "A layered ragged skirt"),
      {
        tier: "modify",
        id: "tatter",
        label: "Tatter and dye a skirt",
        minutes: 75,
        skill: 2,
        steps: ["cut the hem into uneven strips", "dye it dark and let it dry"],
        base: { id: "thrift-skirt", qty: 1 },
        materials: [{ id: "fabric-dye", qty: 1 }],
      },
    ],
  },
  "buckled-boots": {
    category: "footwear",
    ways: [
      buy("ready-buckled-boots", "Buckled ankle boots"),
      {
        tier: "modify",
        id: "boot-covers",
        label: "Felt boot covers",
        minutes: 150,
        skill: 3,
        steps: ["hand-sew felt covers over plain shoes", "glue on two buckles"],
        materials: [
          { id: "felt-sheet", qty: 4 },
          { id: "thread", qty: 1 },
          { id: "buckle", qty: 2 },
          { id: "hot-glue", qty: 2 },
        ],
      },
    ],
  },
  "jar-lantern": {
    category: "accessory",
    ways: [
      buy("ready-lantern", "A battery lantern"),
      {
        tier: "build",
        id: "jar-lantern",
        label: "Make a jar lantern",
        minutes: 45,
        skill: 2,
        steps: ["paint the jar with grime", "wrap a wire handle and drop in a tea light"],
        materials: [
          { id: "mason-jar", qty: 1 },
          { id: "tea-light", qty: 1 },
          { id: "craft-wire", qty: 1 },
          { id: "acrylic-paint", qty: 1 },
        ],
      },
    ],
  },
  "gnarled-broom": {
    category: "prop",
    ways: [
      buy("ready-broom", "A twig broom"),
      {
        tier: "build",
        id: "raffia-broom",
        label: "Make a raffia broom",
        minutes: 60,
        skill: 2,
        steps: ["bind raffia to the dowel with wire", "trim the bristles ragged"],
        materials: [
          { id: "dowel", qty: 1 },
          { id: "raffia", qty: 100 },
          { id: "craft-wire", qty: 2 },
        ],
      },
    ],
  },
};

/** Plain ways to get a part that no specific recipe covers. `{label}` is replaced by the part's own name. */
const GARMENT_CHANGE = { base: { id: "thrift-garment", qty: 1 }, materials: [{ id: "fabric-dye", qty: 1 }, { id: "trim", qty: 2 }] };
const SMALL_CHANGE = { base: { id: "thrift-small", qty: 1 }, materials: [{ id: "acrylic-paint", qty: 1 }, { id: "hot-glue", qty: 5 }] };
const change = (minutes: number, skill: Skill, kit: typeof GARMENT_CHANGE): Way => ({
  tier: "modify", id: "change", label: "Change a second-hand {label}", minutes, skill,
  steps: ["find a second-hand {label} and alter it to match"], ...kit,
});
const make = (minutes: number, skill: Skill, materials: Way["materials"]): Way => ({
  tier: "build", id: "make", label: "Make the {label}", minutes, skill, steps: ["make the {label} from scratch"], materials,
});
const buyGeneric = (category: string): Way => ({ ...buy(`ready-${category}`, "Buy the {label}"), steps: ["order a ready-made {label} and try it on"] });

export const genericRecipes: Record<string, Recipe> = {
  top: { category: "top", ways: [buyGeneric("top"), change(90, 2, GARMENT_CHANGE)] },
  hair: { category: "hair", ways: [buyGeneric("hair"), change(75, 3, { base: { id: "cheap-wig", qty: 1 }, materials: [{ id: "hairspray", qty: 1 }] })] },
  headwear: {
    category: "headwear",
    ways: [buyGeneric("headwear"), change(50, 2, SMALL_CHANGE), make(150, 3, [{ id: "craft-foam", qty: 2 }, { id: "felt-sheet", qty: 3 }, { id: "hot-glue", qty: 10 }])],
  },
  makeup: { category: "makeup", ways: [buyGeneric("makeup"), make(30, 1, [{ id: "cornstarch", qty: 30 }, { id: "face-cream", qty: 30 }, { id: "food-colouring", qty: 1 }])] },
  outer: {
    category: "outer",
    ways: [buyGeneric("outer"), change(120, 2, GARMENT_CHANGE), make(300, 4, [{ id: "cape-fabric", qty: 3 }, { id: "thread", qty: 1 }])],
  },
  bottom: { category: "bottom", ways: [buyGeneric("bottom"), change(75, 2, GARMENT_CHANGE)] },
  footwear: { category: "footwear", ways: [buyGeneric("footwear"), { ...recipes["buckled-boots"]!.ways[1]!, label: "Felt covers to look like {label}", steps: ["hand-sew felt covers over plain shoes"] }] },
  accessory: { category: "accessory", ways: [buyGeneric("accessory"), make(60, 2, [{ id: "craft-foam", qty: 1 }, { id: "acrylic-paint", qty: 1 }, { id: "hot-glue", qty: 5 }])] },
  prop: { category: "prop", ways: [buyGeneric("prop"), make(120, 3, [{ id: "cardboard", qty: 3 }, { id: "acrylic-paint", qty: 1 }, { id: "hot-glue", qty: 10 }])] },
};
