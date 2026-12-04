import { useRef } from "react";
import { ApiRef } from "./sections/ApiRef";
import { Apps } from "./sections/Apps";
import { Conformance } from "./sections/Conformance";
import { Demo, type DemoHandle } from "./sections/Demo";
import { Hero } from "./sections/Hero";
import { Pipeline } from "./sections/Pipeline";
import { WritePack } from "./sections/WritePack";

const REPO = "https://github.com/peckyeoklee/ossuary-";
const NAV = [
  ["#demo", "Demo"],
  ["#pipeline", "How it works"],
  ["#write-a-pack", "Write a pack"],
  ["#api", "API"],
  ["#conformance", "Conformance"],
  ["#apps", "Apps"],
] as const;

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="mark">
      <circle cx="11" cy="16" r="5" />
      <path d="M16 16h11M23 16v4M27 16v3" />
    </svg>
  );
}

export function App() {
  const demo = useRef<DemoHandle>(null);
  const tryIt = () => {
    const el = document.getElementById("demo");
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    el?.focus({ preventScroll: true });
    history.replaceState(null, "", "#demo");
    demo.current?.start();
  };
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top sk-no-print">
        <div className="wrap top__row">
          <a className="brand" href="#top" aria-label="Skeleton Key, back to top">
            <Mark />
            Skeleton Key
          </a>
          <nav className="top__nav" aria-label="Sections">
            <ul>
              {NAV.map(([href, label]) => (
                <li key={href}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <a className="top__gh" href={REPO}>
            GitHub
          </a>
        </div>
      </header>
      <main id="main">
        <span id="top" />
        <Hero onTry={tryIt} />
        <Demo ref={demo} />
        <Pipeline />
        <WritePack />
        <ApiRef />
        <Conformance />
        <Apps />
      </main>
      <footer className="foot sk-no-print">
        <div className="wrap foot__row">
          <p className="brand brand--small">
            <Mark />
            Skeleton Key
          </p>
          <p>
            MIT licence. Source on <a href={REPO}>GitHub</a>. Prices in the demo are illustrative examples, not captured from a shop.
          </p>
        </div>
      </footer>
    </>
  );
}
