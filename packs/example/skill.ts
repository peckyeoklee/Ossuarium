import type { Skill } from "../../core/types";

export const skillScale: Record<Skill, { label: string; example: string }> = {
  1: { label: "Never built anything", example: "screw a hook into a roof" },
  2: { label: "Can use a hand saw", example: "cut a dowel to length" },
  3: { label: "Can cut and join boards", example: "glue and nail a small box" },
  4: { label: "Comfortable with angles", example: "cut a sloped roof panel" },
  5: { label: "Workshop experience", example: "make joints that need no nails" },
};
