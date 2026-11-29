import type { Bike, PriceSummary, PricedAccessorySelection } from "./types";

export const DEFAULT_CURRENCY = "EUR";
export const DEFAULT_LOCALE = "en-IE";

export function toCents(amount: number): number {
  void amount;
  throw new Error("Not implemented");
}

export function calculateUnitGrossCents(
  netPrice: number,
  taxRate: number,
): number {
  void netPrice;
  void taxRate;
  throw new Error("Not implemented");
}

export function calculateLineSummary(
  netPrice: number,
  taxRate: number,
  quantity: number,
): PriceSummary {
  void netPrice;
  void taxRate;
  void quantity;
  throw new Error("Not implemented");
}

export function calculateBundlePrice(
  bike: Bike,
  accessories: readonly PricedAccessorySelection[],
): PriceSummary {
  void bike;
  void accessories;
  throw new Error("Not implemented");
}

export function calculateCartPrice(
  bundles: readonly PriceSummary[],
): PriceSummary {
  void bundles;
  throw new Error("Not implemented");
}

export function formatCurrency(
  cents: number,
  locale: string = DEFAULT_LOCALE,
): string {
  void cents;
  void locale;
  throw new Error("Not implemented");
}
