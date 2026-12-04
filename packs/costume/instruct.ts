import type { InstructCtx, InstructText } from "../../core/pack";
import type { Option, Part } from "../../core/types";
import { describeOption, WITH_HAT } from "./options";

/**
 * The Instruct hook: one manual step's wording for a costume part. The engine calls it with the step's first part,
 * the option chosen for it (null when the part is missing), the part it attaches to and the other parts in the same
 * step. Titles are short actions on the garment's plain name ("Pin the cape at both shoulders"); the text says how
 * to get the part ready, then where it goes. At most 2 tips, each one practical. No time words: the product has no
 * time dimension.
 */

type How = "own" | "buy" | "make" | "missing";

const howOf = (o: Option | null): How => (o === null ? "missing" : o.kind === "free" ? "own" : o.kind === "purchase" ? "buy" : "make");

/** A label inside a sentence: lowercase first letter unless it is an acronym. */
const low = (s: string) => (s.length > 1 && s.charAt(1) !== s.charAt(1).toLowerCase() ? s : s.charAt(0).toLowerCase() + s.slice(1));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sentence = (s: string) => {
  const t = s.trim();
  return t === "" ? "" : `${cap(t)}${/[.!?]$/.test(t) ? "" : "."}`;
};
const has = (label: string, ...words: string[]) => words.some((w) => label.toLowerCase().includes(w));

/** Two-word names kept whole; otherwise the garment's head noun is the last word before "with". */
const KEEP = ["top hat", "face paint", "witch hat"];
/** The plain name of a part for a title: "magenta skirt with black tattered overlay" → "skirt". */
export function shortName(label: string): string {
  const head = label.toLowerCase().split(/\s+with\s+|,/)[0]!.trim();
  const kept = KEEP.find((k) => head.endsWith(k));
  if (kept) return kept === "witch hat" ? "hat" : kept;
  const last = head.split(/\s+/).pop() ?? head;
  return last.replace(/^[^a-z]+|[^a-z]+$/g, "") || low(label);
}

/** The way's own steps as one sentence ("Soak the sheet in strong tea, then tear the hem into rags."). */
function makeText(part: Part, o: Option): string {
  const steps = describeOption(part, o.id).steps;
  if (steps.length === 0) return "";
  return sentence(steps.length === 1 ? steps[0]! : `${steps.slice(0, -1).join(", ")}, then ${steps[steps.length - 1]}`);
}

function getText(part: Part, o: Option | null): string {
  const what = low(part.label);
  switch (howOf(o)) {
    case "own":
      return `Use your own ${what}.`;
    case "buy":
      return part.category === "brim" ? "It comes with the hat." : `Buy the ${what} ready-made.`;
    case "make":
      return makeText(part, o!) || "Make it from the materials list.";
    case "missing":
      return `Find a ${shortName(part.label)} first: there is no way to get one at this skill and price yet.`;
  }
}

interface Words {
  title: string;
  /** where and how the part goes on. */
  put: string;
  tips: string[];
}

