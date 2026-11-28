import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type FormEvent } from "react";
import { cropPart, findOnline, readSample, readUpload, sampleUrl, type Sample } from "../api";
import type { Reading } from "../solve";
import { copy } from "../theme";
import { Crop, Dissection } from "./Dissection";
import { hear } from "./intent";
import { PlanCard, type Nudges } from "./PlanCard";
import { countryOf, initial, reduce, witchReading, type ChatEvent, type ChatState, type Msg, type Widget } from "./script";
import { ShopCard } from "./ShopCard";
import { StartCard } from "./StartCard";

const PLACEHOLDER: Partial<Record<ChatState["stage"], string>> = {
  date: "Or type a date, like 31 Oct or in 3 weeks",
  budget: "Or type an amount, like $80",
  hours: "Or type, like 2 hours a night",
  country: "Or type a country, like Ireland",
  unsure: "Or type yes or no",
  owned: "Or type, like I have black boots",
  plan: "Type a change, like I'd rather make the hat",
};

export function Chat({ onRestart }: { onRestart: () => void }) {
  const today = useMemo(() => new Date(), []);
  const [state, dispatch] = useReducer(reduce, null, () => initial(today, countryOf(navigator.language)));
  const [text, setText] = useState("");
  const nudges = useRef<Nudges | null>(null);
  const setNudges = useCallback((n: Nudges | null) => (nudges.current = n), []);
  const end = useRef<HTMLDivElement>(null);
  const reading = useRef(0);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [state.log.length]);

  /** Starts reading in the background; the questions carry on meanwhile. A newer photo wins over a slower older one. */
  const read = (url: string, label: string, run: () => Promise<Reading>) => {
    const ticket = ++reading.current;
    dispatch({ type: "photo", url, label });
    run().then(
      (r) => ticket === reading.current && dispatch({ type: "readDone", read: r }),
      (e: unknown) => ticket === reading.current && dispatch({ type: "readFailed", error: e instanceof Error ? e.message : String(e) }),
    );
  };
  const onSample = (s: Sample) => read(sampleUrl(s.id), `This one: ${s.id.replace(/-/g, " ")}`, () => readSample(s));
  const onUpload = (f: File) => read(URL.createObjectURL(f), "My costume", () => readUpload(f));
  const onWitch = () => read("", "The drawn lantern witch", async () => witchReading());

  const send = (e: FormEvent) => {
    e.preventDefault();
    const said = text.trim();
    if (!said) return;
    setText("");
    const heard = hear(said, state);
    if (heard.command === "shop") return dispatch({ type: "shop" });
    if (heard.command === "change") return dispatch({ type: "changePart" });
    if (heard.command && nudges.current) {
      const ev = nudges.current[heard.command]();
      return dispatch(ev.type === "replan" || ev.type === "noop" ? { ...ev, label: said } : ev);
    }
    dispatch({ type: "say", text: said, actions: heard.actions });
  };

  // Once the parts are settled, hunt the shops for every part while the user taps what they own.
  const hunted = useRef(false);
  useEffect(() => {
    if (state.stage !== "owned" || hunted.current || !state.read || !state.answers.country) return;
    hunted.current = true;
    const read = state.read;
    const country = state.answers.country;
    const ids = read.parts.map((p) => p.id);
    dispatch({ type: "huntStart", partIds: ids });
    const queue = [...read.parts];
    const worker = async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        const part = p;
        try {
          const crop = read.photo ? await cropPart(read.photo, part.place.region) : undefined;
          const r = await findOnline(part.label, country, crop);
          const found = r.matches.map((m) => ({ ...m, capturedAt: r.capturedAt }));
          dispatch({ type: "found", partId: part.id, found });
        } catch {
          dispatch({ type: "found", partId: part.id, found: [] });
        }
      }
    };
    void Promise.all([worker(), worker(), worker(), worker()]);
  }, [state.stage, state.read, state.answers.country]);

  const active = [...state.log].reverse().find((m) => m.from === "necro" && m.widget)?.id;

  return (
    <div className="chat">
      <header className="app-head">
        <span className="brand">
          <span aria-hidden="true">💀</span> {copy.title}
        </span>
        <button type="button" className="ghost small-btn" disabled={state.log.length === 1} onClick={onRestart}>
          Start over
        </button>
      </header>
      <ol className="log" aria-live="polite">
        {state.log.map((m) => (
          <Bubble key={m.id} m={m} live={m.id === active} state={state} dispatch={dispatch} onNudges={setNudges} start={{ onSample, onUpload, onWitch }} />
        ))}
        <div ref={end} />
      </ol>
      <form className="composer" onSubmit={send}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={PLACEHOLDER[state.stage] ?? "Speak to the Necromancer…"}
          aria-label="Message the Necromancer"
          disabled={state.stage === "photo" && state.log.length === 1}
        />
        <button type="submit" className="primary" disabled={!text.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}

interface BubbleProps {
  m: Msg;
  live: boolean;
  state: ChatState;
  dispatch: (e: ChatEvent) => void;
  onNudges: (n: Nudges | null) => void;
  start: { onSample: (s: Sample) => void; onUpload: (f: File) => void; onWitch: () => void };
}

function Bubble({ m, live, state, dispatch, onNudges, start }: BubbleProps) {
  return (
    <li className={`msg ${m.from}`}>
      {m.from === "necro" && (
        <span className="avatar" aria-hidden="true">
          💀
        </span>
      )}
      <div className="msg-body">
        {m.text && <p className="bubble">{m.text}</p>}
        {m.widget && <WidgetView w={m.widget} live={live} state={state} dispatch={dispatch} onNudges={onNudges} start={start} />}
      </div>
    </li>
  );
}

function WidgetView({ w, live, state, dispatch, onNudges, start }: Omit<BubbleProps, "m"> & { w: Widget }) {
  const [date, setDate] = useState("");
  switch (w.kind) {
    case "start":
      return <StartCard active={live && state.stage === "photo"} {...start} />;
    case "photo":
      return w.url ? <img className="sent-photo" src={w.url} alt="The costume picture you sent" /> : null;
    case "reading":
      return state.reading === "busy" ? <div className="spirits" role="status" aria-label="Reading the picture" /> : null;
    case "hunt": {
      const all = Object.values(state.hunt);
      const done = all.filter((h) => h === "done").length;
      return live && state.stage === "hunting" ? (
        <div className="hunt" role="status">
          <div className="spirits" />
          <span className="small muted">
            {done} of {all.length} pieces searched
          </span>
        </div>
      ) : null;
    }
    case "choices":
      if (!live) return null;
      return (
        <div className="chips">
          {w.choices.map((c) => (
            <button key={c.label} type="button" className="chip" onClick={() => dispatch(c.event)}>
              {c.label}
            </button>
          ))}
          {w.date && (
            <span className="pick-date">
              <input type="date" value={date} min={state.today} onChange={(e) => setDate(e.target.value)} aria-label="Event date" />
              <button
                type="button"
                className="chip"
                disabled={!date}
                onClick={() => dispatch({ type: "tap", label: date, actions: [{ type: "date", eventDate: date }] })}
              >
                Set
              </button>
            </span>
          )}
        </div>
      );
    case "dissection":
      return state.read ? <Dissection read={state.read} mode="reveal" /> : null;
    case "unsure":
      return state.read ? (
        <div className="card unsure-card">
          <Crop read={state.read} partId={w.partId} />
          {live && state.stage === "unsure" && (
            <div className="chips">
              <button type="button" className="chip" onClick={() => dispatch({ type: "tap", label: "Yes, part of it", actions: [{ type: "confirm", partId: w.partId }] })}>
                {w.removable ? "Yes, part of it" : "Yes, that's it"}
              </button>
              {w.removable && (
                <button type="button" className="chip" onClick={() => dispatch({ type: "tap", label: "No, not part of it", actions: [{ type: "remove", partId: w.partId }] })}>
                  No, not part of it
                </button>
              )}
            </div>
          )}
        </div>
      ) : null;
    case "owned": {
      const read = state.read;
      const on = live && state.stage === "owned";
      // Once answered, the "I own …" reply says it all; the picture is not drawn a second time.
      if (!read || !on) return null;
      const toggle = (id: string) => {
        const p = read.parts.find((x) => x.id === id)!;
        dispatch({ type: "quiet", actions: [{ type: "own", partId: id, owned: p.attrs.owned === "no" ? "as-is" : "no" }] });
      };
      return (
        <div className="card owned-card">
          <Dissection read={read} mode="own" onTap={toggle} />
          <div className="chips">
            <button type="button" className="chip primary" onClick={() => dispatch({ type: "ownedDone" })}>
              {read.parts.some((p) => p.attrs.owned !== "no") ? "Done →" : "I own none of it →"}
            </button>
          </div>
        </div>
      );
    }
    case "plan":
      return <PlanCard read={w.read} answers={w.answers} today={state.today} active={live && state.stage === "plan"} dispatch={dispatch} onNudges={onNudges} />;
    case "shop":
      return <ShopCard read={w.read} answers={w.answers} today={state.today} active={live && state.stage === "shop"} dispatch={dispatch} />;
  }
}
