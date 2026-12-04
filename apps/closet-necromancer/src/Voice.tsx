import type { ReactNode } from "react";

/** The Necromancer's line at the top of a screen: a small line-art skull and one or two sentences. */
export function Voice({ children, live = false }: { children: ReactNode; live?: boolean }) {
  return (
    <div className="cn-voice" {...(live ? { role: "status", "aria-live": "polite" as const } : {})}>
      <svg className="cn-voice__mark" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 3.5c-6.4 0-11 4.6-11 10.6 0 3.6 1.7 6.3 4.3 7.9v4.5h3.4v-2.6h1.8v2.6h3v-2.6h1.8v2.6h3.4V22c2.6-1.6 4.3-4.3 4.3-7.9 0-6-4.6-10.6-11-10.6Z" />
        <circle cx="11.6" cy="14.6" r="2.6" />
        <circle cx="20.4" cy="14.6" r="2.6" />
        <path d="M16 18.2l-1.4 2.6h2.8Z" />
      </svg>
      <p className="cn-voice__line">
        <span className="sk-visually-hidden">The Necromancer: </span>
        {children}
      </p>
    </div>
  );
}
