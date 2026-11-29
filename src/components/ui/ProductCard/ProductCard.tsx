import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";
import styles from "./ProductCard.module.css";

export type CardHeadingLevel = "h2" | "h3" | "h4";

export interface ProductCardProps extends HTMLAttributes<HTMLElement> {
  readonly title: string;
  readonly headingLevel?: CardHeadingLevel;
  /** Optional primary destination URL; stretches hit area while keeping other controls operable. */
  readonly href?: string;
  readonly subtitle?: string;
  readonly badge?: ReactNode;
  readonly price?: ReactNode;
  readonly children?: ReactNode;
  readonly footer?: ReactNode;
  readonly disabled?: boolean;
  readonly disabledReason?: string;
  readonly selected?: boolean;
}

function UnavailableIcon() {
  return (
    <svg
      className={styles.disabledIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </svg>
  );
}

export function ProductCard({
  title,
  headingLevel = "h3",
  href,
  subtitle,
  badge,
  price,
  children,
  footer,
  disabled = false,
  disabledReason,
  selected = false,
  className,
  ...rest
}: ProductCardProps) {
  const Heading = headingLevel;
  const classes = [styles.card, className].filter(Boolean).join(" ");
  const hasBody = Boolean(children || disabledReason);

  return (
    <article
      className={classes}
      data-disabled={disabled ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      {...rest}
    >
      <header className={styles.header}>
        <div className={styles.headingGroup}>
          {badge ? <div className={styles.badgeRow}>{badge}</div> : null}
          <Heading className={styles.title}>
            {href && !disabled ? (
              <Link href={href} className={styles.titleLink}>
                {title}
              </Link>
            ) : (
              title
            )}
          </Heading>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        </div>
        {price ? <div className={styles.priceSlot}>{price}</div> : null}
      </header>

      {hasBody ? (
        <div className={styles.body}>
          {disabledReason ? (
            <p className={styles.disabledReason}>
              <UnavailableIcon />
              <span>{disabledReason}</span>
            </p>
          ) : null}
          {children}
        </div>
      ) : null}

      {footer ? <footer className={styles.footer}>{footer}</footer> : null}
    </article>
  );
}
