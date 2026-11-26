import { describe, it } from "vitest";
import { conformance, loadPack } from "./suite";

const id: string | undefined = import.meta.env.PACK;

if (id) {
  conformance(await loadPack(id));
} else {
  describe.skip("pack conformance skipped: PACK is not set (run `npm run conformance -- <pack-id>`)", () => {
    it("needs a pack id", () => {});
  });
}