/** Category words: the attaching action and its tips, by how the part is got and which way was chosen. */
function words(part: Part, chosen: Option | null, parent: Part | null): Words {
  const name = shortName(part.label);
  const onto = parent ? shortName(parent.label) : "costume";
  const how = howOf(chosen);
  const id = chosen?.id ?? "";
  const dyed = how === "make" && (id.includes("dye") || id.includes("change"));
  switch (part.category) {
    case "top":
      if (!parent) {
        return {
          title: `Start with the ${name}`,
          put: "Everything else goes on over it or hangs from it, so try it on first.",
          tips: dyed ? ["Wear gloves: fabric dye stains skin.", "Rinse in cold water until it runs clear."] : [],
        };
      }
      return { title: `Layer the ${name} over the ${onto}`, put: `Fasten it over the ${onto} so the edges lie flat.`, tips: [] };
    case "bottom":
      return {
        title: `Fasten the ${name} at the waist`,
        put: `Tuck the ${onto} in, or let it hang over the waistband.`,
        tips: id.includes("tatter") ? ["Cut the strips at uneven lengths. Even rags look fake."] : dyed ? ["Wear gloves: fabric dye stains skin."] : [],
      };
    case "footwear":
      if (id.includes("covers")) {
        return { title: "Fit the felt covers over your shoes", put: "Leave the soles bare so you keep your grip.", tips: ["Sew any buckles on before the cover goes over the shoe."] };
      }
      return { title: `Put on the ${name}`, put: "Walk round the house in them first, so they stop rubbing before you go out.", tips: [] };
    case "outer":
      return {
        title: `Pin the ${name} at both shoulders`,
        put: `Pin it to the ${onto} from the inside, one pin at each shoulder, so it hangs straight down the back.`,
        tips: id.includes("tea") ? ["Wring it out unevenly for a patchy, aged look.", "Tear the hem; cutting leaves a clean edge."] : ["Use safety pins; straight pins work loose."],
      };
    case "accessory": {
      const made = how === "make" ? ["Seal foam with a coat of glue before you paint it, or it soaks up the paint."] : [];
      if (has(part.label, "glasses", "goggles", "spectacle")) return { title: `Put on the ${name}`, put: "They go on last, after any makeup.", tips: [] };
      if (has(part.label, "belt", "sash")) return { title: `Tie the ${name} at the waist`, put: `Tie it over the ${onto}, with the knot to one side.`, tips: made };
      if (has(part.label, "glove", "cuff")) return { title: `Pull on the ${name}`, put: `They finish the sleeves of the ${onto}.`, tips: made };
      if (has(part.label, "necklace", "brooch", "cameo", "choker", "jabot", "collar")) return { title: `Fasten the ${name} at the neck`, put: `Centre it on the front of the ${onto}.`, tips: made };
      if (has(part.label, "bracelet")) return { title: `Slip on the ${name}`, put: "Wear it on the wrist you don't carry things with.", tips: made };
      return { title: `Add the ${name}`, put: `Fix it to the front of the ${onto}.`, tips: made };
    }
    case "hair":
      return {
        title: `Pin the ${name} in place`,
        put: "Flatten your own hair under a wig cap, then pin the wig at the temples and the nape.",
        tips: how === "make" ? ["Tease it with a wide-tooth comb, then spray. A brush pulls fibres out."] : ["Comb a wig with a wide-tooth comb, never a brush."],
      };
    case "brim":
      if (how === "buy" || id === WITH_HAT) return { title: "Press the brim flat", put: "If the hat arrived bent, press the brim flat under a few heavy books.", tips: [] };
      return { title: "Cut the brim to fit your head", put: "Cut the centre hole to your head size and try it on before the crown goes on.", tips: ["Cut the hole a little small; foam stretches."] };
    case "headwear": {
      const crook = id.includes("crook") ? ["Bend the tip over a pencil to set the crook."] : [];
      if (parent?.category === "brim") {
        if (how === "buy") return { title: `Put on the ${name}`, put: "Pinch out any dents, then wear it tilted slightly back so it shows the face.", tips: ["Stuff tissue paper inside to hold the crown's shape."] };
        return {
          title: "Hot-glue the crown to the brim",
          put: "Run a bead of glue round the crown's base and press it onto the brim, a short stretch at a time.",
          tips: [...crook, "Hot glue burns. Keep a bowl of cold water close."].slice(0, 2),
        };
      }
      return { title: `Put on the ${name}`, put: "Wear it tilted slightly back so it shows the face.", tips: crook.length ? crook : ["A strip of foam inside the band stops it slipping."] };
    }
    case "makeup":
      return {
        title: has(part.label, "lipstick") ? "Put on the lipstick" : "Paint on the makeup",
        put: "Start from a clean, moisturised face and work from the centre outwards.",
        tips: has(part.label, "lipstick") ? ["Blot once with a tissue, then add a second coat."] : ["Patch-test on your wrist first.", "Set it with a dusting of translucent powder."],
      };
    case "prop":
      return {
        title: `Carry the ${name}`,
        put: "Hold it on the side away from the cape so nothing catches.",
        tips: has(part.label, "lantern") ? ["Use only battery lights inside a costume prop, never a flame."] : [],
      };
    default:
      return { title: `Add the ${name}`, put: `Attach it to the ${onto}.`, tips: [] };
  }
}

/** Plain plural nouns for a step that adds several different parts of one category. */
const GROUP: Record<string, string> = {
  top: "layers",
  bottom: "layers",
  footwear: "pairs of shoes",
  outer: "outer layers",
  accessory: "accessories",
  hair: "hairpieces",
  headwear: "headpieces",
  makeup: "makeup looks",
  prop: "props",
};

const list = (items: string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

export function instruct(part: Part, chosen: Option | null, ctx: InstructCtx): InstructText {
  const w = words(part, chosen, ctx.parent);
  if (ctx.siblings.length === 0) return { title: w.title, text: `${getText(part, chosen)} ${w.put}`, tips: w.tips.slice(0, 2) };
  // Several different parts in one step: one action each, in order.
  const all = [part, ...ctx.siblings];
  const actions = all.map((p) => low(words(p, chosen, ctx.parent).title));
  const how = howOf(chosen);
  const lead = how === "buy" ? "Buy them ready-made" : how === "own" ? "Use your own" : how === "make" ? "Make each from the materials list" : "Find these first";
  return {
    title: `Add the ${all.length} ${GROUP[part.category] ?? "parts"}`,
    text: `${lead}, then ${list(actions)}.`,
    tips: w.tips.slice(0, 1),
  };
}
