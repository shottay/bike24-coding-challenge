import { describe, expect, it } from "vitest";
import {
  calculateBundlePrice,
  calculateCartPrice,
  calculateLineSummary,
  calculateUnitGrossCents,
  formatCurrency,
  toCents,
} from "../pricing";
import type { Accessory, Bike } from "../types";

const touringBike: Bike = {
  id: "bike-001",
  name: "Touring Voyager 5.0",
  frameType: "Touring",
  price: 899.0,
  taxRate: 0.19,
};

const ledLightSet: Accessory = {
  id: "acc-003",
  name: "LED Light Set Front & Rear",
  price: 34.95,
  taxRate: 0.19,
  compatibleFrameTypes: ["Touring", "Road", "Mountain", "Urban", "E-Cargo", "E-Urban"],
  maxAmount: 2,
};

const bottleCage: Accessory = {
  id: "acc-005",
  name: "Aluminum Bottle Cage",
  price: 12.9,
  taxRate: 0.19,
  compatibleFrameTypes: ["Touring", "Road", "Mountain", "Urban", "E-Cargo", "E-Urban"],
  maxAmount: 2,
};

describe("pricing domain logic", () => {
  describe("toCents", () => {
    it("converts decimal EUR amounts into exact integer cents without float drift", () => {
      expect(toCents(899.0)).toBe(89900);
      expect(toCents(34.95)).toBe(3495);
      expect(toCents(19.99)).toBe(1999);
      expect(toCents(0)).toBe(0);
    });
  });

  describe("calculateUnitGrossCents", () => {
    it("calculates gross price in cents from net price and tax rate", () => {
      // 899.00 * 1.19 = 1069.81
      expect(calculateUnitGrossCents(899.0, 0.19)).toBe(106981);
    });

    it("rounds half-cent gross values consistently to avoid floating-point issues", () => {
      // 34.95 * 1.19 = 41.5905 -> 4159 cents (€41.59)
      expect(calculateUnitGrossCents(34.95, 0.19)).toBe(4159);
      // 12.90 * 1.19 = 15.351 -> 1535 cents (€15.35)
      expect(calculateUnitGrossCents(12.9, 0.19)).toBe(1535);
    });

    it("handles zero tax rate and zero price", () => {
      expect(calculateUnitGrossCents(100, 0)).toBe(10000);
      expect(calculateUnitGrossCents(0, 0.19)).toBe(0);
    });
  });

  describe("calculateLineSummary", () => {
    it("multiplies unit net and gross cents by quantity and keeps net + tax === gross", () => {
      const summary = calculateLineSummary(34.95, 0.19, 2);

      expect(summary).toEqual({
        netCents: 6990,
        taxCents: 1328,
        grossCents: 8318,
      });
      expect(summary.netCents + summary.taxCents).toBe(summary.grossCents);
    });

    it("returns all zeroes when quantity is zero", () => {
      expect(calculateLineSummary(34.95, 0.19, 0)).toEqual({
        netCents: 0,
        taxCents: 0,
        grossCents: 0,
      });
    });
  });

  describe("calculateBundlePrice", () => {
    it("returns only the bike price when no accessories are selected", () => {
      expect(calculateBundlePrice(touringBike, [])).toEqual({
        netCents: 89900,
        taxCents: 17081,
        grossCents: 106981,
      });
    });

    it("sums bike and selected accessories and ignores zero-quantity entries", () => {
      const summary = calculateBundlePrice(touringBike, [
        { accessory: ledLightSet, quantity: 2 },
        { accessory: bottleCage, quantity: 0 },
      ]);

      // Bike: 89900 net / 106981 gross
      // 2x LED Light Set: 6990 net / 8318 gross
      expect(summary).toEqual({
        netCents: 96890,
        taxCents: 18409,
        grossCents: 115299,
      });
      expect(summary.netCents + summary.taxCents).toBe(summary.grossCents);
    });
  });

  describe("calculateCartPrice", () => {
    it("returns zero totals for an empty cart", () => {
      expect(calculateCartPrice([])).toEqual({
        netCents: 0,
        taxCents: 0,
        grossCents: 0,
      });
    });

    it("aggregates net, tax, and gross across multiple bundles", () => {
      const bundleA = { netCents: 89900, taxCents: 17081, grossCents: 106981 };
      const bundleB = { netCents: 6990, taxCents: 1328, grossCents: 8318 };

      expect(calculateCartPrice([bundleA, bundleB])).toEqual({
        netCents: 96890,
        taxCents: 18409,
        grossCents: 115299,
      });
    });
  });

  describe("formatCurrency", () => {
    it("formats EUR in English format (en-IE) by default", () => {
      expect(formatCurrency(106981)).toBe("€1,069.81");
      expect(formatCurrency(4159)).toBe("€41.59");
      expect(formatCurrency(0)).toBe("€0.00");
    });

    it("supports locale-specific EUR formatting such as German (de-DE)", () => {
      const formatted = formatCurrency(106981, "de-DE").replace(/\u00A0/g, " ");
      expect(formatted).toBe("1.069,81 €");
    });
  });
});
