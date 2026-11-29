import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CatalogLoadError,
  getAccessories,
  getBikeById,
  getBikes,
  getCatalog,
} from "../catalog";

describe("server-side catalog loader", () => {
  it("loads all 10 bikes from data/bikes.json with valid schema", async () => {
    const bikes = await getBikes();

    expect(bikes).toHaveLength(10);
    expect(bikes[0]).toEqual({
      id: "bike-001",
      name: "Touring Voyager 5.0",
      frameType: "Touring",
      price: 899,
      taxRate: 0.19,
    });
  });

  it("loads all 16 accessories from data/accessories.json with valid schema", async () => {
    const accessories = await getAccessories();

    expect(accessories).toHaveLength(16);
    expect(accessories[0].id).toBe("acc-001");
    expect(accessories[0].maxAmount).toBe(4);
  });

  it("finds a bike by ID and returns null for unknown IDs", async () => {
    const found = await getBikeById("bike-003");
    const missing = await getBikeById("bike-does-not-exist");

    expect(found?.name).toBe("Speedline Carbon Race");
    expect(missing).toBeNull();
  });

  it("loads bikes and accessories together via getCatalog", async () => {
    const catalog = await getCatalog();

    expect(catalog.bikes).toHaveLength(10);
    expect(catalog.accessories).toHaveLength(16);
  });

  it("throws CatalogLoadError preserving the underlying cause when data directory is missing", async () => {
    const missingDir = path.join(process.cwd(), "non-existent-catalog-dir");

    try {
      await getBikes(missingDir);
      expect.unreachable("Expected getBikes to throw CatalogLoadError");
    } catch (error) {
      expect(error).toBeInstanceOf(CatalogLoadError);
      expect((error as CatalogLoadError).message).toBe(
        "Failed to read bikes catalog data.",
      );
      expect((error as CatalogLoadError).cause).toBeInstanceOf(Error);
    }
  });
});
