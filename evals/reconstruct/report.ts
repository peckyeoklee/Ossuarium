import { criteria } from "./criteria";
import { loadCases, readFacts } from "./load";

// Scores the facts run.ts wrote for each case against the case's expect. Prints Markdown and exits 1 when any check fails.
const cases = await loadCases();
const rows = cases.map((c) => {
  const { runs } = readFacts(c.id);
  return { c, runs, checks: criteria.map((k) => runs.map((run) => ({ run, ...k.check(run, c.expect) }))) };
});

const heights = rows[0]!.runs.map((r) => `${r.settings.heightCm}`).join(" / ");
const cell = (passes: boolean[]) => passes.map((p) => (p ? "P" : "F")).join(" ");
const all = rows.flatMap((r) => r.checks.flat());
const passed = all.filter((x) => x.pass).length;
const clean = rows.filter((r) => r.checks.every((k) => k[0]!.pass)).length;

console.log(`Each cell reads P for pass or F for fail, at ${heights} cm. The first height is the app's default.\n`);
console.log(`| case | ${criteria.map((k) => k.label).join(" | ")} | all |`);
console.log(`| --- | ${criteria.map(() => "---").join(" | ")} | --- |`);
for (const { c, runs, checks } of rows) {
  const whole = runs.map((_, i) => checks.every((k) => k[i]!.pass));
  console.log(`| ${c.id} | ${checks.map((k) => cell(k.map((x) => x.pass))).join(" | ")} | ${cell(whole)} |`);
}
console.log(`\nScore: ${passed}/${all.length} checks pass (${Math.round((100 * passed) / all.length)}%). Cases passing every check at default settings: ${clean}/${rows.length}.\n`);

console.log("Failures:\n");
for (const { c, checks } of rows)
  for (const [i, k] of criteria.entries())
    for (const x of checks[i]!.filter((x) => !x.pass)) console.log(`- ${c.id} @ ${x.run.settings.heightCm} cm, ${k.label}: ${x.detail}`);

process.exitCode = passed === all.length ? 0 : 1;
