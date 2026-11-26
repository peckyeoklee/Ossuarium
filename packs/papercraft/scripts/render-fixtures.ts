import { mkdirSync, writeFileSync } from "node:fs";
import { fixtures } from "../fixtures";
import { renderSheetSvg } from "../svg";
import { layoutSheets, verdict } from "../verdict";
import { planFixture } from "./plan";

const out = new URL("../../../docs/demo/", import.meta.url);
mkdirSync(out, { recursive: true });

for (const fixture of fixtures) {
  const plan = await planFixture(fixture);
  if (!plan) throw new Error(`${fixture.id}: no plan at its stated settings`);
  const { headline } = verdict(plan, fixture.settings);
  const sheets = layoutSheets(plan);
  sheets.forEach((sheet, i) => {
    const heading = `${fixture.title} (seeded) · sheet ${i + 1} of ${sheets.length} · ${headline} (estimated)`;
    writeFileSync(new URL(`${fixture.id}-sheet-${i + 1}.svg`, out), renderSheetSvg(sheet, { heading }));
  });
  console.log(`${fixture.id}: ${headline}, wrote ${sheets.length} sheet(s)`);
}
