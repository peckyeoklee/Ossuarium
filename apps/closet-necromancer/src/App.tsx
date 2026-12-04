import { useEffect, useReducer, useRef, useState } from "react";
import { AppHeader, AppShell, StepRow } from "../../../ui/index";
import {
  choicesOf,
  initial,
  reduce,
  STAGE_NAME,
  STAGES,
  unsure,
  type Stage,
} from "./flow";
import {
  chooseRoute,
  explain,
  isLocalHost,
  transportFor,
} from "./readerClient";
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
    main.current
      ?.querySelector<HTMLElement>("h1")
      ?.focus({ preventScroll: true });
  }, [s.stage]);

  const onSample = async (id: string) => {
    const photo = findSample(id);
    if (!photo) return;
    ticket.current++;
    dispatch({
      type: "sample",
      id,
      title: sampleName(id),
      reading: tidy(await readSample(photo)),
    });
  };

  // Reading your own photo. A pasted OpenRouter key lives only in this ref: never in storage, the URL or the DOM.
  const ownKey = useRef("");
  const pending = useRef<File | null>(null);
  const [askKey, setAskKey] = useState(false);
  const [hasOwnKey, setHasOwnKey] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const { origin, hostname } = window.location;

  const onFile = async (file: File) => {
    const mine = ++ticket.current;
    const preview = URL.createObjectURL(file);
    setAskKey(false);
    setDetail(null);
    dispatch({ type: "upload", preview });
    const fail = (notice: string) =>
      mine === ticket.current && dispatch({ type: "uploadFailed", notice });
    const route = await chooseRoute({
      origin,
      hostname,
      ownKey: ownKey.current,
    });
    if (mine !== ticket.current) return;
    if (route === "none") {
      pending.current = file;
      setAskKey(true);
      return fail(say.needKey);
    }
    try {
      const { dataUrl, width, height } = await shrink(file);
      const reading = await readPicture(
        dataUrl,
        { width, height },
        transportFor(route, { origin, ownKey: ownKey.current }),
      );
      if (mine === ticket.current)
        dispatch({ type: "uploadRead", reading: tidy(reading) });
    } catch (e) {
      if (mine !== ticket.current) return;
      const why = explain(e);
      setDetail(why?.text ?? null);
      if (route === "own-key" && why?.badKey) {
        ownKey.current = "";
        setHasOwnKey(false);
        pending.current = file;
        setAskKey(true);
        return fail(say.keyRefused);
      }
      fail(say.readFailed);
    }
  };

  const onKey = (key: string) => {
    ownKey.current = key;
    setHasOwnKey(true);
    setAskKey(false);
    const file = pending.current;
    pending.current = null;
    if (file) void onFile(file);
  };
  const forgetKey = () => {
    ownKey.current = "";
    setHasOwnKey(false);
  };
  const cancelKey = () => {
    pending.current = null;
    setAskKey(false);
    setDetail(null);
  };

  const cancel = () => {
    ticket.current++;
    dispatch({ type: "uploadFailed", notice: say.pick });
  };

  const at = s.stage === "reading" ? 0 : STAGES.indexOf(s.stage);
  const go = (stage: Stage) => dispatch({ type: "go", stage });
  const leftOut = unsure(s.reading).filter((p) => s.keep[p.id] !== true);

  return (
    <AppShell className="cn-app">
      <div className="sk-no-print">
        <AppHeader
          appName="Closet Necromancer"
          current="costume"
          home="../"
          links={{ costume: "./", papercraft: "../decor/" }}
        />
        <div className="cn-steps">
          <StepRow
            steps={STAGES.map(
              (x) => STAGE_NAME[x as Exclude<Stage, "reading">],
            )}
            current={at}
            onSelect={(i) => go(STAGES[i]!)}
            label="Where you are"
          />
          <button
            type="button"
            className="cn-brand"
            onClick={() => dispatch({ type: "restart" })}
            aria-label="Closet Necromancer, start over"
          >
            Start over
          </button>
        </div>
      </div>
      <main ref={main} className="cn-main">
        {s.stage === "pick" && (
          <Pick
            picked={s.picked}
            notice={s.notice}
            onSample={(id) => {
              cancelKey();
              void onSample(id);
            }}
            onFile={(f) => void onFile(f)}
            detail={detail}
            askKey={askKey}
            onKey={onKey}
            onCancelKey={cancelKey}
            hasOwnKey={hasOwnKey}
            onForgetKey={forgetKey}
            local={isLocalHost(hostname)}
          />
        )}
        {s.stage === "reading" && (
          <ReadingScreen preview={s.preview} onCancel={cancel} />
        )}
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
      <footer className="cn-foot sk-no-print">
        <p>
          Closet Necromancer runs on{" "}
          <a className="cn-foot__link" href="../">
            Skeleton Key
          </a>
          . Sample photos from Wikimedia Commons under Creative Commons
          licences, credited under each photo.
        </p>
      </footer>
    </AppShell>
  );
}
