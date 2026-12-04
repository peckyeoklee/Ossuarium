import type { Skill } from "../../core/types";

/** Pack tiers. "own" comes from the engine when the wearer declares a part (settings.own). */
export type Tier = "buy" | "modify" | "build" | "own";

/**
 * One way to get a part. `buy` names a ready-made price key; `modify` and `build` name the materials the engine
 * prices from the part's box (quantities come from its surface area, not typed by hand).
 */
export interface Way {
  tier: Exclude<Tier, "own">;
  id: string;
  /** What to do, with `{label}` for the part's own name. */
  label: string;
  skill: Skill;
  steps: string[];
  /** buy: the ready-made price key. */
  ready?: string;
  /** modify / build: material ids (a modify way lists its second-hand base first). */
  materials?: string[];
}

const buy = (ready: string, label: string): Way => ({ tier: "buy", id: ready, label, skill: 1, steps: [`order ${label.toLowerCase()} and try it on`], ready });

/** Named items with their own ways, matched from the reader's label (see reading.ts). */
export const items: Record<string, { category: string; ways: Way[] }> = {
  "black-blouse": {
    category: "top",
    ways: [
      buy("ready-black-blouse", "A black peasant blouse"),
      { tier: "modify", id: "dye", label: "Dye a second-hand blouse black", skill: 2, steps: ["dye the blouse black and let it dry"], materials: ["thrift-top", "fabric-dye"] },
    ],
  },
  "grey-wig": {
    category: "hair",
    ways: [
      buy("ready-grey-wig", "A long grey wig"),
      { tier: "modify", id: "restyle", label: "Tease and grey a basic wig", skill: 3, steps: ["tease the wig into tangles and set it with hairspray"], materials: ["cheap-wig", "hairspray"] },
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
        skill: 2,
        steps: ["bend the tip, glue on a felt band and a buckle"],
        materials: ["cheap-hat", "felt-sheet", "hot-glue", "buckle"],
      },
      { tier: "build", id: "foam-hat", label: "Build a foam hat", skill: 3, steps: ["cut a foam cone and brim", "hot-glue them, cover with felt"], materials: ["craft-foam", "felt-sheet", "hot-glue"] },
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
        skill: 1,
        steps: ["mix cornstarch, face cream and food colouring", "patch-test on your arm first"],
        materials: ["cornstarch", "face-cream", "food-colouring"],
      },
    ],
  },
  "tattered-cape": {
    category: "outer",
    ways: [
      buy("ready-cape", "A hooded black cape"),
      { tier: "modify", id: "tea-dye", label: "Tea-dye and tatter a sheet", skill: 2, steps: ["soak the sheet in strong tea", "tear the hem into rags and pin it at the neck"], materials: ["cotton-sheet", "black-tea"] },
      { tier: "build", id: "sew-cape", label: "Sew a cape", skill: 4, steps: ["cut the cape from a pattern", "machine-sew the hem and the hood"], materials: ["cape-fabric", "thread"] },
    ],
  },
  "ragged-skirt": {
    category: "bottom",
    ways: [
      buy("ready-ragged-skirt", "A layered ragged skirt"),
      { tier: "modify", id: "tatter", label: "Tatter and dye a second-hand skirt", skill: 2, steps: ["cut the hem into uneven strips", "dye it dark and let it dry"], materials: ["thrift-bottom", "fabric-dye"] },
    ],
  },
  "buckled-boots": {
    category: "footwear",
    ways: [
      buy("ready-buckled-boots", "Buckled ankle boots"),
      {
        tier: "modify",
        id: "boot-covers",
        label: "Felt boot covers over plain shoes",
        skill: 3,
        steps: ["hand-sew felt covers over plain shoes", "glue on two buckles"],
        materials: ["felt-sheet", "thread", "buckle", "hot-glue"],
      },
    ],
  },
  "jar-lantern": {
    category: "prop",
    ways: [
      buy("ready-lantern", "A battery lantern"),
      {
        tier: "build",
        id: "jar-lantern",
        label: "Make a jar lantern",
        skill: 2,
        steps: ["paint the jar with grime", "wrap a wire handle and drop in a tea light"],
        materials: ["mason-jar", "tea-light", "craft-wire", "acrylic-paint"],
      },
    ],
  },
  "gnarled-broom": {
    category: "prop",
    ways: [
      buy("ready-broom", "A twig broom"),
      { tier: "build", id: "raffia-broom", label: "Make a raffia broom", skill: 2, steps: ["bind raffia to the dowel with wire", "trim the bristles ragged"], materials: ["dowel", "raffia", "craft-wire"] },
    ],
  },
};

const change = (skill: Skill, materials: string[], step: string): Way => ({
  tier: "modify",
  id: "change",
  label: "Change a second-hand one",
  skill,
  steps: [step],
  materials,
});
const make = (skill: Skill, materials: string[], step: string): Way => ({ tier: "build", id: "make", label: "Make it from scratch", skill, steps: [step], materials });
const buyAny = (category: string): Way => ({ ...buy(`ready-${category}`, "Buy the {label}"), steps: ["order a ready-made {label} and try it on"] });

/** Plain ways for a part no named item covers. */
export const generic: Record<string, Way[]> = {
  top: [buyAny("top"), change(2, ["thrift-top", "fabric-dye", "trim"], "dye a second-hand top to match and sew on the trim")],
  hair: [buyAny("hair"), change(3, ["cheap-wig", "hairspray"], "style a basic wig to match and set it with hairspray")],
  headwear: [
    buyAny("headwear"),
    change(2, ["cheap-hat", "acrylic-paint", "hot-glue"], "paint a plain hat to match and glue on the details"),
    make(3, ["craft-foam", "felt-sheet", "hot-glue"], "cut a foam crown, glue it into shape and cover it in felt"),
  ],
  makeup: [buyAny("makeup"), make(1, ["cornstarch", "face-cream", "food-colouring"], "mix cornstarch, face cream and food colouring into a smooth paint")],
  outer: [
    buyAny("outer"),
    change(2, ["cotton-sheet", "fabric-dye", "trim"], "dye a cotton sheet, cut it to shape and sew on the trim"),
    make(4, ["cape-fabric", "thread"], "cut it from black cotton and machine-sew the hems"),
  ],
  bottom: [buyAny("bottom"), change(2, ["thrift-bottom", "fabric-dye", "trim"], "dye a second-hand skirt or trousers to match and sew on the trim")],
  footwear: [buyAny("footwear"), { ...items["buckled-boots"]!.ways[1]!, id: "covers", label: "Felt covers to look like {label}", steps: ["hand-sew felt covers over plain shoes"] }],
  accessory: [buyAny("accessory"), make(2, ["craft-foam", "acrylic-paint", "hot-glue"], "cut it from craft foam, paint it and glue on the details")],
  prop: [buyAny("prop"), make(3, ["cardboard", "acrylic-paint", "hot-glue"], "cut it from layered cardboard, glue it and paint it")],
  // A brim is bought with its hat (options.ts prices it as the hat and lets the hat cover it), or cut from foam.
  brim: [
    {
      tier: "build",
      id: "foam-brim",
      label: "Cut a foam brim",
      skill: 2,
      steps: ["cut a foam ring wider than the crown", "cover it in felt"],
      materials: ["craft-foam", "felt-sheet", "hot-glue"],
    },
  ],
};
