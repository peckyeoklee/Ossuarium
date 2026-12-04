import type { Kind } from "../../core/pack";

/**
 * Nine costume categories. Every part can be bought (`purchase`) or made (`recipe`: change a second-hand one, or
 * make it from scratch). "Use yours" is not an option kind here: the wearer declares it, and the engine adds a free
 * own option for declared parts (settings.own).
 */
export const categories: Record<string, { label: string; kinds: Kind[] }> = {
  top: { label: "Top: shirt, blouse, dress or robe worn on the torso", kinds: ["purchase", "recipe"] },
  hair: { label: "Hair: a wig or clearly styled costume hair", kinds: ["purchase", "recipe"] },
  headwear: { label: "Headwear: hats, hoods, horns, crowns", kinds: ["purchase", "recipe"] },
  makeup: { label: "Makeup: face or skin paint, scars, fake blood", kinds: ["purchase", "recipe"] },
  outer: { label: "Outer layer: capes, cloaks, coats worn over the top", kinds: ["purchase", "recipe"] },
  bottom: { label: "Bottom: skirts, trousers, leggings", kinds: ["purchase", "recipe"] },
  footwear: { label: "Footwear: boots or shoes, one pair", kinds: ["purchase", "recipe"] },
  accessory: { label: "Accessory: worn extras such as belts, glasses, necklaces, gloves", kinds: ["purchase", "recipe"] },
  prop: { label: "Prop: held or carried things such as brooms, staffs, lanterns", kinds: ["purchase", "recipe"] },
};
