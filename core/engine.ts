// Engine: a session holds the confirmed parts and settings, and re-runs Enumerate only for parts whose inputs changed.
import { assemble } from "./assemble";
import { checkTree } from "./model";
import type { Pack } from "./pack";
import { decideParts, enumerate, instruct, model, verdict } from "./steps";
import { assertPart, assertSettings, type Option, type Part, type Plan, type Price, type Settings } from "./types";
import { read as readPicture, type Reader } from "./vision";

export interface SessionOptions {
  pack: Pack;
  settings: Settings;
  /** injected prices (key to Price); a pack never fetches. Default: no price found for anything. */
  price?: (key: string) => Price | null;
  reader?: Reader;
}

export function createSession(opts: SessionOptions) {
  const { pack } = opts;
  let settings = opts.settings;
  let price = opts.price ?? (() => null);
  let parts: Part[] = [];
  let label: "replayed" | undefined;
  const confirmed = new Set<string>();
  const cache = new Map<string, { key: string; options: Option[] }>();
  const stats = { enumerateCalls: 0 };
  let added = 0;

  const effective = (): Part[] => parts.map((p) => ({ ...p, needsConfirm: p.needsConfirm && !confirmed.has(p.id) }));

  function plan(): Plan {
    assertSettings(settings);
    const ps = effective();
    checkTree(ps);
    const m = model(pack, ps, settings);
    const options = new Map<string, Option[]>();
    for (const part of ps) {
      if (part.needsConfirm) continue;
      const solid = m === "model unavailable" ? null : (m.solids.find((x) => x.partId === part.id && x.copy === 0) ?? null);
      const parent = ps.find((p) => p.id === part.parent) ?? null;
      const children = ps.filter((p) => p.parent === part.id);
      // inputs a pack's options() may depend on: the part, its parent and children, its solid and the skill
      const key = JSON.stringify([part, parent?.id, children.map((c) => [c.id, c.category]), solid?.size, settings.skill]);
      const hit = cache.get(part.id);
      if (hit?.key === key) {
        options.set(part.id, hit.options);
        continue;
      }
      stats.enumerateCalls++;
      const resolved = enumerate(pack, part, ps, m, settings, price);
      cache.set(part.id, { key, options: resolved });
      options.set(part.id, resolved);
    }
    const results = decideParts(pack, ps, options, settings);
    const assembled = assemble({ parts: ps, results, settings, pack, price, model: m, ...(label ? { readerLabel: label } : {}) });
    const base = { ...assembled, manual: instruct({ parts: ps, results, model: m, pack, shopping: assembled.shopping }) };
    return { ...base, verdict: verdict(pack, base, ps.length === 0) };
  }

  return {
    stats,
    get settings() {
      return settings;
    },
    parts: effective,
    /** Read: runs the injected reader (the pack's default if none given) and replaces the parts. */
    async read(picture: unknown): Promise<void> {
      const reading = await readPicture(opts.reader ?? pack.reader, picture);
      parts = reading.parts;
      label = reading.label;
      confirmed.clear();
      cache.clear();
    },
    setParts(next: Part[]): void {
      next.forEach(assertPart);
      parts = next.map((p) => ({ ...p }));
    },
    confirmPart: (id: string): void => void confirmed.add(id),
    addPart(p: { category: string; label: string; parent: string | null; copies?: number; id?: string }): Part {
      const part: Part = { id: p.id ?? `added-${++added}`, category: p.category, label: p.label, parent: p.parent, copies: p.copies ?? 1, confidence: 1, needsConfirm: false };
      assertPart(part);
      parts = [...parts, part];
      return part;
    },
    /** Removes a part; its children move up to its parent. */
    removePart(id: string): void {
      const gone = parts.find((p) => p.id === id);
      parts = parts.filter((p) => p.id !== id).map((p) => (p.parent === id ? { ...p, parent: gone?.parent ?? null } : p));
      cache.delete(id);
    },
    renamePart(id: string, next: string): void {
      parts = parts.map((p) => (p.id === id ? { ...p, label: next } : p));
    },
    setSettings(patch: Partial<Settings>): void {
      settings = { ...settings, ...patch };
    },
    setPrice(fn: (key: string) => Price | null): void {
      price = fn;
      cache.clear();
    },
    plan,
  };
}

export type Session = ReturnType<typeof createSession>;
