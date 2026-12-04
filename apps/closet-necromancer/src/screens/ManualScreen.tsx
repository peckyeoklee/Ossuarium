import {
  Button,
  ManualView,
  modelAnchors,
  money,
  PlanFooter,
  Stage,
} from "../../../../ui/index";
import type { Part, Skill } from "../../../../core/index";
import { present, solve, summarise, type Choices, type Want } from "../manual";
import type { Reading } from "../reading";
import { Voice } from "../Voice";
import { say } from "../lines";
import { changeItems, LeftOut } from "./ChangePanel";

interface Props {
  reading: Reading;
  title: string;
  choices: Choices;
  leftOut: Part[];
  onWant: (partId: string, want: Want | null) => void;
  onKeep: (partId: string) => void;
  onSettings: () => void;
  onRestart: () => void;
}

export function ManualScreen({
  reading,
  title,
  choices,
  leftOut,
  onWant,
  onKeep,
  onSettings,
  onRestart,
}: Props) {
  const { plan, parts } = solve(reading, choices);
  const manual = present(plan.manual, parts, title);
  const sum = summarise(plan, choices.budget);
  const solids = plan.manual.steps.at(-1)?.scene.solids ?? [];
  const items = changeItems(
    plan.manual,
    manual,
    parts,
    choices.skill as Skill,
    modelAnchors(solids, { yaw: 0 }),
    onWant,
  );
  const counts = [
    sum.counts.buy && `${sum.counts.buy} to buy`,
    sum.counts.make && `${sum.counts.make} to make`,
    sum.counts.own && `${sum.counts.own} you own`,
    sum.counts.missing && `${sum.counts.missing} missing`,
  ]
    .filter(Boolean)
    .join(" \u00b7 ");
  const status =
    sum.overBudget === undefined || choices.budget === undefined
      ? undefined
      : sum.overBudget > 0
        ? `${money(sum.overBudget)} over your ${money(choices.budget)} budget`
        : `${money(-sum.overBudget)} under your ${money(choices.budget)} budget`;

  return (
    <section
      className="cn-screen cn-screen--wide"
      aria-labelledby="manual-title"
    >
      <div className="sk-no-print">
        <Voice live>{say.manual(sum)}</Voice>
        <h1 id="manual-title" className="cn-title" tabIndex={-1}>
          {title}
        </h1>
        <Stage
          label={`${title}: the finished costume, with each part numbered`}
          model={{ solids, yaw: 0 }}
          items={items}
        />
        <PlanFooter
          total={money(sum.total)}
          status={status}
          counts={`${counts}${sum.shared > 0 ? ` \u00b7 shared materials save ${money(sum.shared)}` : ""}`}
        >
          <Button variant="ghost" onClick={onSettings}>
            Skill {choices.skill} {"\u00b7"}{" "}
            {choices.budget === undefined
              ? "no limit"
              : `${money(choices.budget)} budget`}
          </Button>
          <Button variant="quiet" onClick={onRestart}>
            Start over
          </Button>
          <Button onClick={() => window.print()}>Print the manual</Button>
        </PlanFooter>
        <LeftOut leftOut={leftOut} onKeep={onKeep} />
      </div>
      <ManualView manual={manual} hideToolbar className="cn-manual" />
    </section>
  );
}
