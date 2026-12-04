import { theme, type Tool } from "../../../packs/papercraft";

export const { tokens, copy } = theme;

/** A crayon's colour, from the pack's theme. */
export const crayon = (tool: Tool | string) => tokens[`crayon${tool[0]!.toUpperCase()}${tool.slice(1)}`] ?? tokens.paperInk!;
