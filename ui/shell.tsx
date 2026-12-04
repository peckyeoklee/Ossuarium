import type { ChangeEvent, ReactNode } from "react";

export type AppId = "costume" | "papercraft";

const DEFAULT_LINKS: Record<AppId, string> = { costume: "../costume/", papercraft: "../decor/" };
const TAB_NAME: Record<AppId, string> = { costume: "Costume", papercraft: "Papercraft" };
const APP_IDS: readonly AppId[] = ["costume", "papercraft"];

/** The page container: max 1100px, centred, padded. */
export function AppShell({ children, className }: { children?: ReactNode; className?: string }) {
  return <div className={["sk-shell", className].filter(Boolean).join(" ")}>{children}</div>;
}

export interface AppSwitcherProps {
  current: AppId | null;
  links: Record<AppId, string>;
}

/** Tabs for the two apps; the current one is selected and has aria-current="page". */
export function AppSwitcher({ current, links }: AppSwitcherProps) {
  return (
    <nav className="sk-switcher" aria-label="Apps">
      {APP_IDS.map((id) => (
        <a key={id} className="sk-switcher__tab" href={links[id]} aria-current={current === id ? "page" : undefined}>
          {TAB_NAME[id]}
        </a>
      ))}
    </nav>
  );
}

export interface AppHeaderProps {
  appName: string;
  current: AppId | null;
  /** where the wordmark links to: the library page. */
  home?: string;
  links?: Record<AppId, string>;
}

/** Cube logo, wordmark linking to the library, the app name and the app switcher. */
export function AppHeader({ appName, current, home = "../", links = DEFAULT_LINKS }: AppHeaderProps) {
  return (
    <header className="sk-appheader">
      <a className="sk-appheader__brand" href={home}>
        <svg className="sk-appheader__logo" width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round">
          <path d="M17 3 L30 10 L30 24 L17 31 L4 24 L4 10 Z" />
          <path d="M4 10 L17 17 L30 10 M17 17 L17 31" />
        </svg>
        <span className="sk-appheader__word">Skeleton Key</span>
      </a>
      <span className="sk-appheader__app">{appName}</span>
      <AppSwitcher current={current} links={links} />
    </header>
  );
}

export interface StepRowProps {
  steps: readonly string[];
  /** 0-based index of the current step. */
  current: number;
  /** when given, steps before the current one are buttons that go back to them. */
  onSelect?: (index: number) => void;
  label?: string;
}

/** The app's own steps as numbered circles. Same props as Stepper. */
export function StepRow({ steps, current, onSelect, label = "Progress" }: StepRowProps) {
  const at = Math.min(Math.max(current, 0), Math.max(steps.length - 1, 0));
  return (
    <nav className="sk-steprow" aria-label={label}>
      <ol className="sk-steprow__list">
        {steps.map((name, i) => {
          const state = i < at ? "done" : i === at ? "current" : "todo";
          const inner = (
            <>
              <span className="sk-steprow__dot" aria-hidden="true">
                {state === "done" ? "\u2713" : i + 1}
              </span>
              <span className="sk-steprow__name">
                <span className="sk-visually-hidden">
                  Step {i + 1}
                  {state === "done" ? ", done" : state === "current" ? ", current" : ""}:{" "}
                </span>
                {name}
              </span>
            </>
          );
          return (
            <li key={`${i}-${name}`} className={`sk-steprow__item sk-steprow__item--${state}`} aria-current={state === "current" ? "step" : undefined}>
              {state === "done" && onSelect ? (
                <button type="button" className="sk-steprow__hit" onClick={() => onSelect(i)}>
                  {inner}
                </button>
              ) : (
                <span className="sk-steprow__hit">{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** h1 on the left (focusable by script), sub-line on the right. */
export function TitleRow({ title, sub, id }: { title: ReactNode; sub?: ReactNode; id?: string }) {
  return (
    <div className="sk-titlerow">
      <h1 className="sk-titlerow__title" id={id} tabIndex={-1}>
        {title}
      </h1>
      {sub ? <p className="sk-titlerow__sub">{sub}</p> : null}
    </div>
  );
}

export interface PlanFooterProps {
  total?: string;
  status?: string;
  counts?: string;
  /** shown instead of the total when the app has none. */
  hint?: ReactNode;
  /** the buttons: Back, then the primary button. */
  children?: ReactNode;
}

export function PlanFooter({ total, status, counts, hint, children }: PlanFooterProps) {
  const hasPlan = total !== undefined || status !== undefined || counts !== undefined;
  return (
    <footer className="sk-planfooter">
      <div className="sk-planfooter__info">
        {hasPlan ? (
          <>
            {total !== undefined ? <p className="sk-planfooter__total">{total}</p> : null}
            {status !== undefined ? <p className="sk-planfooter__status">{status}</p> : null}
            {counts !== undefined ? <p className="sk-planfooter__counts">{counts}</p> : null}
          </>
        ) : hint ? (
          <p className="sk-planfooter__hint">{hint}</p>
        ) : null}
      </div>
      {children ? <div className="sk-planfooter__actions">{children}</div> : null}
    </footer>
  );
}

export interface UploadCardProps {
  onFile: (file: File) => void;
  accept?: string;
  title?: string;
  sub?: string;
}

/** The picture upload: a label around a visually hidden file input. The only element with a shadow. */
export function UploadCard({ onFile, accept = "image/*", title = "Upload a picture", sub = "It stays in this browser." }: UploadCardProps) {
  const change = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (f) onFile(f);
  };
  return (
    <label className="sk-upload">
      <input className="sk-visually-hidden" type="file" accept={accept} onChange={change} />
      <span className="sk-upload__title">{title}</span>
      <span className="sk-upload__sub">{sub}</span>
    </label>
  );
}

export interface SkillLevel {
  level: number;
  label: string;
  example?: string;
}

export interface SkillPickerProps {
  value: number;
  levels: readonly SkillLevel[];
  onChange: (n: number) => void;
  label?: string;
}

/** Skill 1 to 5 as 44px circle buttons, with the chosen level's name below. */
export function SkillPicker({ value, levels, onChange, label = "Skill level" }: SkillPickerProps) {
  const chosen = levels.find((l) => l.level === value);
  return (
    <div className="sk-skill" role="group" aria-label={label}>
      <div className="sk-skill__row">
        {levels.map((l) => (
          <button key={l.level} type="button" className="sk-skill__btn" aria-pressed={l.level === value} aria-label={`${l.level}: ${l.label}`} onClick={() => onChange(l.level)}>
            {l.level}
          </button>
        ))}
      </div>
      {chosen ? (
        <p className="sk-skill__name">
          <span className="sk-skill__label">{chosen.label}</span>
          {chosen.example ? <span className="sk-skill__example">{chosen.example}</span> : null}
        </p>
      ) : null}
    </div>
  );
}
