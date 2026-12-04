import { useEffect, useState } from "react";
import { Button, ManualView, money } from "../../../../ui/index";
import type { Part, Skill } from "../../../../core/index";
import { present, solve, summarise, type Choices, type Want } from "../manual";
import type { Reading } from "../reading";
import { Voice } from "../Voice";
import { say } from "../lines";
import { ChangePanel } from "./ChangePanel";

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

const NARROW = "(max-width: 900px)";
const useNarrow = () => {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(NARROW).matches);
  useEffect(() => {
    const m = window.matchMedia(NARROW);
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
};

export function ManualScreen({ reading, title, choices, leftOut, onWant, onKeep, onSettings, onRestart }: Props) {
  const { plan, parts } = solve(reading, choices);
  const manual = present(plan.manual, parts, title);
  const sum = summarise(plan, choices.budget);
  const narrow = useNarrow();
  const panel = <ChangePanel plan={plan} parts={parts} skill={choices.skill as Skill} leftOut={leftOut} onWant={onWant} onKeep={onKeep} />;

  return (
    <section className="cn-screen cn-screen--wide" aria-labelledby="manual-title">
      <div className="cn-manualhead sk-no-print">
        <Voice live>{say.manual(sum)}</Voice>
        <div className="cn-total">
          <h1 id="manual-title" className="cn-title" tabIndex={-1}>
            {title}
          </h1>
          <p className="cn-total__money">
            <span className="cn-total__amount">{money(sum.total)}</span>
            <span className="cn-total__mix">
              {[sum.counts.buy && `${sum.counts.buy} to buy`, sum.counts.make && `${sum.counts.make} to make`, sum.counts.own && `${sum.counts.own} you own`, sum.counts.missing && `${sum.counts.missing} missing`]
                .filter(Boolean)
                .join(" · ")}
              {sum.shared > 0 && ` · shared materials save ${money(sum.shared)}`}
            </span>
          </p>
          <div className="cn-total__actions">
            <Button onClick={() => window.print()} icon={<PrintIcon />}>
              Print the manual
            </Button>
            <Button variant="ghost" onClick={onSettings}>
              Skill {choices.skill} · {choices.budget === undefined ? "no limit" : `${money(choices.budget)} budget`}
            </Button>
            <Button variant="quiet" onClick={onRestart}>
              Start over
            </Button>
          </div>
        </div>
      </div>
      <div className="cn-manualgrid">
        <aside className="cn-aside sk-no-print">
          {narrow ? (
            <details className="cn-drawer">
              <summary>Change a part: own it, buy it or make it</summary>
              {panel}
            </details>
          ) : (
            panel
          )}
        </aside>
        <ManualView manual={manual} accent="candle" hideToolbar className="cn-manual" />
      </div>
    </section>
  );
}

function PrintIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z" />
    </svg>
  );
}
