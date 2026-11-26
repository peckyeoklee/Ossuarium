import { criteria } from "./criteria";
import { drawnOf } from "./drawn";
import { loadCases, readFacts } from "./load";

// Scores the facts run.ts wrote for each case against the case's expect and prints Markdown. Its last
// line is the summary a script can parse. `--strict` exits 1 when any check fails at any height.
const strict = process.argv.includes("--strict");
const cases = await loadCases();
const rows = cases.map((c) => {
  const facts = readFacts(c.id);
  const drawn = drawnOf(c.drawing, c.expect);
  return { c, facts, runs: facts.runs, checks: criteria.map((k) => facts.runs.map((run) => ({ run, ...k.check(run, c.expect, drawn) }))) };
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

console.log("Runs failing each check, out of " + rows.length * heights.split(" / ").length + ":\n");
console.log("| check | failing runs |");
console.log("| --- | --- |");
for (const [i, k] of criteria.entries()) console.log(`| ${k.label} | ${rows.reduce((n, r) => n + r.checks[i]!.filter((x) => !x.pass).length, 0)} |`);

console.log("\nWith nobody answering which way the monster faces, the Check screen asks:\n");
for (const { c, facts } of rows) {
  const { view, questions, stage } = facts.asked;
  const asks = questions.length > 0 ? questions.join("; ") : "nothing";
  console.log(`- ${c.id} (drawn ${c.expect.view}, adapter assumes ${view.value} at ${view.confidence}): ${asks}. The walk stops at ${stage}.`);
}

console.log("\nFailures:\n");
for (const { c, checks } of rows)
  for (const [i, k] of criteria.entries())
    for (const x of checks[i]!.filter((x) => !x.pass)) console.log(`- ${c.id} @ ${x.run.settings.heightCm} cm, ${k.label}: ${x.detail}`);

console.log(`\nPASS ${clean}/${rows.length} cases (all checks, ${heights.split(" / ")[0]} cm) · checks ${passed}/${all.length}`);
process.exitCode = strict && passed !== all.length ? 1 : 0;
