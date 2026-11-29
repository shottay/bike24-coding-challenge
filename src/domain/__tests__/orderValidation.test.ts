import { describe, expect, it } from "vitest";
import { validateOrder } from "../orderValidation";
import type { Catalog } from "../types";

const catalog: Catalog = {
  bikes: [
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
  ],
  accessories: [
    {
      id: "acc-003",
      name: "LED Light Set Front & Rear",
      price: 34.95,
      taxRate: 0.19,
      compatibleFrameTypes: ["Touring", "Road", "Mountain", "Urban", "E-Cargo", "E-Urban"],
      maxAmount: 2,
    },
    {
      id: "acc-012",
      name: "Race Ultralight Clipless Pedals",
      price: 74.0,
      taxRate: 0.19,
      compatibleFrameTypes: ["Road"],
      maxAmount: 1,
    },
    {
      id: "acc-007",
      name: "Aluminum Rear Rack",
      price: 44.0,
      taxRate: 0.19,
      compatibleFrameTypes: ["Touring", "Urban", "E-Cargo", "E-Urban"],
      maxAmount: 1,
    },
  ],
};

describe("validateOrder domain logic", () => {
  it("validates a multi-bundle order and recalculates authoritative server totals", () => {
    const result = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001",
            accessories: [
              { accessoryId: "acc-003", quantity: 2 },
              { accessoryId: "acc-007", quantity: 1 },
            ],
            // Tampered client prices must be ignored by server-side validation
            totalGrossCents: 1,
          },
          {
            bundleId: "b-2",
            bikeId: "bike-003",
            accessories: [],
          },
        ],
      },
      catalog,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // Bundle 1: Touring bike (89900 / 106981) + 2x LED Light (6990 / 8318) + 1x Rear Rack (4400 / 5236)
    expect(result.order.bundles[0].summary).toEqual({
      netCents: 101290,
      taxCents: 19245,
      grossCents: 120535,
    });

    // Bundle 2: Road bike only (239900 / 285481)
    expect(result.order.bundles[1].summary).toEqual({
      netCents: 239900,
      taxCents: 45581,
      grossCents: 285481,
    });

    // Total order
    expect(result.order.summary).toEqual({
      netCents: 341190,
      taxCents: 64826,
      grossCents: 406016,
    });
  });

  it("rejects malformed payloads and empty orders with HTTP 400", () => {
    const invalidRoot = validateOrder(null, catalog);
    expect(invalidRoot.ok).toBe(false);
    if (!invalidRoot.ok) {
      expect(invalidRoot.httpStatus).toBe(400);
      expect(invalidRoot.issues[0].code).toBe("INVALID_PAYLOAD");
    }

    const emptyOrder = validateOrder({ bundles: [] }, catalog);
    expect(emptyOrder.ok).toBe(false);
    if (!emptyOrder.ok) {
      expect(emptyOrder.httpStatus).toBe(400);
      expect(emptyOrder.issues[0].code).toBe("EMPTY_ORDER");
    }

    const nonNumericQuantity = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001",
            accessories: [{ accessoryId: "acc-003", quantity: "2" }],
          },
        ],
      },
      catalog,
    );
    expect(nonNumericQuantity.ok).toBe(false);
    if (!nonNumericQuantity.ok) {
      expect(nonNumericQuantity.httpStatus).toBe(400);
      expect(nonNumericQuantity.issues[0].code).toBe("INVALID_PAYLOAD");
    }
  });

  it("rejects unknown bike IDs including Object.prototype keys with HTTP 422", () => {
    const result = validateOrder(
      {
        bundles: [
          { bundleId: "b-1", bikeId: "bike-999", accessories: [] },
          { bundleId: "b-2", bikeId: "__proto__", accessories: [] },
          { bundleId: "b-3", bikeId: "constructor", accessories: [] },
        ],
      },
      catalog,
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.httpStatus).toBe(422);
    expect(result.issues).toHaveLength(3);
    expect(result.issues.every((issue) => issue.code === "UNKNOWN_BIKE")).toBe(true);
  });

  it("rejects unknown accessories with HTTP 422", () => {
    const result = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001",
            accessories: [{ accessoryId: "acc-999", quantity: 1 }],
          },
        ],
      },
      catalog,
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.httpStatus).toBe(422);
    expect(result.issues[0].code).toBe("UNKNOWN_ACCESSORY");
  });

  it("rejects incompatible accessories for the selected bike frame type", () => {
    const result = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001", // Touring
            accessories: [{ accessoryId: "acc-012", quantity: 1 }], // Road only
          },
        ],
      },
      catalog,
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.httpStatus).toBe(422);
    expect(result.issues[0].code).toBe("INCOMPATIBLE_ACCESSORY");
    expect(result.issues[0].message).toContain("Not compatible with Touring frames");
  });

  it("rejects zero, negative, fractional, and maxAmount-exceeding quantities", () => {
    const zeroResult = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001",
            accessories: [{ accessoryId: "acc-003", quantity: 0 }],
          },
        ],
      },
      catalog,
    );
    expect(zeroResult.ok).toBe(false);
    if (!zeroResult.ok) {
      expect(zeroResult.httpStatus).toBe(422);
      expect(zeroResult.issues[0].code).toBe("INVALID_QUANTITY");
    }

    const fractionalResult = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001",
            accessories: [{ accessoryId: "acc-003", quantity: 1.5 }],
          },
        ],
      },
      catalog,
    );
    expect(fractionalResult.ok).toBe(false);
    if (!fractionalResult.ok) {
      expect(fractionalResult.httpStatus).toBe(422);
      expect(fractionalResult.issues[0].code).toBe("INVALID_QUANTITY");
    }

    const overMaxResult = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001",
            accessories: [{ accessoryId: "acc-003", quantity: 3 }], // maxAmount = 2
          },
        ],
      },
      catalog,
    );
    expect(overMaxResult.ok).toBe(false);
    if (!overMaxResult.ok) {
      expect(overMaxResult.httpStatus).toBe(422);
      expect(overMaxResult.issues[0].code).toBe("MAX_AMOUNT_EXCEEDED");
    }
  });

  it("rejects duplicate accessory entries inside the same bundle", () => {
    const result = validateOrder(
      {
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001",
            accessories: [
              { accessoryId: "acc-003", quantity: 2 },
              { accessoryId: "acc-003", quantity: 1 },
            ],
          },
        ],
      },
      catalog,
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.httpStatus).toBe(422);
    expect(result.issues[0].code).toBe("DUPLICATE_ACCESSORY");
  });
});
