import { definePack } from "../../core/pack";
import { categories } from "./categories";
import { options, recipes } from "./options";
import { prices, samples, strokeReader } from "./samples";
import { shapes } from "./shapes";
import { skillScale } from "./skill";
import { theme } from "./theme";
import { verdict } from "./verdict";

/** Monster Papercraft: a child's crayon drawing becomes parts; each part is folded from card or swapped for a craft supply. */
const pack = definePack({
  id: "papercraft",
  name: "Monster Papercraft",
  categories,
  shapes,
  skillScale,
  options,
  verdict,
  samples,
  reader: strokeReader,
  recipes,
  theme: theme.tokens,
});

export default pack;
export { pack, prices, samples, strokeReader };
export { readDrawing } from "./adapter";
export { drawings, type SeededDrawing } from "./samples/drawings";
export { buildPaper, layoutSheets, paperVerdict, sheetsText, NO_BODY, WONT_GLUE, type PaperBuild, type PaperVerdict, type Placement, type Sheet } from "./build";
export { previewSolids } from "./preview";
export { renderSheetSvg, type SheetSvgOptions } from "./svg";
export { theme, PRIVACY_LINE } from "./theme";
export { ageBands } from "./skill";
export { SUPPLIES, makeOption, makeOptionFor, shapeOfMakeId } from "./options";
export { kinds, PART_TOOLS, faithfulShape, netForPrimitive, NET_FOR, SHAPE_NAME } from "./taxonomy";
export { toParts, toCoreParts, hintOf, isUnsure, stated, type PaperPart, type Frame, type Dissection, type DissectedPart } from "./reading";
export type * from "./types";
