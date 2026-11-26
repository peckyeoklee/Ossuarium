import type { Plan, Skill } from "../../core/types";
import type { Box, Vec2, Vec3 } from "./geometry";

export type { Box, Vec2, Vec3 } from "./geometry";

export type ShapeHint = "blocky" | "round" | "pointy" | "thin";
export type View = "front" | "side";
export type Side = "front" | "back" | "top" | "bottom" | "left" | "right";
export type PartTool = "body" | "head" | "horn" | "eye" | "arm" | "leg" | "wing" | "tail";
export type Tool = PartTool | "pen";

export interface Stroke {
  tool: Tool;
  points: Vec2[];
}

export interface Drawing {
  width: number;
  height: number;
  strokes: Stroke[];
}

export interface PaperAttrs {
  box: Box;
  hull: Vec2[];
  hint: ShapeHint;
  art: Vec2[][];
}

export interface PaperSettings {
  ageBand: Skill;
  heightCm: 10 | 15 | 20;
  sheetLimit: number;
}

export type Tier = "fold" | "flat" | "skip";
export type Shape = "box" | "pyramid" | "triprism" | "hexprism" | "cutout";

export interface Face {
  id: string;
  poly: Vec2[];
  front?: boolean;
}

export interface Edge {
  a: Vec2;
  b: Vec2;
  kind: "fold" | "cut";
  join?: string;
}

export interface Tab {
  poly: Vec2[];
  join: string;
  label: string;
}

export type NetSpec =
  | { shape: "box"; w: number; h: number; d: number }
  | { shape: "pyramid"; base: number; height: number }
  | { shape: "triprism"; base: number; height: number; length: number }
  | { shape: "hexprism"; width: number; depth: number; length: number; lying: boolean; facing?: boolean }
  | { shape: "cutout"; outline: Vec2[] };

export interface Net {
  partId: string;
  spec: NetSpec;
  mmPerPx: number;
  faces: Face[];
  edges: Edge[];
  tabs: Tab[];
  attach: { join: string; label: string };
  bbox: { w: number; h: number };
}

export type Payload = Net | null;
export type PaperPlan = Plan<Tier, PaperAttrs, Payload>;

export interface SolidFace {
  /** The net face it folds from; a card's back has none of its own. */
  id?: string;
  poly: Vec3[];
  front?: boolean;
}

export interface Solid {
  partId: string;
  label: string;
  tint: string;
  faces: SolidFace[];
  art?: { face: number; strokes: Vec2[][] };
}
