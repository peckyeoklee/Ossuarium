import { Button, PlanFooter } from "../../../../ui/index";
import type { Skill } from "../../../../core/index";
import pack from "../../../../packs/costume";
import { Voice } from "../Voice";
import { say } from "../lines";

const BUDGETS: { label: string; cents: number | null }[] = [
  { label: "$50", cents: 5000 },
  { label: "$100", cents: 10000 },
  { label: "$200", cents: 20000 },
  { label: "No limit", cents: null },
];
const SKILLS = [1, 2, 3, 4, 5] as const;

interface Props {
  skill: Skill;
  budget: number | null;
  onSkill: (s: Skill) => void;
  onBudget: (cents: number | null) => void;
  onBack: () => void;
  onNext: () => void;
}

export function Choose({
  skill,
  budget,
  onSkill,
  onBudget,
  onBack,
  onNext,
}: Props) {
  return (
    <section className="cn-screen" aria-labelledby="choose-title">
      <Voice>{say.choose}</Voice>
      <h1 id="choose-title" className="cn-title" tabIndex={-1}>
        Skill and budget
      </h1>
      <fieldset className="cn-field">
        <legend className="cn-subtitle">What can your hands do?</legend>
        <div className="cn-skills">
          {SKILLS.map((s) => (
            <label key={s} className={`cn-skill${skill === s ? " is-on" : ""}`}>
              <input
                type="radio"
                name="skill"
                value={s}
                checked={skill === s}
                onChange={() => onSkill(s)}
              />
              <span className="cn-skill__n" aria-hidden="true">
                {s}
              </span>
              <span className="cn-skill__text">
                <span className="cn-skill__label">
                  {pack.skillScale[s].label}
                </span>
                <span className="cn-skill__eg">
                  e.g. {pack.skillScale[s].example}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="cn-field">
        <legend className="cn-subtitle">What can you spend?</legend>
        <div className="cn-budgets">
          {BUDGETS.map((b) => (
            <label
              key={b.label}
              className={`cn-budget${budget === b.cents ? " is-on" : ""}`}
            >
              <input
                type="radio"
                name="budget"
                checked={budget === b.cents}
                onChange={() => onBudget(b.cents)}
              />
              {b.label}
            </label>
          ))}
        </div>
      </fieldset>
      <PlanFooter hint="Skill decides which ways of getting a part are offered.">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>Make my manual</Button>
      </PlanFooter>
    </section>
  );
}
