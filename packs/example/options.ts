import type { OptionCtx } from "../../core/pack";
import type { Part, RawOption } from "../../core/types";

// Every price comes from ctx.price(key). This file never fetches.
const buy = (ctx: OptionCtx, id: string, tier: string, key: string, skill: 1 | 2 | 3 | 4 | 5 = 1): RawOption => {
  const price = ctx.price(key);
  return price ? { id, kind: "purchase", tier, skill, cost: price.cents, price } : { id, kind: "purchase", tier, skill, cost: null };
};
const make = (id: string, skill: 1 | 2 | 3 | 4 | 5): RawOption => ({ id, kind: "recipe", tier: "cut from pine plank", skill, materials: ["pine-plank"] });

export function options(part: Part, ctx: OptionCtx): RawOption[] {
  switch (part.category) {
    case "base":
      return [buy(ctx, "base-board", "pre-cut board", "base-board"), make("base-make", 2)];
    case "post":
      return [buy(ctx, "post-dowel", "dowel pack", "dowel-pack"), make("post-make", 2), { id: "post-scrap", kind: "free", tier: "offcuts you already have", skill: 2 }];
    case "pole":
      return [buy(ctx, "pole-dowel", "dowel pack", "dowel-pack"), make("pole-make", 2), { id: "pole-scrap", kind: "free", tier: "offcuts you already have", skill: 2 }];
    case "body":
      return [buy(ctx, "body-box", "ready-made box", "ready-box"), make("body-make", 3)];
    case "roof":
      return [buy(ctx, "roof-kit", "roof kit", "roof-kit"), make("roof-make", 4)];
    case "perch":
      return [buy(ctx, "perch-dowel", "dowel pack", "dowel-pack"), make("perch-make", 2)];
    default:
      return [buy(ctx, "hook-cup", "cup hook", "cup-hook"), buy(ctx, "hook-eye", "eye screw", "eye-screw")];
  }
}
