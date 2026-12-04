import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Price } from "../core/types";
import { money, priceWords } from "./price";

export interface PriceSource {
  /** what was priced, e.g. "Corrugated card, 2 sheets". */
  label?: string;
  price: Price;
}

export interface PriceInfoProps {
  /** one price; or pass `sources` when several shop lines make up the amount. */
  price?: Price;
  sources?: readonly PriceSource[];
  /** what the price is for, used in the button's accessible name. */
  label?: string;
  /** which edge of the ⓘ the popover lines up with (default "end"); it flips when that side would run off the screen. */
  align?: "start" | "end";
  className?: string;
}

/** A small ⓘ next to a price. It opens a popover with where the price came from and when, in plain words. */
export function PriceInfo({ price, sources, label, align = "end", className }: PriceInfoProps) {
  const list: readonly PriceSource[] = sources ?? (price ? [{ price }] : []);
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  const [side, setSide] = useState(align);

  // keep the popover in view: start from the asked side, flip if it would cross the edge
  useLayoutEffect(() => {
    if (!open || !pop.current) return setSide(align);
    // inside a manual sheet, stay on the sheet; elsewhere, on the screen
    const r = pop.current.getBoundingClientRect();
    const sheet = root.current?.closest(".sk-sheet")?.getBoundingClientRect();
    const left = Math.max(sheet?.left ?? 0, 0);
    const right = Math.min(sheet?.right ?? Infinity, document.documentElement.clientWidth);
    if (align === "end" && r.left < left + 8) setSide("start");
    else if (align === "start" && r.right > right - 8) setSide("end");
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (root.current && e.target instanceof Node && !root.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  if (list.length === 0) return null;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
    }
  };

  return (
    <span ref={root} className={["sk-priceinfo", className].filter(Boolean).join(" ")} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className="sk-priceinfo__btn"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label ? `Where the price for ${label} comes from` : "Where this price comes from"}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">ⓘ</span>
      </button>
      <span ref={pop} id={id} role="dialog" aria-label="Price details" className={`sk-priceinfo__pop sk-priceinfo__pop--${side}`} hidden={!open}>
        {list.map(({ label: what, price: p }, i) => {
          const words = priceWords(p);
          return (
            <span className="sk-priceinfo__item" key={`${i}-${p.url}`}>
              {what && <span className="sk-priceinfo__what">{what}</span>}
              <span className="sk-priceinfo__row">
                <span className="sk-priceinfo__source">{p.source}</span>
                <span className="sk-priceinfo__amount">
                  {money(p.cents)} {p.currency}
                </span>
              </span>
              <span className="sk-priceinfo__when">{words.headline}</span>
              <span className="sk-priceinfo__detail">{words.detail}</span>
              <a className="sk-priceinfo__link" href={p.url} target="_blank" rel="noopener noreferrer">
                Open {p.source} <span aria-hidden="true">↗</span>
              </a>
            </span>
          );
        })}
      </span>
    </span>
  );
}
