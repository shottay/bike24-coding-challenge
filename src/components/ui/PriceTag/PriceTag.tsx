import type { HTMLAttributes } from "react";
import { DEFAULT_LOCALE, formatCurrency } from "@/domain/pricing";
import styles from "./PriceTag.module.css";

export type PriceTagSize = "sm" | "md" | "lg";
export type PriceTagAlign = "start" | "end";

export interface PriceTagProps extends HTMLAttributes<HTMLDivElement> {
  /** Gross price in integer cents (e.g. 106981 -> €1,069.81). */
  readonly grossCents: number;
  /** Optional net price in integer cents shown as secondary breakdown. */
  readonly netCents?: number;
  /** Optional tax rate decimal (e.g. 0.19 -> "incl. 19% VAT"). */
  readonly taxRate?: number;
  /** Whether to show the VAT note. Defaults to true. */
  readonly showTaxNote?: boolean;
  /** Optional caption above the price (e.g. "Bundle total"). */
  readonly label?: string;
  /** Optional suffix beside the amount (e.g. "/ unit"). */
  readonly unitSuffix?: string;
  readonly locale?: string;
  readonly size?: PriceTagSize;
  readonly align?: PriceTagAlign;
}

function formatVatNote(taxRate?: number): string {
  if (taxRate !== undefined && Number.isFinite(taxRate)) {
    const percentage = Math.round(taxRate * 100);
    return `incl. ${percentage}% VAT`;
  }
  return "incl. VAT";
}

export function PriceTag({
  grossCents,
  netCents,
  taxRate,
  showTaxNote = true,
  label,
  unitSuffix,
  locale = DEFAULT_LOCALE,
  size = "md",
  align = "start",
  className,
  ...rest
}: PriceTagProps) {
  const classes = [styles.priceTag, styles[size], styles[align], className]
    .filter(Boolean)
    .join(" ");

  const hasMeta = showTaxNote || netCents !== undefined;

  return (
    <div className={classes} {...rest}>
      {label ? <span className={styles.label}>{label}</span> : null}
      <div className={styles.amountRow}>
        <strong className={styles.amount}>
          {formatCurrency(grossCents, locale)}
        </strong>
        {unitSuffix ? (
          <span className={styles.unitSuffix}>{unitSuffix}</span>
        ) : null}
      </div>
      {hasMeta ? (
        <div className={styles.meta}>
          {showTaxNote ? <span>{formatVatNote(taxRate)}</span> : null}
          {netCents !== undefined ? (
            <span>Net {formatCurrency(netCents, locale)}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
