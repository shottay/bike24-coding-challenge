// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  OrderCreatedResponse,
  OrderErrorResponse,
} from "@/domain/orderValidation";
import * as catalogModule from "@/lib/catalog";
import { POST } from "../route";

vi.mock("@/lib/catalog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/catalog")>();
  return {
    ...actual,
    getCatalog: vi.fn(actual.getCatalog),
  };
});

function createJsonRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function expectSecurityHeaders(response: Response): void {
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("cross-origin-resource-policy")).toBe(
    "same-origin",
  );
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
}

describe("POST /api/orders route handler", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates a multi-bundle order against real catalog data, recalculates totals, and returns 201", async () => {
    const payload = {
      bundles: [
        {
          bundleId: "bundle-1",
          bikeId: "bike-001", // Touring Voyager 5.0 (899.00 net / 1069.81 gross)
          accessories: [
            { accessoryId: "acc-003", quantity: 2 }, // LED Light Set (34.95 net / 41.59 gross each)
            { accessoryId: "acc-007", quantity: 1 }, // Aluminum Rear Rack (44.00 net / 52.36 gross)
          ],
          // Client-supplied prices must be ignored by server-side validation
          totalGrossCents: 1,
        },
        {
          bundleId: "bundle-2",
          bikeId: "bike-003", // Speedline Carbon Race (2399.00 net / 2854.81 gross)
          accessories: [],
        },
      ],
    };

    const response = await POST(createJsonRequest(payload));
    expect(response.status).toBe(201);
    expectSecurityHeaders(response);

    const body = (await response.json()) as OrderCreatedResponse;
    expect(body.orderId).toMatch(
      /^ORD-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(body.createdAt.endsWith("Z")).toBe(true);
    expect(Number.isNaN(Date.parse(body.createdAt))).toBe(false);
    expect(body.bundles).toHaveLength(2);
    expect(body.bundles[0].bikeName).toBe("Touring Voyager 5.0");
    expect(body.bundles[0].summary).toEqual({
      netCents: 101290,
      taxCents: 19245,
      grossCents: 120535,
    });
    expect(body.bundles[1].bikeName).toBe("Speedline Carbon Race");
    expect(body.bundles[1].summary).toEqual({
      netCents: 239900,
      taxCents: 45581,
      grossCents: 285481,
    });
    expect(body.totalNetCents).toBe(341190);
    expect(body.totalTaxCents).toBe(64826);
    expect(body.totalGrossCents).toBe(406016);

    const secondResponse = await POST(createJsonRequest(payload));
    const secondBody = (await secondResponse.json()) as OrderCreatedResponse;
    expect(secondBody.orderId).not.toBe(body.orderId);
  });

  it("returns 400 for malformed JSON and empty request bodies", async () => {
    const malformedRequest = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{ invalid json",
    });

    const malformedResponse = await POST(malformedRequest);
    expect(malformedResponse.status).toBe(400);
    expectSecurityHeaders(malformedResponse);

    const malformedBody =
      (await malformedResponse.json()) as OrderErrorResponse;
    expect(malformedBody.error).toBe("Invalid JSON payload.");
    expect(malformedBody.issues).toEqual([
      {
        code: "INVALID_JSON",
        message: "Request body must contain valid JSON.",
      },
    ]);

    const emptyBodyRequest = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });

    const emptyResponse = await POST(emptyBodyRequest);
    expect(emptyResponse.status).toBe(400);
    const emptyBody = (await emptyResponse.json()) as OrderErrorResponse;
    expect(emptyBody.issues[0].code).toBe("INVALID_JSON");
  });

  it("returns 400 for structurally invalid payloads and empty carts", async () => {
    const missingBundlesResponse = await POST(createJsonRequest({}));
    expect(missingBundlesResponse.status).toBe(400);
    expectSecurityHeaders(missingBundlesResponse);

    const missingBundlesBody =
      (await missingBundlesResponse.json()) as OrderErrorResponse;
    expect(missingBundlesBody.error).toBe("Invalid order payload.");
    expect(missingBundlesBody.issues[0].code).toBe("INVALID_PAYLOAD");

    const emptyCartResponse = await POST(createJsonRequest({ bundles: [] }));
    expect(emptyCartResponse.status).toBe(400);

    const emptyCartBody =
      (await emptyCartResponse.json()) as OrderErrorResponse;
    expect(emptyCartBody.error).toBe("Order cannot be empty.");
    expect(emptyCartBody.issues[0].code).toBe("EMPTY_ORDER");
  });

  it("returns 422 for unknown catalog items, incompatible accessories, exceeded maxAmount, and duplicates", async () => {
    const unknownBikeResponse = await POST(
      createJsonRequest({
        bundles: [
          { bundleId: "b-1", bikeId: "bike-999", accessories: [] },
        ],
      }),
    );
    expect(unknownBikeResponse.status).toBe(422);
    expectSecurityHeaders(unknownBikeResponse);
    const unknownBikeBody =
      (await unknownBikeResponse.json()) as OrderErrorResponse;
    expect(unknownBikeBody.error).toBe("Order validation failed.");
    expect(unknownBikeBody.issues[0].code).toBe("UNKNOWN_BIKE");

    const incompatibleResponse = await POST(
      createJsonRequest({
        bundles: [
          {
            bundleId: "b-1",
            bikeId: "bike-001", // Touring
            accessories: [
              { accessoryId: "acc-012", quantity: 1 }, // Road only
              { accessoryId: "acc-003", quantity: 3 }, // maxAmount is 2
              { accessoryId: "acc-003", quantity: 1 }, // duplicate
              { accessoryId: "acc-999", quantity: 1 }, // unknown
            ],
          },
        ],
      }),
    );
    expect(incompatibleResponse.status).toBe(422);
    const incompatibleBody =
      (await incompatibleResponse.json()) as OrderErrorResponse;
    expect(incompatibleBody.error).toBe("Order validation failed.");
    expect(incompatibleBody.issues.map((issue) => issue.code)).toEqual([
      "INCOMPATIBLE_ACCESSORY",
      "MAX_AMOUNT_EXCEEDED",
      "DUPLICATE_ACCESSORY",
      "UNKNOWN_ACCESSORY",
    ]);
  });

  it("logs internal catalog errors server-side and returns a sanitized 500 response", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const internalCause = new Error(
      "ENOENT: no such file or directory, open 'C:\\secret\\data\\bikes.json'",
    );
    vi.mocked(catalogModule.getCatalog).mockRejectedValueOnce(
      new catalogModule.CatalogLoadError("Failed to read bikes catalog data.", {
        cause: internalCause,
      }),
    );

    const response = await POST(
      createJsonRequest({
        bundles: [{ bundleId: "b-1", bikeId: "bike-001", accessories: [] }],
      }),
    );

    expect(response.status).toBe(500);
    expectSecurityHeaders(response);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);

    const rawBody = await response.text();
    expect(rawBody).not.toContain("ENOENT");
    expect(rawBody).not.toContain("secret");

    const parsed = JSON.parse(rawBody) as OrderErrorResponse;
    expect(parsed.error).toBe(
      "Unable to process order right now. Please try again later.",
    );
    expect(parsed.issues).toEqual([
      {
        code: "INTERNAL_ERROR",
        message: "Product catalog is temporarily unavailable.",
      },
    ]);
  });
});
