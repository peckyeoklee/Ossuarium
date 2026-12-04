import { definePack } from "../../core/pack";
import { prices, recipes } from "./catalogue";
import { categories } from "./categories";
import { options } from "./options";
import { costumeReader, samples } from "./samples";
import { shapes } from "./shapes";
import { skillScale } from "./skill";
import { theme } from "./theme";
import { verdict } from "./verdict";

/** Closet Necromancer: a costume in, the cheapest mix of buy, change, make and own out. */
const pack = definePack({
  id: "costume",
  name: "Closet Necromancer (costumes)",
  categories,
  shapes,
  skillScale,
  options,
  verdict,
  samples,
  reader: costumeReader,
  recipes,
  theme,
});

export default pack;
export { pack, prices, samples, costumeReader };
export { CURRENCY, SEEDED_DATE, SEEDED_SOURCE, materials, nameOf, readyMade } from "./catalogue";
export { describeOption, LISTING_OPTION, listingKey, optionId, waysFor } from "./options";
export { itemFor, readingInstructions } from "./reading";
export { lanternWitch, recorded } from "./samples";
export type { Tier, Way } from "./ways";
