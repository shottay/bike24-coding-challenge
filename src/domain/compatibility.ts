import type { Accessory, Bike } from "./types";

export interface PartitionedAccessories {
  readonly compatible: readonly Accessory[];
  readonly incompatible: readonly Accessory[];
}

export function isAccessoryCompatible(
  bike: Bike,
  accessory: Accessory,
): boolean {
  return accessory.compatibleFrameTypes.includes(bike.frameType);
}

export function getIncompatibilityReason(
  bike: Bike,
  accessory: Accessory,
): string | null {
  if (isAccessoryCompatible(bike, accessory)) {
    return null;
  }

  const supportedFrames = accessory.compatibleFrameTypes.join(", ");
  return `Not compatible with ${bike.frameType} frames (fits: ${supportedFrames})`;
}

export function isWithinMaxAmount(
  accessory: Accessory,
  quantity: number,
): boolean {
  return (
    Number.isInteger(quantity) &&
    quantity >= 0 &&
    quantity <= accessory.maxAmount
  );
}

export function clampAccessoryQuantity(
  accessory: Accessory,
  quantity: number,
): number {
  if (!Number.isFinite(quantity)) {
    return 0;
  }

  const rounded = Math.round(quantity);
  return Math.min(accessory.maxAmount, Math.max(0, rounded));
}

export function partitionAccessoriesByCompatibility(
  bike: Bike,
  accessories: readonly Accessory[],
): PartitionedAccessories {
  const grouped = Object.groupBy(accessories, (accessory) =>
    isAccessoryCompatible(bike, accessory) ? "compatible" : "incompatible",
  );

  return {
    compatible: grouped.compatible ?? [],
    incompatible: grouped.incompatible ?? [],
  };
}
