import { useEffect, useReducer, useRef, useState, type FormEvent } from "react";
import { readPicture, readSample, readWitch, shrink, type Reading } from "../reading";
import { proxyTransport } from "../readerClient";
import type { SamplePhoto } from "../samples";
import { TITLE } from "../theme";
import { Crop, Dissection } from "./Dissection";
import { hear } from "./intent";
import { PlanCard } from "./PlanCard";
import { initial, reduce, type ChatEvent, type ChatState, type Msg, type Widget } from "./script";
import { ShopCard } from "./ShopCard";
import { StartCard } from "./StartCard";

const PLACEHOLDER: Partial<Record<ChatState["stage"], string>> = {
  skill: "Or type a level, like skill 3",
  budget: "Or type an amount, like $80",
  unsure: "Or type yes or no",
  owned: "Or type, like I have the boots",
  plan: "Type a change, like I'd rather make the hat",
  shop: "Type a change, like I have the cape",
};

const CHEAPER =
  "This is already the cheapest mix at your skill. To go lower: tell me what you already own, raise your skill, or remove a part you can do without.";

export function Chat({ onRestart }: { onRestart: () => void }) {
  const [state, dispatch] = useReducer(reduce, null, initial);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const ticket = useRef(0);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [state.log.length]);

  /** Starts reading in the background; the questions carry on meanwhile. A newer picture wins over an older one. */
  const read = (url: string, label: string, run: () => Promise<Reading>) => {
    const mine = ++ticket.current;
    dispatch({ type: "photo", url, label });
    run().then(
      (reading) => mine === ticket.current && dispatch({ type: "readDone", reading }),
      (e: unknown) => mine === ticket.current && dispatch({ type: "readFailed", error: e instanceof Error ? e.message : String(e) }),
    );
  };
  const onSample = (s: SamplePhoto) => read(s.url, `This one: ${s.id.replace(/-/g, " ")}`, () => readSample(s));
  const onWitch = () => read("", "The drawn lantern witch", readWitch);
  const onUpload = (f: File) =>
    read(URL.createObjectURL(f), "My costume", async () => {
      const { dataUrl, width, height } = await shrink(f);
      return readPicture(dataUrl, { width, height }, proxyTransport());
    });

  const send = (e: FormEvent) => {
    e.preventDefault();
    const said = text.trim();
    if (!said) return;
    setText("");
    const heard = hear(said, state);
    if (heard.command === "shop") return dispatch({ type: "shop" });
    if (heard.command === "cheaper") return dispatch({ type: "say", text: said, actions: [], reply: CHEAPER });
    dispatch({ type: "say", text: said, actions: heard.actions });
  };

  const active = [...state.log].reverse().find((m) => m.from === "necro" && m.widget)?.id;

  return (
    <div className="chat">
      <header className="app-head">
        <span className="brand">
          <span aria-hidden="true">💀</span> {TITLE}
        </span>
        <button type="button" className="ghost small-btn" disabled={state.log.length === 1} onClick={onRestart}>
          Start over
        </button>
      </header>
      <ol className="log" aria-live="polite">
        {state.log.map((m) => (
          <Bubble key={m.id} m={m} live={m.id === active} state={state} dispatch={dispatch} start={{ onSample, onUpload, onWitch }} />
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
  start: { onSample: (s: SamplePhoto) => void; onUpload: (f: File) => void; onWitch: () => void };
}

function Bubble({ m, live, state, dispatch, start }: BubbleProps) {
  return (
    <li className={`msg ${m.from}`}>
      {m.from === "necro" && (
        <span className="avatar" aria-hidden="true">
          💀
        </span>
      )}
      <div className="msg-body">
        {m.text && <p className="bubble">{m.text}</p>}
        {m.widget && <WidgetView w={m.widget} live={live} state={state} dispatch={dispatch} start={start} />}
      </div>
    </li>
  );
}

function WidgetView({ w, live, state, dispatch, start }: Omit<BubbleProps, "m"> & { w: Widget }) {
  const { reading, choices } = state;
  switch (w.kind) {
    case "start":
      return <StartCard active={live && state.stage === "photo"} {...start} />;
    case "photo":
      return w.url ? <img className="sent-photo" src={w.url} alt="The costume picture you sent" /> : null;
    case "reading":
      return state.status === "busy" ? <div className="spirits" role="status" aria-label="Reading the picture" /> : null;
    case "choices":
      if (!live) return null;
      return (
        <div className="chips">
          {w.choices.map((c) => (
            <button key={c.label} type="button" className="chip" onClick={() => dispatch(c.event)}>
              {c.label}
            </button>
          ))}
        </div>
      );
    case "dissection":
      return reading ? (
        <>
          <Dissection reading={reading} mode="reveal" confirmed={choices.confirmed} own={choices.own} />
          <p className="small muted">
            <span className="badge">{reading.label === "live" ? "live reading" : "replayed"}</span> {reading.source}
          </p>
        </>
      ) : null;
    case "unsure": {
      if (!reading) return null;
      const part = reading.parts.find((p) => p.id === w.partId);
      return (
        <div className="card unsure-card">
          <Crop reading={reading} partId={w.partId} />
          {part && <p className="small muted">The reader was {Math.round(part.confidence * 100)}% sure. Below 60% a part stays out of the total until you confirm it.</p>}
          {live && state.stage === "unsure" && (
            <div className="chips">
              <button type="button" className="chip" onClick={() => dispatch({ type: "tap", label: w.removable ? "Yes, part of it" : "Yes, that's it", actions: [{ type: "confirm", partId: w.partId }] })}>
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
      );
    }
    case "owned": {
      if (!reading || !live || state.stage !== "owned") return null;
      const toggle = (id: string) => dispatch({ type: "quiet", actions: [{ type: "own", partId: id, owned: !choices.own.includes(id) }] });
      return (
        <div className="card owned-card">
          <Dissection reading={reading} mode="own" confirmed={choices.confirmed} own={choices.own} onTap={toggle} />
          {Object.keys(reading.boxes).length > 0 && (
            <div className="chips">
              {reading.parts.map((p) => (
                <button key={p.id} type="button" className={`chip${choices.own.includes(p.id) ? " primary" : ""}`} aria-pressed={choices.own.includes(p.id)} onClick={() => toggle(p.id)}>
                  {choices.own.includes(p.id) ? "✓ " : ""}
                  {p.label}
                </button>
              ))}
            </div>
          )}
          <div className="chips">
            <button type="button" className="chip primary" onClick={() => dispatch({ type: "ownedDone" })}>
              {choices.own.length ? "Done →" : "I own none of it →"}
            </button>
          </div>
        </div>
      );
    }
    case "plan":
      return <PlanCard at={w.at} active={live && state.stage === "plan"} dispatch={dispatch} country={state.country} />;
    case "shop":
      return <ShopCard at={w.at} active={live && state.stage === "shop"} dispatch={dispatch} />;
  }
}
