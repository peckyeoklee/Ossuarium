import { useEffect, useReducer, useRef } from "react";
import { Stepper } from "../../../ui/index";
import { choicesOf, initial, reduce, STAGE_NAME, STAGES, unsure, type Stage } from "./flow";
import { getStatus, proxyTransport } from "./readerClient";
import { findSample, readPicture, readSample, shrink, tidy } from "./reading";
import { Choose } from "./screens/Choose";
import { Confirm } from "./screens/Confirm";
import { ManualScreen } from "./screens/ManualScreen";
import { Pick, sampleName } from "./screens/Pick";
import { Reading as ReadingScreen } from "./screens/Reading";
import { say } from "./lines";

export function App() {
  const [s, dispatch] = useReducer(reduce, null, initial);
  const ticket = useRef(0);
  const main = useRef<HTMLElement>(null);

  // Each new screen starts at the top, with focus on its heading for screen readers (not on first load).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    main.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, [s.stage]);

  const onSample = async (id: string) => {
    const photo = findSample(id);
    if (!photo) return;
    ticket.current++;
    dispatch({ type: "sample", id, title: sampleName(id), reading: tidy(await readSample(photo)) });
  };

  const onFile = async (file: File) => {
    const mine = ++ticket.current;
    const preview = URL.createObjectURL(file);
    dispatch({ type: "upload", preview });
    const fail = (notice: string) => mine === ticket.current && dispatch({ type: "uploadFailed", notice });
    const status = await getStatus();
    if (!status.up || !status.hasKey) return fail(say.noReader);
    try {
      const { dataUrl, width, height } = await shrink(file);
      const reading = await readPicture(dataUrl, { width, height }, proxyTransport());
      if (mine === ticket.current) dispatch({ type: "uploadRead", reading: tidy(reading) });
    } catch {
      fail(say.readFailed);
    }
  };

  const cancel = () => {
    ticket.current++;
    dispatch({ type: "uploadFailed", notice: say.pick });
  };

  const at = s.stage === "reading" ? 0 : STAGES.indexOf(s.stage);
  const go = (stage: Stage) => dispatch({ type: "go", stage });
  const leftOut = unsure(s.reading).filter((p) => s.keep[p.id] !== true);

  return (
    <div className="cn-app">
      <header className="cn-bar sk-no-print">
        <div className="cn-wrap cn-bar__inner">
          <button type="button" className="cn-brand" onClick={() => dispatch({ type: "restart" })} aria-label="Closet Necromancer, start over">
            Closet Necromancer
          </button>
          <Stepper className="cn-stepper" steps={STAGES.map((x) => STAGE_NAME[x as Exclude<Stage, "reading">])} current={at} onSelect={(i) => go(STAGES[i]!)} label="Where you are" />
        </div>
      </header>
      <main ref={main} className="cn-wrap cn-main">
        {s.stage === "pick" && <Pick picked={s.picked} notice={s.notice} onSample={(id) => void onSample(id)} onFile={(f) => void onFile(f)} />}
        {s.stage === "reading" && <ReadingScreen preview={s.preview} onCancel={cancel} />}
        {s.stage === "confirm" && s.reading && (
          <Confirm
            reading={s.reading}
            keep={s.keep}
            onKeep={(partId, keep) => dispatch({ type: "keep", partId, keep })}
            onRemove={(partId) => dispatch({ type: "remove", partId })}
            onBack={() => go("pick")}
            onNext={() => go("choose")}
          />
        )}
        {s.stage === "choose" && (
          <Choose
            skill={s.skill}
            budget={s.budget}
            onSkill={(skill) => dispatch({ type: "skill", skill })}
            onBudget={(cents) => dispatch({ type: "budget", cents })}
            onBack={() => go("confirm")}
            onNext={() => go("manual")}
          />
        )}
        {s.stage === "manual" && s.reading && (
          <ManualScreen
            reading={s.reading}
            title={s.title}
            choices={choicesOf(s)}
            leftOut={leftOut}
            onWant={(partId, want) => dispatch({ type: "want", partId, want })}
            onKeep={(partId) => dispatch({ type: "keep", partId, keep: true })}
            onSettings={() => go("choose")}
            onRestart={() => dispatch({ type: "restart" })}
          />
        )}
      </main>
      <footer className="cn-wrap cn-foot sk-no-print">
        <p>
          Closet Necromancer runs on Skeleton Key. Sample photos from Wikimedia Commons under Creative Commons licences, credited under each photo.
        </p>
      </footer>
    </div>
  );
}
