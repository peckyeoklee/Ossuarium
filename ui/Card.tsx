import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  as?: "div" | "section" | "article";
  /** small label above the title. */
  eyebrow?: ReactNode;
  title?: ReactNode;
  /** buttons or links in the card's footer. */
  actions?: ReactNode;
  /** "raised" adds a stronger surface; "accent" adds an accent edge. */
  tone?: "plain" | "raised" | "accent";
  children?: ReactNode;
}

export function Card({ as: Tag = "div", eyebrow, title, actions, tone = "plain", className, children, ...rest }: CardProps) {
  return (
    <Tag {...rest} className={["sk-card", `sk-card--${tone}`, className].filter(Boolean).join(" ")}>
      {(eyebrow || title) && (
        <header className="sk-card__head">
          {eyebrow && <p className="sk-card__eyebrow">{eyebrow}</p>}
          {title && <h3 className="sk-card__title">{title}</h3>}
        </header>
      )}
      {children !== undefined && <div className="sk-card__body">{children}</div>}
      {actions && <footer className="sk-card__actions">{actions}</footer>}
    </Tag>
  );
}
