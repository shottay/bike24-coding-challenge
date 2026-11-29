import { describe, expect, it } from "vitest";
import { filterBikes, getAvailableFrameTypes } from "../catalogFilter";
import type { Bike } from "../types";

const sampleBikes: readonly Bike[] = [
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
  {
    id: "bike-004",
    name: "Speedline Aero Disc",
    frameType: "Road",
    price: 1799.0,
    taxRate: 0.19,
  },
  {
    id: "bike-008",
    name: "CargoLine E-Family 500",
    frameType: "E-Cargo",
    price: 3499.0,
    taxRate: 0.19,
  },
];

describe("catalogFilter domain logic", () => {
  describe("filterBikes", () => {
    it("returns all bikes when no query or frame type filter is active", () => {
      expect(filterBikes(sampleBikes, {})).toHaveLength(4);
      expect(filterBikes(sampleBikes, { query: "   ", frameType: "ALL" })).toHaveLength(4);
    });

    it("filters bikes by name case-insensitively and ignores surrounding whitespace", () => {
      const results = filterBikes(sampleBikes, { query: "  speedline " });
      expect(results.map((bike) => bike.id)).toEqual(["bike-003", "bike-004"]);
    });

    it("filters bikes by frame type", () => {
      const results = filterBikes(sampleBikes, { frameType: "E-Cargo" });
      expect(results.map((bike) => bike.id)).toEqual(["bike-008"]);
    });

    it("combines text query and frame type filters", () => {
      const results = filterBikes(sampleBikes, {
        query: "aero",
        frameType: "Road",
      });
      expect(results.map((bike) => bike.id)).toEqual(["bike-004"]);
    });

    it("returns an empty array when no bikes match and never mutates input", () => {
      const results = filterBikes(sampleBikes, {
        query: "aero",
        frameType: "Touring",
      });

      expect(results).toEqual([]);
      expect(sampleBikes).toHaveLength(4);
    });
  });

  describe("getAvailableFrameTypes", () => {
    it("returns unique frame types present in the bike list in canonical order", () => {
      expect(getAvailableFrameTypes(sampleBikes)).toEqual([
        "Touring",
        "Road",
        "E-Cargo",
      ]);
    });

    it("returns an empty array when catalog is empty", () => {
      expect(getAvailableFrameTypes([])).toEqual([]);
    });
  });
});
