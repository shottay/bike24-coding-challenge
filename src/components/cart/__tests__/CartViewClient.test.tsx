import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CartViewClient } from "@/components/cart/CartViewClient";
import { CartProvider } from "@/context/CartContext";
import type {
  OrderCreatedResponse,
  OrderErrorResponse,
} from "@/domain/orderValidation";
import type { Accessory, Bike, CartBundle } from "@/domain/types";
import { CART_STORAGE_KEY } from "@/lib/cartStorage";

const SAMPLE_BIKES: readonly Bike[] = [
  {
    id: "bike-001",
    name: "Touring Voyager 5.0",
    frameType: "Touring",
    price: 899.0,
    taxRate: 0.19,
  },
  {
    id: "bike-003",
    name: "Speedline Carbon Race",
    frameType: "Road",
    price: 2399.0,
    taxRate: 0.19,
  },
];

const SAMPLE_ACCESSORIES: readonly Accessory[] = [
  {
    id: "acc-003",
    name: "LED Light Set Front & Rear",
    price: 34.95,
    taxRate: 0.19,
    compatibleFrameTypes: [
      "Touring",
      "Road",
      "Mountain",
      "Urban",
      "E-Cargo",
      "E-Urban",
    ],
    maxAmount: 2,
  },
  {
    id: "acc-007",
    name: "Aluminum Rear Rack",
    price: 44.0,
    taxRate: 0.19,
    compatibleFrameTypes: ["Touring", "Urban", "E-Cargo", "E-Urban"],
    maxAmount: 1,
  },
];

function seedCart(bundles: readonly CartBundle[]): void {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(bundles));
}

function renderCart() {
  return render(
    <CartProvider>
      <CartViewClient bikes={SAMPLE_BIKES} accessories={SAMPLE_ACCESSORIES} />
    </CartProvider>,
  );
}

