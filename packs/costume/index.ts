import { definePack } from "../../core/pack";
import { difficulty } from "./difficulty";
import { fixtures } from "./fixtures";
import { judge, objective } from "./judge";
import { sides, taxonomy, tiers, views } from "./taxonomy";
import { theme } from "./theme";
import { verdict } from "./verdict";

export { catalogue, CURRENCY } from "./catalogue";
export { eveningsNeeded } from "./verdict";
export { lanternWitch } from "./fixtures";
export { attrsFromReading, readingInstructions } from "./reading";
export type * from "./types";

export default definePack({
  id: "costume",
  name: "Closet Necromancer",
  tiers,
  taxonomy,
  views,
  sides,
  difficulty,
  objective,
  judge,
  verdict,
  theme,
  fixtures,
});
