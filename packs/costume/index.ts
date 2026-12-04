import { definePack } from "../../core/pack";
import { prices, recipes } from "./catalogue";
import { categories } from "./categories";
import { options } from "./options";
import { realise } from "./hats";
import { instruct } from "./instruct";
import { costumeReader, samples } from "./samples";
import { shapes } from "./shapes";
import { skillScale } from "./skill";
import { theme } from "./theme";
import { verdict } from "./verdict";

/** Closet Necromancer: a costume picture in, a flat-pack manual of what to own, buy or make out. */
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
  instruct,
  realise,
});

export default pack;
export { pack, prices, samples, costumeReader };
export { CURRENCY, SEEDED_DATE, SEEDED_SOURCE, materials, nameOf, readyMade } from "./catalogue";
export { describeOption, LISTING_OPTION, listingKey, optionId, waysFor, WITH_HAT } from "./options";
export { brimId, hatStyle, realise, withBrims } from "./hats";
export { instruct } from "./instruct";
export { itemFor, readingInstructions } from "./reading";
export { lanternWitch, recorded } from "./samples";
export type { Tier, Way } from "./ways";
