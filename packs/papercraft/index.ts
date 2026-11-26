import { definePack } from "../../core/pack";
import { difficulty } from "./difficulty";
import { fixtures } from "./fixtures";
import { judge, objective } from "./judge";
import { sides, taxonomy, tiers, views } from "./taxonomy";
import { theme } from "./theme";
import { verdict } from "./verdict";

export { strokeAdapter } from "./adapter";
export { drawings } from "./fixtures";
export { previewSolids } from "./preview";
export { renderSheetSvg, type SheetSvgOptions } from "./svg";
export { layoutSheets, type Placement, type Sheet } from "./verdict";
export type * from "./types";

export default definePack({
  id: "papercraft",
  name: "Monster Papercraft",
  tiers,
  taxonomy,
  views,
  sides,
  omitTier: "skip",
  difficulty,
  objective,
  judge,
  verdict,
  theme,
  fixtures,
});
