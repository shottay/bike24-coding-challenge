import type { Bike, PriceSummary, PricedAccessorySelection } from "./types";

export const DEFAULT_CURRENCY = "EUR";
export const DEFAULT_LOCALE = "en-IE";

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function getCurrencyFormatter(locale: string): Intl.NumberFormat {
  let formatter = currencyFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: DEFAULT_CURRENCY,
    });
    currencyFormatters.set(locale, formatter);
  }
  return formatter;
}

export function toCents(amount: number): number {
  const cents = Math.round((amount + Number.EPSILON) * 100);
  return Object.is(cents, -0) ? 0 : cents;
}

export function calculateUnitGrossCents(
  netPrice: number,
  taxRate: number,
): number {
  return toCents(netPrice * (1 + taxRate));
}

export function calculateLineSummary(
  netPrice: number,
  taxRate: number,
  quantity: number,
): PriceSummary {
  if (quantity <= 0) {
    return { netCents: 0, taxCents: 0, grossCents: 0 };
  }

  const unitNetCents = toCents(netPrice);
  const unitGrossCents = calculateUnitGrossCents(netPrice, taxRate);
  const netCents = unitNetCents * quantity;
  const grossCents = unitGrossCents * quantity;

  return {
    netCents,
    taxCents: grossCents - netCents,
    grossCents,
  };
}

export function calculateBundlePrice(
  bike: Bike,
  accessories: readonly PricedAccessorySelection[],
): PriceSummary {
  const bikeLine = calculateLineSummary(bike.price, bike.taxRate, 1);
  let netCents = bikeLine.netCents;
  let grossCents = bikeLine.grossCents;

  for (const { accessory, quantity } of accessories) {
    if (quantity <= 0) {
      continue;
    }
    const line = calculateLineSummary(
      accessory.price,
      accessory.taxRate,
      quantity,
    );
    netCents += line.netCents;
    grossCents += line.grossCents;
  }

  return {
    netCents,
    taxCents: grossCents - netCents,
    grossCents,
  };
}

export function calculateCartPrice(
  bundles: readonly PriceSummary[],
): PriceSummary {
  let netCents = 0;
  let grossCents = 0;

  for (const bundle of bundles) {
    netCents += bundle.netCents;
    grossCents += bundle.grossCents;
  }

  return {
    netCents,
    taxCents: grossCents - netCents,
    grossCents,
  };
}

export function formatCurrency(
  cents: number,
  locale: string = DEFAULT_LOCALE,
): string {
  return getCurrencyFormatter(locale).format(cents / 100);
}
