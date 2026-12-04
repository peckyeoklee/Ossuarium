import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "ghost" | "quiet";
export type ButtonSize = "sm" | "md" | "lg";

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** an icon or glyph before the label (decorative). */
  icon?: ReactNode;
  children?: ReactNode;
}
type AsButton = Common & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type AsLink = Common & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; disabled?: boolean };
export type ButtonProps = AsButton | AsLink;

const cls = (variant: ButtonVariant, size: ButtonSize, extra?: string) =>
  ["sk-btn", `sk-btn--${variant}`, `sk-btn--${size}`, extra].filter(Boolean).join(" ");

/** A button, or a link styled as one when `href` is given. A disabled link renders without href. */
export function Button(props: ButtonProps) {
  if (props.href !== undefined) {
    const { variant = "primary", size = "md", icon, children, className, disabled, href, ...rest } = props;
    return (
      <a {...rest} className={cls(variant, size, className)} href={disabled ? undefined : href} aria-disabled={disabled || undefined}>
        {icon && <span className="sk-btn__icon" aria-hidden="true">{icon}</span>}
        {children}
      </a>
    );
  }
  const { variant = "primary", size = "md", icon, children, className, type = "button", ...rest } = props;
  return (
    <button {...rest} type={type} className={cls(variant, size, className)}>
      {icon && <span className="sk-btn__icon" aria-hidden="true">{icon}</span>}
      {children}
    </button>
  );
}
