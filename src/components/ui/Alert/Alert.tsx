import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Alert.module.css";

export type AlertVariant = "info" | "success" | "error";

export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  readonly variant?: AlertVariant;
  readonly title?: string;
  readonly children: ReactNode;
  readonly action?: ReactNode;
}

function AlertIcon({ variant }: { readonly variant: AlertVariant }) {
  if (variant === "success") {
    return (
      <svg
        className={styles.icon}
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
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }

  if (variant === "error") {
    return (
      <svg
        className={styles.icon}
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
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  }

  return (
    <svg
      className={styles.icon}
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
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function getDefaultRole(variant: AlertVariant): "alert" | "status" | undefined {
  if (variant === "error") {
    return "alert";
  }
  if (variant === "success") {
    return "status";
  }
  return undefined;
}

export function Alert({
  variant = "info",
  title,
  children,
  action,
  role,
  className,
  ...rest
}: AlertProps) {
  const resolvedRole = role ?? getDefaultRole(variant);
  const classes = [styles.alert, styles[variant], className]
    .filter(Boolean)
    .join(" ");

  return (
    <div role={resolvedRole} className={classes} {...rest}>
      <AlertIcon variant={variant} />
      <div className={styles.content}>
        {title ? <strong className={styles.title}>{title}</strong> : null}
        <div className={styles.message}>{children}</div>
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
    </div>
  );
}
