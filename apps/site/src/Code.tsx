import { useEffect, useMemo, useRef, useState } from "react";
import { tokenize } from "./highlight";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or a page without clipboard permission: fall back to a hidden textarea.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

/** "Copy" button with a short "Copied" confirmation that screen readers hear too. */
export function CopyButton({ text, label = "Copy", what }: { text: string; label?: string; what: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onClick = async () => {
    const ok = await copyText(text);
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  };
  return (
    <button type="button" className="copy" onClick={onClick} aria-label={`${label} ${what}`} data-state={state}>
      <svg viewBox="0 0 16 16" aria-hidden="true" className="copy__icon">
        {state === "copied" ? <path d="M3 8.5l3 3 7-7" /> : <path d="M5.5 5.5V3a1 1 0 0 1 1-1H13a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-2.5M3 5.5h6.5a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z" />}
      </svg>
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Press Ctrl+C" : label}</span>
    </button>
  );
}

/** Highlighted TypeScript. */
export function Highlighted({ source }: { source: string }) {
  const tokens = useMemo(() => tokenize(source.replace(/\n$/, "")), [source]);
  return (
    <code>
      {tokens.map((t, i) => (t.kind === "plain" ? t.text : <span key={i} className={`tok-${t.kind}`}>{t.text}</span>))}
    </code>
  );
}

/** A code block with its file name and a copy button. */
export function CodeBlock({ source, file, note, maxHeight }: { source: string; file: string; note?: string; maxHeight?: number }) {
  return (
    <figure className="code">
      <figcaption className="code__bar">
        <span className="code__file">{file}</span>
        {note && <span className="code__note">{note}</span>}
        <CopyButton text={source} what={file} />
      </figcaption>
      <pre className="code__pre" tabIndex={0} style={maxHeight ? { maxHeight } : undefined} aria-label={`${file} source`}>
        <Highlighted source={source} />
      </pre>
    </figure>
  );
}

/** One shell command people copy. */
export function Command({ cmd }: { cmd: string }) {
  return (
    <div className="cmd">
      <code>
        <span className="cmd__prompt" aria-hidden="true">$ </span>
        {cmd}
      </code>
      <CopyButton text={cmd} what="command" />
    </div>
  );
}
