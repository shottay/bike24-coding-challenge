"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CartAccessorySelection, CartBundle } from "@/domain/types";
import {
  CART_STORAGE_KEY,
  clearCartStorage,
  parseCartJson,
  readRawCartFromStorage,
  writeCartToStorage,
} from "@/lib/cartStorage";

export interface AddBundleInput {
  readonly bikeId: string;
  readonly accessories: readonly CartAccessorySelection[];
}

export interface CartContextValue {
  readonly bundles: readonly CartBundle[];
  readonly isHydrated: boolean;
  readonly bundleCount: number;
  readonly totalItemCount: number;
  readonly addBundle: (input: AddBundleInput) => string;
  readonly removeAccessory: (bundleId: string, accessoryId: string) => void;
  readonly removeBundle: (bundleId: string) => void;
  readonly clearCart: () => void;
}

const EMPTY_BUNDLES: readonly CartBundle[] = [];

type Listener = () => void;

const listeners = new Set<Listener>();
let cachedRaw: string | null | undefined = undefined;
let cachedBundles: readonly CartBundle[] = EMPTY_BUNDLES;
let memoryBundles: readonly CartBundle[] = EMPTY_BUNDLES;

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function handleStorageEvent(event: StorageEvent): void {
  if (event.key === null || event.key === CART_STORAGE_KEY) {
    cachedRaw = undefined;
    notifyListeners();
  }
}

function subscribeToCart(listener: Listener): () => void {
  const isFirst = listeners.size === 0;
  listeners.add(listener);

  if (isFirst && typeof window !== "undefined") {
    window.addEventListener("storage", handleStorageEvent);
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorageEvent);
    }
  };
}

function getClientBundlesSnapshot(): readonly CartBundle[] {
  const raw = readRawCartFromStorage();
  if (raw === undefined) {
    return memoryBundles;
  }

  if (raw === cachedRaw) {
    return cachedBundles;
  }

  cachedRaw = raw;
  const parsed = parseCartJson(raw);
  cachedBundles = parsed.length === 0 ? EMPTY_BUNDLES : parsed;
  memoryBundles = cachedBundles;
  return cachedBundles;
}

function getServerBundlesSnapshot(): readonly CartBundle[] {
  return EMPTY_BUNDLES;
}

function subscribeHydration(): () => void {
  return () => {};
}

function getClientHydratedSnapshot(): boolean {
  return true;
}

function getServerHydratedSnapshot(): boolean {
  return false;
}

function commitBundles(nextBundles: readonly CartBundle[]): void {
  const normalized = nextBundles.length === 0 ? EMPTY_BUNDLES : nextBundles;
  memoryBundles = normalized;

  if (normalized.length === 0) {
    const cleared = clearCartStorage();
    cachedRaw = cleared ? null : readRawCartFromStorage();
    cachedBundles = EMPTY_BUNDLES;
  } else {
    const serialized = JSON.stringify(normalized);
    const persisted = writeCartToStorage(normalized);
    cachedRaw = persisted ? serialized : readRawCartFromStorage();
    cachedBundles = normalized;
  }

  notifyListeners();
}

function generateBundleId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `bundle-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeAccessories(
  accessories: readonly CartAccessorySelection[],
): CartAccessorySelection[] {
  const merged = new Map<string, number>();

  for (const item of accessories) {
    if (
      item.accessoryId.trim().length === 0 ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      continue;
    }

    merged.set(
      item.accessoryId,
      (merged.get(item.accessoryId) ?? 0) + item.quantity,
    );
  }

  return Array.from(merged, ([accessoryId, quantity]) => ({
    accessoryId,
    quantity,
  }));
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { readonly children: ReactNode }) {
  const bundles = useSyncExternalStore(
    subscribeToCart,
    getClientBundlesSnapshot,
    getServerBundlesSnapshot,
  );
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    getClientHydratedSnapshot,
    getServerHydratedSnapshot,
  );

  const addBundle = useCallback((input: AddBundleInput): string => {
    const bundleId = generateBundleId();
    const nextBundle: CartBundle = {
      bundleId,
      bikeId: input.bikeId,
      accessories: normalizeAccessories(input.accessories),
    };

    const current = getClientBundlesSnapshot();
    commitBundles([...current, nextBundle]);
    return bundleId;
  }, []);

  const removeAccessory = useCallback(
    (bundleId: string, accessoryId: string): void => {
      const current = getClientBundlesSnapshot();
      const nextBundles = current.map((bundle) => {
        if (bundle.bundleId !== bundleId) {
          return bundle;
        }

        return {
          ...bundle,
          accessories: bundle.accessories.filter(
            (item) => item.accessoryId !== accessoryId,
          ),
        };
      });

      commitBundles(nextBundles);
    },
    [],
  );

  const removeBundle = useCallback((bundleId: string): void => {
    const current = getClientBundlesSnapshot();
    const nextBundles = current.filter(
      (bundle) => bundle.bundleId !== bundleId,
    );
    commitBundles(nextBundles);
  }, []);

  const clearCart = useCallback((): void => {
    commitBundles(EMPTY_BUNDLES);
  }, []);

  const value = useMemo<CartContextValue>(() => {
    let totalItemCount = 0;
    for (const bundle of bundles) {
      totalItemCount += 1;
      for (const accessory of bundle.accessories) {
        totalItemCount += accessory.quantity;
      }
    }

    return {
      bundles,
      isHydrated,
      bundleCount: bundles.length,
      totalItemCount,
      addBundle,
      removeAccessory,
      removeBundle,
      clearCart,
    };
  }, [bundles, isHydrated, addBundle, removeAccessory, removeBundle, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider.");
  }
  return context;
}
