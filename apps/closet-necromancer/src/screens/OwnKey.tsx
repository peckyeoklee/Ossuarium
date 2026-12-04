import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "../../../../ui/index";
import { cleanKey } from "../readerClient";

interface Props {
  onKey: (key: string) => void;
  onCancel: () => void;
}

/** Asks for the user's own OpenRouter key. The key goes up to the app's memory and the field is cleared. */
export function OwnKey({ onKey, onCancel }: Props) {
  const id = useId();
  const [value, setValue] = useState("");
  const [bad, setBad] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // The form shows up below the picker, off screen on a phone. Bring it into view once the screen has settled
  // (the app scrolls to the top on a screen change, after this effect), and put the cursor in the field.
  useEffect(() => {
    const t = window.setTimeout(() => {
      input.current?.closest("form")?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      input.current?.focus({ preventScroll: true });
    }, 50);
    return () => window.clearTimeout(t);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const key = cleanKey(value);
    if (!key) return setBad(true);
    setValue("");
    setBad(false);
    onKey(key);
  };

  return (
    <form className="cn-key" onSubmit={submit} aria-labelledby={`${id}-t`}>
      <h2 id={`${id}-t`} className="cn-key__title">
        Read your photo with your own key
      </h2>
      <label className="cn-key__label" htmlFor={`${id}-k`}>
        OpenRouter API key{" "}
        <a className="cn-link" href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
          (get one)
        </a>
      </label>
      <div className="cn-key__row">
        <input
          ref={input}
          id={`${id}-k`}
          className="cn-key__input"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="sk-or-…"
          value={value}
          aria-invalid={bad || undefined}
          aria-describedby={`${id}-n`}
          onChange={(e) => {
            setValue(e.target.value);
            setBad(false);
          }}
        />
        <Button type="submit" variant="primary">
          Read my photo
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <p id={`${id}-n`} className={bad ? "cn-key__note is-bad" : "cn-key__note"}>
        {bad
          ? "That doesn't look like a key. Paste the whole thing, with no spaces."
          : "The key stays in this tab's memory and goes only to openrouter.ai. Reload the page and it's gone."}
      </p>
    </form>
  );
}
