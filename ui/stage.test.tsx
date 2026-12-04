import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Solid } from "../core/types";
import { Callout, ChoiceToggle, Stage } from "./StageView";
import type { StageItem } from "./StageView";

const box = (partId: string, center: [number, number, number], size: [number, number, number]): Solid => ({ partId, copy: 0, center, size });
const solids: Solid[] = [box("body", [0, 70, 0], [90, 140, 70]), box("head", [0, 175, 0], [80, 70, 64]), box("wing", [-130, 95, 0], [170, 110, 8])];
const items = (extra: Partial<StageItem> = {}): StageItem[] => [
  { id: "body", n: 1, name: "Body", sub: "Box" },
  { id: "head", n: 2, name: "Head" },
  { id: "wing", n: 3, name: "Wing", ...extra },
];
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe("Stage", () => {
  const html = renderToStaticMarkup(<Stage label="Cardboard bat" model={{ solids }} items={items()} />);

  it("Stage draws model and one callout per part", () => {
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Cardboard bat"');
    expect(count(html, /<line /g)).toBe(3);
    expect(count(html, /<circle /g)).toBe(3);
    expect(count(html, /class="sk-callout[ "]/g)).toBe(3);
    expect(count(html, /<li /g)).toBe(3);
    expect(html).toContain('data-layout="spread"');
  });

  it("one dot, one line, one box per part", () => {
    const overlay = /<svg class="sk-stage__leaders"[^>]*>/.exec(html)![0];
    expect(overlay).toContain('aria-hidden="true"');
    expect(overlay).toContain('viewBox="0 0 1000 640"');
    expect(html).toContain('r="5"');
    expect(count(html, /<li class="sk-stage__item sk-stage__item--[LR]"/g)).toBe(3);
    expect(html).toMatch(/x2="(290|710)"/);
    expect(html).toMatch(/--x:(20|710)px/);
  });

  it("removed parts fade", () => {
    const out = renderToStaticMarkup(<Stage label="Cardboard bat" model={{ solids }} items={items({ removed: true })} />);
    expect(out).toContain("is-removed");
    expect(out).toMatch(/g\[data-part="wing"\]\{opacity:\.2\}/);
    expect(html).not.toContain("is-removed");
    expect(html).not.toContain("<style>");
  });

  it("falls back to the list at every width when parts do not fit", () => {
    const many: StageItem[] = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, n: i + 1, name: `Part ${i + 1}`, anchor: [400, 100 + i * 20] }));
    const out = renderToStaticMarkup(<Stage label="Many" model={{ svg: <g /> }} items={many} />);
    expect(out).toContain('data-layout="list"');
    expect(out).not.toContain("<line");
    expect(count(out, /<li /g)).toBe(9);
  });
});

describe("Callout", () => {
  it("Callout rows", () => {
    const out = renderToStaticMarkup(<Callout id="a" n={4} name="Cape" sub="Black fabric" right={<b>$12.00</b>} below={<span>row two</span>} />);
    expect(out).toContain('class="sk-callout__n">4<');
    expect(out).toContain("Cape");
    expect(out).toContain("Black fabric");
    expect(out).toContain('class="sk-callout__right"><b>$12.00</b>');
    expect(out).toContain('class="sk-callout__below"><span>row two</span>');
    const bare = renderToStaticMarkup(<Callout id="a" n={1} name="Hat" />);
    expect(bare).not.toContain("sk-callout__below");
    expect(bare).not.toContain("sk-callout__right");
  });
});

describe("ChoiceToggle", () => {
  it("ChoiceToggle aria and disabled", () => {
    const out = renderToStaticMarkup(
      <ChoiceToggle
        part="Hat"
        value="buy"
        onChange={() => {}}
        options={[
          { id: "own", label: "Own it" },
          { id: "buy", label: "Buy it" },
          { id: "make", label: "Make it", disabled: true, why: "Needs skill 4" },
        ]}
      />,
    );
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="How to get Hat"');
    expect(count(out, /<button /g)).toBe(3);
    expect(count(out, /aria-pressed="true"/g)).toBe(1);
    expect(count(out, /aria-pressed="false"/g)).toBe(2);
    expect(out).toMatch(/<button[^>]*disabled=""[^>]*title="Needs skill 4"|<button[^>]*title="Needs skill 4"[^>]*disabled=""/);
    expect(count(out, /title=/g)).toBe(1);
  });
});
