import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppHeader, AppShell, AppSwitcher, PlanFooter, SkillPicker, StepRow, TitleRow, UploadCard } from "./shell";

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe("shell", () => {
  it("AppShell renders container", () => {
    expect(renderToStaticMarkup(<AppShell>hi</AppShell>)).toBe('<div class="sk-shell">hi</div>');
  });

  it("AppHeader names app and marks current tab", () => {
    const html = renderToStaticMarkup(<AppHeader appName="Closet Necromancer" current="costume" />);
    expect(html).toContain("Skeleton Key");
    expect(html).toContain('href="../"');
    expect(html).toContain("Closet Necromancer");
    expect(html).toContain('d="M17 3 L30 10 L30 24 L17 31 L4 24 L4 10 Z"');
    expect(html).toContain('aria-label="Apps"');
    expect(count(html, /aria-current="page"/g)).toBe(1);
    expect(html).toMatch(/<a [^>]*href="\.\.\/costume\/"[^>]*aria-current="page"[^>]*>Costume<\/a>/);
    expect(html).toMatch(/>Papercraft<\/a>/);
    const none = renderToStaticMarkup(<AppSwitcher current={null} links={{ costume: "/c", papercraft: "/p" }} />);
    expect(none).not.toContain("aria-current");
  });

  it("StepRow states", () => {
    const steps = ["Picture", "Check the parts", "Manual"];
    const html = renderToStaticMarkup(<StepRow steps={steps} current={1} onSelect={() => {}} />);
    expect(count(html, /<button /g)).toBe(1);
    expect(html).toContain("sk-steprow__item--done");
    expect(html).toContain("sk-steprow__item--current");
    expect(html).toContain("sk-steprow__item--todo");
    expect(html).toContain("Step 1, done:");
    expect(html).toContain("Step 2, current:");
    expect(count(html, /aria-current="step"/g)).toBe(1);
    const plain = renderToStaticMarkup(<StepRow steps={steps} current={2} />);
    expect(plain).not.toContain("<button");
  });

  it("TitleRow", () => {
    const html = renderToStaticMarkup(<TitleRow title="Check the parts" sub="Remove what you do not need." id="t" />);
    expect(html).toMatch(/<h1 [^>]*id="t"/);
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain("Remove what you do not need.");
    expect(renderToStaticMarkup(<TitleRow title="x" />)).not.toContain("<p");
  });

  it("PlanFooter", () => {
    const full = renderToStaticMarkup(
      <PlanFooter total="$42.00" status="Under your budget" counts="2 own, 3 buy, 1 make">
        <button type="button">Back</button>
      </PlanFooter>,
    );
    expect(full).toContain("$42.00");
    expect(full).toContain("Under your budget");
    expect(full).toContain("2 own, 3 buy, 1 make");
    expect(full).toContain("sk-planfooter__actions");
    expect(full).not.toMatch(/min/i);
    const hint = renderToStaticMarkup(<PlanFooter hint="Pick a picture to start." />);
    expect(hint).toContain("Pick a picture to start.");
    expect(hint).not.toContain("sk-planfooter__total");
  });

  it("UploadCard wraps a hidden file input in a label", () => {
    const html = renderToStaticMarkup(<UploadCard onFile={() => {}} />);
    expect(html).toMatch(/^<label class="sk-upload">/);
    expect(html).toContain('type="file"');
    expect(html).toContain("sk-visually-hidden");
  });

  it("SkillPicker has pressed buttons and shows the level name", () => {
    const levels = [1, 2, 3, 4, 5].map((level) => ({ level, label: `Level ${level} name` }));
    const html = renderToStaticMarkup(<SkillPicker value={3} levels={levels} onChange={() => {}} />);
    expect(count(html, /<button /g)).toBe(5);
    expect(count(html, /aria-pressed="true"/g)).toBe(1);
    expect(html).toContain("Level 3 name");
  });
});
