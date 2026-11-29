import { describe, expect, it } from "vitest";
import type { CartBundle } from "@/domain/types";
import {
  CART_STORAGE_KEY,
  clearCartStorage,
  parseCartJson,
  readCartFromStorage,
  writeCartToStorage,
} from "@/lib/cartStorage";

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("cartStorage", () => {
  it("writes, reads, and clears valid cart bundles", () => {
    const storage = createMemoryStorage();
    const bundles: CartBundle[] = [
      {
        bundleId: "bundle-1",
        bikeId: "bike-001",
        accessories: [{ accessoryId: "acc-001", quantity: 2 }],
      },
    ];

    expect(writeCartToStorage(bundles, storage)).toBe(true);
    expect(readCartFromStorage(storage)).toEqual(bundles);

    expect(clearCartStorage(storage)).toBe(true);
    expect(storage.getItem(CART_STORAGE_KEY)).toBeNull();
    expect(readCartFromStorage(storage)).toEqual([]);
  });

  it("returns an empty array for corrupted or non-array JSON", () => {
    expect(parseCartJson("{not-valid-json")).toEqual([]);
    expect(parseCartJson(JSON.stringify({ bikeId: "bike-001" }))).toEqual([]);
    expect(parseCartJson(null)).toEqual([]);
  });

  it("filters malformed entries and strips unexpected fields like tampered prices", () => {
    const raw = JSON.stringify([
      {
        bundleId: "bundle-valid",
        bikeId: "bike-001",
        price: 1,
        accessories: [{ accessoryId: "acc-003", quantity: 2, price: 0.01 }],
      },
      {
        bundleId: "",
        bikeId: "bike-002",
        accessories: [],
      },
      {
        bundleId: "bundle-bad-qty",
        bikeId: "bike-003",
        accessories: [{ accessoryId: "acc-001", quantity: 0 }],
      },
      {
        bundleId: "bundle-float-qty",
        bikeId: "bike-004",
        accessories: [{ accessoryId: "acc-001", quantity: 1.5 }],
      },
    ]);

    expect(parseCartJson(raw)).toEqual([
      {
        bundleId: "bundle-valid",
        bikeId: "bike-001",
        accessories: [{ accessoryId: "acc-003", quantity: 2 }],
      },
    ]);
  });

  it("handles null or throwing storage gracefully", () => {
    const throwingStorage: Storage = {
      length: 0,
      clear: () => {
        throw new Error("denied");
      },
      getItem: () => {
        throw new Error("denied");
      },
      key: () => null,
      removeItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota exceeded");
      },
    };

    expect(readCartFromStorage(null)).toEqual([]);
    expect(readCartFromStorage(throwingStorage)).toEqual([]);
    expect(writeCartToStorage([], throwingStorage)).toBe(false);
    expect(clearCartStorage(throwingStorage)).toBe(false);
  });
});
