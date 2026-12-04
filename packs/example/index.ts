import { definePack } from "../../core/pack";
import { categories } from "./categories";
import { instruct } from "./instruct";
import { options } from "./options";
import { shapes } from "./shapes";
import { skillScale } from "./skill";
import { exampleReader, prices, samples } from "./samples";
import { verdict } from "./verdict";

/** Pine plank sold in packs of 0.18 m2; recipe quantity = box surface area (mm2) x factor, in m2. */
const pack = definePack({
  id: "example",
  name: "Birdhouse (example pack)",
  categories,
  shapes,
  skillScale,
  options,
  verdict,
  samples,
  reader: exampleReader,
  instruct,
  recipes: { "pine-plank": { name: "Pine plank", unit: "m2", per: "area", factor: 5e-7, packSize: 0.18 } },
});

export default pack;
export { pack, prices, samples, exampleReader };
