import { describe, expect, it } from "vitest";
import {
  clampAccessoryQuantity,
  getIncompatibilityReason,
  isAccessoryCompatible,
  isWithinMaxAmount,
  partitionAccessoriesByCompatibility,
} from "../compatibility";
import type { Accessory, Bike } from "../types";

const roadBike: Bike = {
  id: "bike-003",
  name: "Speedline Carbon Race",
  frameType: "Road",
  price: 2399.0,
  taxRate: 0.19,
};

const eCargoBike: Bike = {
  id: "bike-008",
  name: "CargoLine E-Family 500",
  frameType: "E-Cargo",
  price: 3499.0,
  taxRate: 0.19,
};

const universalHelmet: Accessory = {
  id: "acc-001",
  name: "Urban Pro Bike Helmet",
  price: 79.9,
  taxRate: 0.19,
  compatibleFrameTypes: ["Touring", "Road", "Mountain", "Urban", "E-Cargo", "E-Urban"],
  maxAmount: 4,
};

const roadPedals: Accessory = {
  id: "acc-012",
  name: "Race Ultralight Clipless Pedals",
  price: 74.0,
  taxRate: 0.19,
  compatibleFrameTypes: ["Road"],
  maxAmount: 1,
};

const eBikeBattery: Accessory = {
  id: "acc-015",
  name: "E-Bike Spare Battery 500Wh",
  price: 449.0,
  taxRate: 0.19,
  compatibleFrameTypes: ["E-Cargo", "E-Urban"],
  maxAmount: 2,
};

describe("compatibility and quantity domain logic", () => {
  describe("isAccessoryCompatible", () => {
    it("returns true when the bike frame type is listed as compatible", () => {
      expect(isAccessoryCompatible(roadBike, universalHelmet)).toBe(true);
      expect(isAccessoryCompatible(roadBike, roadPedals)).toBe(true);
      expect(isAccessoryCompatible(eCargoBike, eBikeBattery)).toBe(true);
    });

    it("returns false when the bike frame type is not compatible", () => {
      expect(isAccessoryCompatible(roadBike, eBikeBattery)).toBe(false);
      expect(isAccessoryCompatible(eCargoBike, roadPedals)).toBe(false);
    });
  });

  describe("getIncompatibilityReason", () => {
    it("returns null for compatible accessories", () => {
      expect(getIncompatibilityReason(roadBike, roadPedals)).toBeNull();
    });

    it("returns a clear reason mentioning both bike frame type and supported frames", () => {
      const reason = getIncompatibilityReason(roadBike, eBikeBattery);

      expect(reason).toBe(
        "Not compatible with Road frames (fits: E-Cargo, E-Urban)",
      );
    });
  });

  describe("isWithinMaxAmount", () => {
    it("accepts integer quantities from 0 up to maxAmount", () => {
      expect(isWithinMaxAmount(universalHelmet, 0)).toBe(true);
      expect(isWithinMaxAmount(universalHelmet, 1)).toBe(true);
      expect(isWithinMaxAmount(universalHelmet, 4)).toBe(true);
    });

    it("rejects quantities below 0, above maxAmount, or non-integers", () => {
      expect(isWithinMaxAmount(universalHelmet, -1)).toBe(false);
      expect(isWithinMaxAmount(universalHelmet, 5)).toBe(false);
      expect(isWithinMaxAmount(roadPedals, 2)).toBe(false);
      expect(isWithinMaxAmount(universalHelmet, 1.5)).toBe(false);
      expect(isWithinMaxAmount(universalHelmet, Number.NaN)).toBe(false);
      expect(isWithinMaxAmount(universalHelmet, Number.POSITIVE_INFINITY)).toBe(false);
    });
  });

  describe("clampAccessoryQuantity", () => {
    it("clamps quantities into the valid integer range [0, maxAmount]", () => {
      expect(clampAccessoryQuantity(universalHelmet, 2)).toBe(2);
      expect(clampAccessoryQuantity(universalHelmet, -5)).toBe(0);
      expect(clampAccessoryQuantity(universalHelmet, 10)).toBe(4);
      expect(clampAccessoryQuantity(universalHelmet, 2.6)).toBe(3);
      expect(clampAccessoryQuantity(universalHelmet, Number.NaN)).toBe(0);
    });
  });

  describe("partitionAccessoriesByCompatibility", () => {
    it("splits accessories into compatible and incompatible groups while preserving order and immutability", () => {
      const catalog = [universalHelmet, eBikeBattery, roadPedals] as const;

      const result = partitionAccessoriesByCompatibility(roadBike, catalog);

      expect(result.compatible.map((item) => item.id)).toEqual([
        "acc-001",
        "acc-012",
      ]);
      expect(result.incompatible.map((item) => item.id)).toEqual(["acc-015"]);
      expect(catalog.map((item) => item.id)).toEqual([
        "acc-001",
        "acc-015",
        "acc-012",
      ]);
    });
  });
});
