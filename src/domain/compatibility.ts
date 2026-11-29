import type { Accessory, Bike } from "./types";

export interface PartitionedAccessories {
  readonly compatible: readonly Accessory[];
  readonly incompatible: readonly Accessory[];
}

export function isAccessoryCompatible(
  bike: Bike,
  accessory: Accessory,
): boolean {
  void bike;
  void accessory;
  throw new Error("Not implemented");
}

export function getIncompatibilityReason(
  bike: Bike,
  accessory: Accessory,
): string | null {
  void bike;
  void accessory;
  throw new Error("Not implemented");
}

export function isWithinMaxAmount(
  accessory: Accessory,
  quantity: number,
): boolean {
  void accessory;
  void quantity;
  throw new Error("Not implemented");
}

export function clampAccessoryQuantity(
  accessory: Accessory,
  quantity: number,
): number {
  void accessory;
  void quantity;
  throw new Error("Not implemented");
}

export function partitionAccessoriesByCompatibility(
  bike: Bike,
  accessories: readonly Accessory[],
): PartitionedAccessories {
  void bike;
  void accessories;
  throw new Error("Not implemented");
}
