import { describe, expect, it } from "vitest";
import type { Pack } from "../pack";
import { allLaws } from "./laws";

const loaders = import.meta.glob<{ default: Pack }>("../../packs/*/index.ts");

export async function loadPack(id: string): Promise<Pack> {
  const load = loaders[`../../packs/${id}/index.ts`];
  if (!load) throw new Error(`conformance: no pack "${id}" (found: ${Object.keys(loaders).join(", ")})`);
  return (await load()).default;
}

/** Registers one test per law for a pack. Each law returns its violations; green means none. */
export function conformance(pack: Pack): void {
  describe(`conformance: ${pack.id}`, () => {
    it("pack has samples with at least one part below and one at or above 0.6", () => {
      const confs = pack.samples.flatMap((s) => s.reading.map((p) => p.confidence));
      expect(confs.some((c) => c < 0.6)).toBe(true);
      expect(confs.some((c) => c >= 0.6)).toBe(true);
    });
    for (const law of allLaws) {
      it(law.id, () => {
        expect(law.check(pack)).toEqual([]);
      });
    }
  });
}
