export type Skill = 1 | 2 | 3 | 4 | 5;
export const SKILLS: readonly Skill[] = [1, 2, 3, 4, 5];

export type Told = "seen" | "stated" | "assumed";

export interface Claim<V> {
  value: V;
  told: Told;
  confidence: number;
}

export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
  turn: number;
}

export interface Copies {
  n: number;
  mirror: boolean;
}

export interface Placement {
  region: Region;
  parent: Claim<string | null>;
  side: Claim<string>;
  layer: number;
  copies: Claim<Copies>;
  twin: string | null;
}

export interface Frame {
  view: Claim<string>;
}

export interface DissectedPart<A> {
  id: string;
  category: string;
  label: string;
  confidence: number;
  attrs: A;
  place: Placement;
}

export interface Dissection<A> {
  frame: Frame;
  parts: DissectedPart<A>[];
}

export interface Part<A> extends DissectedPart<A> {
  needsConfirmation: boolean;
}

export interface Option<T extends string, P> {
  id: string;
  partId: string;
  tier: T;
  label: string;
  cost: number;
  minutes: number;
  skill: Skill;
  steps: string[];
  payload: P;
}

export interface Excluded<T extends string, P> {
  option: Option<T, P>;
  reason: string;
}

export interface Judged<T extends string, P> {
  options: Option<T, P>[];
  excluded: Excluded<T, P>[];
}

export interface Constraints {
  budget: number;
  minutes: number;
  skill: Skill;
}

export interface SolverOption {
  cost: number;
  minutes: number;
  skill: Skill;
}

export interface SolverPart {
  label: string;
  options: readonly SolverOption[];
}

export interface FrontierPoint {
  cost: number;
  minutes: number;
  choice: number[];
}

export type Result =
  | {
      feasible: true;
      choice: number[];
      cost: number;
      minutes: number;
      maxSkill: Skill;
      suggestions: FrontierPoint[];
    }
  | {
      feasible: false;
      closest: FrontierPoint | null;
      reasons: string[];
      suggestions: FrontierPoint[];
    };

export interface Chosen<T extends string, A, P> {
  part: Part<A>;
  option: Option<T, P>;
  explain: string[];
}

export interface Joint {
  childId: string;
  parentId: string;
  side: string;
}

export interface Lost {
  partId: string;
  forced: boolean;
}

export interface Plan<T extends string, A, P> {
  packId: string;
  seeded: boolean;
  frame: Frame;
  chosen: Chosen<T, A, P>[];
  byTier: Partial<Record<T, string[]>>;
  steps: { partId: string; text: string; skill: Skill; minutes: number }[];
  joints: Joint[];
  lost: Lost[];
  excluded: { partId: string; label: string; reason: string }[];
  totals: { cost: number; costLabel: string; minutes: number; maxSkill: Skill };
}

export interface Verdict {
  ok: boolean;
  headline: string;
  reasons: string[];
}