describe("CartViewClient", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.title = "Shopping Cart | BIKE24 Configurator";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders an empty cart state with a link back to the bike catalog", () => {
    renderCart();

    expect(
      screen.getByRole("heading", { level: 2, name: "Your cart is empty" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Browse bike catalog" }),
    ).toHaveAttribute("href", "/");
  });

  it("displays catalog-enriched totals and supports removing single accessories, bundles, and clearing the cart", async () => {
    const user = userEvent.setup();
    seedCart([
      {
        bundleId: "bundle-1",
        bikeId: "bike-001",
        accessories: [
          { accessoryId: "acc-003", quantity: 2 },
          { accessoryId: "acc-007", quantity: 1 },
        ],
      },
      {
        bundleId: "bundle-2",
        bikeId: "bike-003",
        accessories: [],
      },
    ]);

    renderCart();

    const summary = screen.getByRole("complementary", {
      name: "Order summary",
    });
    expect(within(summary).getByText("€4,060.16")).toBeInTheDocument();
    expect(within(summary).getByText("€3,411.90")).toBeInTheDocument();
    expect(within(summary).getByText("€648.26")).toBeInTheDocument();

    // Remove a single accessory from bundle 1 (2x LED Light Set = €83.18)
    await user.click(
      screen.getByRole("button", {
        name: "Remove LED Light Set Front & Rear from Touring Voyager 5.0 (bundle 1)",
      }),
    );

    expect(
      screen.queryByText(/LED Light Set Front & Rear/),
    ).not.toBeInTheDocument();
    expect(screen.getByText("1 × Aluminum Rear Rack")).toBeInTheDocument();
    expect(within(summary).getByText("€3,976.98")).toBeInTheDocument();

    // Remove bundle 1 completely (bike + remaining Rear Rack)
    await user.click(
      screen.getByRole("button", {
        name: "Remove bundle Touring Voyager 5.0 (bundle 1)",
      }),
    );

    expect(screen.queryByText("Touring Voyager 5.0")).not.toBeInTheDocument();
    expect(screen.queryByText(/Aluminum Rear Rack/)).not.toBeInTheDocument();
    expect(screen.getByText("Speedline Carbon Race")).toBeInTheDocument();
    expect(within(summary).getByText("€2,854.81")).toBeInTheDocument();

    // Clear the remaining cart
    await user.click(screen.getByRole("button", { name: "Clear cart" }));

    expect(
      screen.getByRole("heading", { level: 2, name: "Your cart is empty" }),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("submits the order with loading state, prevents duplicate requests, shows confirmation, and clears cart on 201", async () => {
    const user = userEvent.setup();
    seedCart([
      {
        bundleId: "bundle-1",
        bikeId: "bike-001",
        accessories: [
          { accessoryId: "acc-003", quantity: 2 },
          { accessoryId: "acc-007", quantity: 1 },
        ],
      },
    ]);

    const { promise, resolve } = Promise.withResolvers<Response>();
    const fetchMock = vi.fn().mockReturnValue(promise);
    vi.stubGlobal("fetch", fetchMock);

    renderCart();

    const placeOrderButton = screen.getByRole("button", {
      name: "Place order",
    });
    await user.click(placeOrderButton);

    const loadingButton = screen.getByRole("button", {
      name: "Placing order...",
    });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute("aria-busy", "true");

    // Attempt double click while submitting
    await user.click(loadingButton);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [requestUrl, requestInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(requestUrl).toBe("/api/orders");
    expect(requestInit.method).toBe("POST");
    expect(JSON.parse(requestInit.body as string)).toEqual({
      bundles: [
        {
          bundleId: "bundle-1",
          bikeId: "bike-001",
          accessories: [
            { accessoryId: "acc-003", quantity: 2 },
            { accessoryId: "acc-007", quantity: 1 },
          ],
        },
      ],
    });

    const createdPayload: OrderCreatedResponse = {
      orderId: "ORD-11111111-2222-4333-8444-555555555555",
      createdAt: "2026-11-29T12:35:00.000Z",
      bundles: [
        {
          bundleId: "bundle-1",
          bikeId: "bike-001",
          bikeName: "Touring Voyager 5.0",
          frameType: "Touring",
          bikeUnitGrossCents: 106981,
          accessories: [
            {
              accessoryId: "acc-003",
              name: "LED Light Set Front & Rear",
              quantity: 2,
              unitGrossCents: 4159,
              lineSummary: { netCents: 6990, taxCents: 1328, grossCents: 8318 },
            },
            {
              accessoryId: "acc-007",
              name: "Aluminum Rear Rack",
              quantity: 1,
              unitGrossCents: 5236,
              lineSummary: { netCents: 4400, taxCents: 836, grossCents: 5236 },
            },
          ],
          summary: { netCents: 101290, taxCents: 19245, grossCents: 120535 },
        },
      ],
      totalNetCents: 101290,
      totalTaxCents: 19245,
      totalGrossCents: 120535,
    };

    resolve(
      new Response(JSON.stringify(createdPayload), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const confirmationHeading = await screen.findByRole("heading", {
      level: 2,
      name: "Order confirmed",
    });
    expect(confirmationHeading).toHaveFocus();
    expect(document.title).toBe("Order Confirmed | BIKE24 Configurator");
    expect(
      screen.getAllByText("ORD-11111111-2222-4333-8444-555555555555").length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("€1,205.35").length).toBeGreaterThan(0);
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();
  });

  it("displays server validation errors without clearing the cart and clears stale errors on cart edits", async () => {
    const user = userEvent.setup();
    seedCart([
      {
        bundleId: "bundle-1",
        bikeId: "bike-001",
        accessories: [{ accessoryId: "acc-003", quantity: 2 }],
      },
    ]);

    const errorPayload: OrderErrorResponse = {
      error: "Order validation failed.",
      issues: [
        {
          code: "MAX_AMOUNT_EXCEEDED",
          message:
            'Quantity 3 for "LED Light Set Front & Rear" exceeds maximum allowed amount (2).',
        },
        {
          code: "INCOMPATIBLE_ACCESSORY",
          message:
            '"Race Ultralight Clipless Pedals": Not compatible with Touring frames (fits: Road).',
        },
      ],
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(errorPayload), {
          status: 422,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    renderCart();

    await user.click(screen.getByRole("button", { name: "Place order" }));

    const alert = await screen.findByRole("alert");
    expect(
      within(alert).getByText("Order validation failed."),
    ).toBeInTheDocument();
    expect(
      within(alert).getByText(/exceeds maximum allowed amount/),
    ).toBeInTheDocument();
    expect(
      within(alert).getByText(/Not compatible with Touring frames/),
    ).toBeInTheDocument();

    // Cart must remain intact for correction/retry
    expect(screen.getByText("Touring Voyager 5.0")).toBeInTheDocument();
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();
    expect(screen.getByRole("button", { name: "Place order" })).toBeEnabled();

    // Mutating the cart clears stale error messages
    await user.click(
      screen.getByRole("button", {
        name: "Remove LED Light Set Front & Rear from Touring Voyager 5.0 (bundle 1)",
      }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it("handles network and timeout failures gracefully without losing cart items", async () => {
    const user = userEvent.setup();
    seedCart([
      {
        bundleId: "bundle-1",
        bikeId: "bike-001",
        accessories: [],
      },
    ]);

    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockRejectedValueOnce(
        new DOMException("The operation timed out.", "TimeoutError"),
      );
    vi.stubGlobal("fetch", fetchMock);

    renderCart();

    await user.click(screen.getByRole("button", { name: "Place order" }));
    const networkAlert = await screen.findByRole("alert");
    expect(within(networkAlert).getByText("Network error.")).toBeInTheDocument();
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Place order" }));
    const timeoutAlert = await screen.findByRole("alert");
    expect(
      within(timeoutAlert).getByText("Order request timed out."),
    ).toBeInTheDocument();
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).not.toBeNull();
  });

  it("renders stale or removed catalog items gracefully so users can remove them", () => {
    seedCart([
      {
        bundleId: "bundle-stale",
        bikeId: "bike-removed",
        accessories: [{ accessoryId: "acc-removed", quantity: 1 }],
      },
    ]);

    renderCart();

    expect(
      screen.getByText("Unavailable bike (bike-removed)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Unavailable accessory \(acc-removed\)/),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Bike no longer in catalog",
    );
    expect(
      screen.getByRole("button", {
        name: "Remove bundle unavailable bike bike-removed (bundle 1)",
      }),
    ).toBeInTheDocument();
  });
});
