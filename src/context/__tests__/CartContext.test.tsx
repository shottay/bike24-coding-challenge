import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "@/components/layout/Header";
import { CartProvider, useCart } from "@/context/CartContext";
import { CART_STORAGE_KEY } from "@/lib/cartStorage";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

function CartHarness() {
  const {
    bundles,
    isHydrated,
    bundleCount,
    totalItemCount,
    addBundle,
    removeAccessory,
    removeBundle,
    clearCart,
  } = useCart();

  return (
    <div>
      <p data-testid="hydrated">{String(isHydrated)}</p>
      <p data-testid="bundle-count">{bundleCount}</p>
      <p data-testid="item-count">{totalItemCount}</p>
      <button
        type="button"
        onClick={() =>
          addBundle({
            bikeId: "bike-001",
            accessories: [
              { accessoryId: "acc-001", quantity: 2 },
              { accessoryId: "acc-003", quantity: 1 },
              { accessoryId: "acc-005", quantity: 0 },
            ],
          })
        }
      >
        Add sample bundle
      </button>
      {bundles.map((bundle) => (
        <div key={bundle.bundleId} data-testid={`bundle-${bundle.bikeId}`}>
          <button
            type="button"
            onClick={() => removeAccessory(bundle.bundleId, "acc-001")}
          >
            Remove helmet
          </button>
          <button
            type="button"
            onClick={() => removeBundle(bundle.bundleId)}
          >
            Remove bike bundle
          </button>
        </div>
      ))}
      <button type="button" onClick={clearCart}>
        Clear cart
      </button>
    </div>
  );
}

describe("CartContext & Header", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockPathname = "/";
  });

  it("persists bundles to localStorage, updates Header live badge, and handles removals", () => {
    render(
      <CartProvider>
        <Header />
        <CartHarness />
      </CartProvider>,
    );

    expect(screen.getByTestId("hydrated")).toHaveTextContent("true");
    expect(screen.getByTestId("bundle-count")).toHaveTextContent("0");
    expect(
      screen.getByRole("link", { name: "BIKE24 Bundle Configurator" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Catalog" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Cart 0 items" })).not.toHaveAttribute(
      "aria-current",
    );

    fireEvent.click(screen.getByRole("button", { name: "Add sample bundle" }));

    expect(screen.getByTestId("bundle-count")).toHaveTextContent("1");
    expect(screen.getByTestId("item-count")).toHaveTextContent("4");
    expect(screen.getByRole("link", { name: "Cart 4 items" })).toBeInTheDocument();

    const persisted = JSON.parse(
      window.localStorage.getItem(CART_STORAGE_KEY) ?? "[]",
    );
    expect(persisted).toHaveLength(1);
    expect(persisted[0].bikeId).toBe("bike-001");
    expect(persisted[0].accessories).toEqual([
      { accessoryId: "acc-001", quantity: 2 },
      { accessoryId: "acc-003", quantity: 1 },
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Remove helmet" }));
    expect(screen.getByTestId("bundle-count")).toHaveTextContent("1");
    expect(screen.getByTestId("item-count")).toHaveTextContent("2");

    fireEvent.click(screen.getByRole("button", { name: "Remove bike bundle" }));
    expect(screen.getByTestId("bundle-count")).toHaveTextContent("0");
    expect(screen.getByTestId("item-count")).toHaveTextContent("0");
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("hydrates existing bundles from localStorage and syncs cross-tab storage updates", () => {
    mockPathname = "/cart";
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify([
        {
          bundleId: "persisted-1",
          bikeId: "bike-003",
          accessories: [{ accessoryId: "acc-011", quantity: 1 }],
        },
      ]),
    );

    render(
      <CartProvider>
        <Header />
        <CartHarness />
      </CartProvider>,
    );

    expect(screen.getByTestId("bundle-count")).toHaveTextContent("1");
    expect(screen.getByTestId("item-count")).toHaveTextContent("2");
    expect(
      screen.getByRole("link", { name: "Cart 2 items" }),
    ).toHaveAttribute("aria-current", "page");

    act(() => {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: CART_STORAGE_KEY,
          newValue: null,
        }),
      );
    });

    expect(screen.getByTestId("bundle-count")).toHaveTextContent("0");
    expect(screen.getByTestId("item-count")).toHaveTextContent("0");
  });

  it("clears all bundles and removes storage key on clearCart", () => {
    render(
      <CartProvider>
        <CartHarness />
      </CartProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add sample bundle" }));
    fireEvent.click(screen.getByRole("button", { name: "Add sample bundle" }));
    expect(screen.getByTestId("bundle-count")).toHaveTextContent("2");

    fireEvent.click(screen.getByRole("button", { name: "Clear cart" }));
    expect(screen.getByTestId("bundle-count")).toHaveTextContent("0");
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });
});
