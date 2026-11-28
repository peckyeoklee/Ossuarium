export interface ExpectedPart {
  key: string;
  category: string;
  /** Other categories that are also fair readings, such as a bucket as prop or accessory. */
  categoryAlt?: string[];
  label: string;
  parent: string | null;
  parentAlt?: string[];
  side: string;
  sideAlt?: string[];
  copies?: number;
  /** Fair to list or to leave out: not scored for recall, not counted against precision. */
  optional?: boolean;
}

export interface Case {
  id: string;
  split: "dev" | "blind";
  view: string;
  viewAlt?: string[];
  parts: ExpectedPart[];
  /** Who wrote the answer key, and whether a person has checked it. */
  labelledBy: "claude" | "human";
  reviewed: boolean;
  notes?: string;
}
