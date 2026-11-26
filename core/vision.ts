import type { DissectedPart } from "./types";

export interface VisionAdapter<I, A> {
  id: string;
  dissect(input: I): Promise<DissectedPart<A>[]>;
}
