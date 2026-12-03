// Decide: per part, the best objective within the user's skill. Rules (a) to (g), (j), maxMakes.
// Rules (i) and (k) are computed in assemble.ts.
//
// shortcut: the maxMakes pass keeps recipes by greatest cents saved against each part's cheapest non-recipe
// option, and shared materials are repriced afterwards in assemble.ts. This is a greedy order, not an optimum:
// a recipe that looks poor alone can win once its materials are shared. Upgrade only if that matters.
import type { Judge } from "./pack";
import type { Excluded, Objective, Option, Part, PartResult, Settings, Skill } from "./types";

type Chosen = Extract<PartResult, { status: "chosen" }>;

export function ownOption(partId: string): Option {
  return { id: `own:${partId}`, partId, kind: "free", tier: "own", skill: 1, cost: 0 };
}

export interface Decision {
  parts: PartResult[];
}

export function decide(
  parts: readonly Part[],
  optionsOf: (partId: string) => Option[],
  settings: Settings,
  objective: Objective,
  judge: Judge,
): Decision {
  const copiesOf = new Map(parts.map((p) => [p.id, p.copies]));
  const better = (a: Option, b: Option) =>
    objective.compare(a.cost!, b.cost!) || a.skill - b.skill || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const best = (list: Option[]): Option | undefined => [...list].sort(better)[0];
  const own = new Set(settings.own ?? []);

  const results = new Map<string, PartResult>();
  const kept = new Map<string, Option[]>(); // judge-kept options without `covers`
  const coverOpts = new Map<string, Option[]>();
  for (const part of parts) {
    if (part.needsConfirm) {
      results.set(part.id, { partId: part.id, status: "needsConfirm" });
      continue;
    }
    const all = [...optionsOf(part.id), ...(own.has(part.id) ? [ownOption(part.id)] : [])];
    let { kept: ok, excluded } = judge(all, settings);
    let budgetCut: Option[] = [];
    if (settings.budget === 0) {
      budgetCut = ok.filter((o) => o.kind !== "free");
      ok = ok.filter((o) => o.kind === "free");
      excluded = [...excluded, ...budgetCut.map((option): Excluded => ({ option, reason: "budget is 0, free options only" }))];
    }
    coverOpts.set(part.id, ok.filter((o) => o.covers?.length));
    ok = ok.filter((o) => !o.covers?.length);
    kept.set(part.id, ok);
    const pick = best(ok);
    if (pick) results.set(part.id, { partId: part.id, status: "chosen", option: pick, excluded });
    else if (budgetCut.length > 0) results.set(part.id, { partId: part.id, status: "notFree", gapCents: best(budgetCut)!.cost!, excluded });
    else if (excluded.some((e) => e.reason === "no price found") || !excluded.length) results.set(part.id, { partId: part.id, status: "unpriced", excluded });
    else {
      const skills = excluded.filter((e) => e.option.skill > settings.skill).map((e) => e.option.skill);
      results.set(part.id, { partId: part.id, status: "blocked", lowestSkillNeeded: Math.min(...skills, 5) as Skill, excluded });
    }
  }

  // covers: one option stands for the owner and the listed parts, counted once, when it beats buying them apart.
  for (const part of parts) {
    for (const c of [...(coverOpts.get(part.id) ?? [])].sort(better)) {
      const group = [part.id, ...(c.covers ?? [])];
      const rs = group.map((id) => results.get(id));
      if (!rs.every((r): r is Chosen => r?.status === "chosen" && r.coveredBy === undefined)) continue;
      const apart = rs.reduce((sum, r) => sum + r.option.cost! * copiesOf.get(r.partId)!, 0);
      if (c.cost !== null && c.cost < apart) {
        for (const r of rs) results.set(r.partId, { ...r, option: c, ...(r.partId === part.id ? {} : { coveredBy: part.id }) });
        break;
      }
    }
  }

  // maxMakes: a recipe, or a covers group made by recipe, counts once.
  if (settings.maxMakes !== undefined) {
    const units = parts.flatMap((p) => {
      const r = results.get(p.id);
      return r?.status === "chosen" && r.option.kind === "recipe" && r.coveredBy === undefined ? [r] : [];
    });
    const groupOf = (r: Chosen) => [r.partId, ...(r.option.covers ?? [])];
    const fallbacks = (r: Chosen) =>
      groupOf(r).map((id) => best((kept.get(id) ?? []).filter((o) => o.kind !== "recipe")));
    const scored = units.map((r) => {
      const fb = fallbacks(r);
      const apart = fb.every((o) => o) ? fb.reduce((s, o, i) => s + o!.cost! * copiesOf.get(groupOf(r)[i]!)!, 0) : null;
      const made = r.option.covers?.length ? r.option.cost! : r.option.cost! * copiesOf.get(r.partId)!;
      return { r, fb, saved: apart === null ? Infinity : apart - made };
    });
    const forced = scored.filter((s) => s.saved === Infinity).length;
    const room = Math.max(0, settings.maxMakes - forced);
    const droppable = scored.filter((s) => s.saved !== Infinity).sort((a, b) => b.saved - a.saved); // stable: ties keep part order
    for (const { r, fb } of droppable.slice(room)) {
      groupOf(r).forEach((id, i) => {
        const prev = results.get(id) as Chosen;
        results.set(id, { partId: id, status: "chosen", option: fb[i]!, excluded: prev.excluded });
      });
    }
  }
  return { parts: parts.map((p) => results.get(p.id)!) };
}
