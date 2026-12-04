import { useMemo } from "react";
import { IsoDiagram } from "skeleton-key/ui";
import { cardArt } from "../engine";

const APPS = [
  {
    href: "./costume/",
    accent: "candle",
    name: "Closet Necromancer",
    line: "A costume photo becomes a manual of what you own, what to buy and what to make, and how it goes together.",
    art: "hat",
    alt: "Line drawing of a witch hat: a cone on a band on a wide brim",
  },
  {
    href: "./decor/",
    accent: "pumpkin",
    name: "Paper Haunt",
    line: "A Halloween paper decoration becomes printable cut-out patterns with fold-and-glue steps.",
    art: "pumpkin",
    alt: "Line drawing of a round pumpkin with a stem",
  },
] as const;

export function Apps() {
  const art = useMemo(() => ({ hat: cardArt("hat"), pumpkin: cardArt("pumpkin") }), []);
  return (
    <section id="apps" className="apps wrap" aria-labelledby="apps-title">
      <header className="section-head section-head--side">
        <h2 id="apps-title">2 apps on the same engine</h2>
        <p>Each app is one pack plus its own screens. Open one and run a sample to a finished manual.</p>
      </header>
      <ul className="apps__grid">
        {APPS.map((a) => (
          <li key={a.name}>
            <a className="appcard" href={a.href} data-accent={a.accent}>
              <span className="appcard__art">
                <IsoDiagram variant="hero" solids={art[a.art]} title={a.alt} />
              </span>
              <span className="appcard__body">
                <span className="appcard__name">
                  {a.name}
                  <span className="appcard__arrow" aria-hidden="true">
                    →
                  </span>
                </span>
                <span className="appcard__line">{a.line}</span>
                <span className="appcard__path">{a.href.replace(/^\./, "")}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
