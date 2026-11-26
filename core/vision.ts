import type { Fixture } from "./pack";
import type { DissectedPart, Part } from "./types";

export interface VisionAdapter<I, A> {
  id: string;
  dissect(input: I): Promise<DissectedPart<A>[]>;
}

export const CONFIRM_BELOW = 0.6;
export const VISION_TIMEOUT_MS = 15_000;

export class VisionError extends Error {
  constructor(
    readonly kind: "timeout" | "failed",
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "VisionError";
  }
}

export function withTimeout<I, A>(adapter: VisionAdapter<I, A>, ms = VISION_TIMEOUT_MS): VisionAdapter<I, A> {
  return {
    id: adapter.id,
    dissect: (input) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new VisionError("timeout", `${adapter.id} took longer than ${ms} ms`)), ms);
        Promise.resolve()
          .then(() => adapter.dissect(input))
          .then(resolve, (cause: unknown) => reject(new VisionError("failed", `${adapter.id} failed`, { cause })))
          .finally(() => clearTimeout(timer));
      }),
  };
}

export function fixtureAdapter<A, S>(fixture: Fixture<A, S>): VisionAdapter<unknown, A> & { seeded: true } {
  return { id: `fixture:${fixture.id}`, seeded: true, dissect: async () => fixture.parts };
}

export function toParts<A>(dissected: readonly DissectedPart<A>[]): Part<A>[] {
  return dissected.map((p) => ({ ...p, needsConfirmation: p.confidence < CONFIRM_BELOW }));
}
