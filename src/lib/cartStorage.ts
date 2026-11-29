import type { CartAccessorySelection, CartBundle } from "@/domain/types";

export const CART_STORAGE_KEY = "bike24_cart_v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidAccessorySelection(
  value: unknown,
): value is CartAccessorySelection {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.accessoryId === "string" &&
    value.accessoryId.trim().length > 0 &&
    typeof value.quantity === "number" &&
    Number.isSafeInteger(value.quantity) &&
    value.quantity > 0
  );
}

function isValidCartBundle(value: unknown): value is CartBundle {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.bundleId === "string" &&
    value.bundleId.trim().length > 0 &&
    typeof value.bikeId === "string" &&
    value.bikeId.trim().length > 0 &&
    Array.isArray(value.accessories) &&
    value.accessories.every(isValidAccessorySelection)
  );
}

export function getBrowserStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function parseCartJson(raw: string | null): CartBundle[] {
  if (!raw) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(isValidCartBundle).map((bundle) => ({
    bundleId: bundle.bundleId,
    bikeId: bundle.bikeId,
    accessories: bundle.accessories.map((item) => ({
      accessoryId: item.accessoryId,
      quantity: item.quantity,
    })),
  }));
}

export function readRawCartFromStorage(storage?: Storage | null): string | null | undefined {
  const target = storage === undefined ? getBrowserStorage() : storage;
  if (!target) {
    return undefined;
  }

  try {
    return target.getItem(CART_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

export function readCartFromStorage(storage?: Storage | null): CartBundle[] {
  const raw = readRawCartFromStorage(storage);
  if (raw === undefined) {
    return [];
  }

  return parseCartJson(raw);
}

export function writeCartToStorage(
  bundles: readonly CartBundle[],
  storage?: Storage | null,
): boolean {
  const target = storage === undefined ? getBrowserStorage() : storage;
  if (!target) {
    return false;
  }

  try {
    target.setItem(CART_STORAGE_KEY, JSON.stringify(bundles));
    return true;
  } catch {
    return false;
  }
}

export function clearCartStorage(storage?: Storage | null): boolean {
  const target = storage === undefined ? getBrowserStorage() : storage;
  if (!target) {
    return false;
  }

  try {
    target.removeItem(CART_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
