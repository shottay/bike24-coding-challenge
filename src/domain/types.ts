export const FRAME_TYPES = [
  "Touring",
  "Road",
  "Mountain",
  "Urban",
  "E-Cargo",
  "E-Urban",
] as const;

export type FrameType = (typeof FRAME_TYPES)[number];

export interface Bike {
  readonly id: string;
  readonly name: string;
  readonly frameType: FrameType;
  /** Net unit price in EUR (excluding VAT). */
  readonly price: number;
  /** Tax rate as a decimal fraction (e.g. 0.19 for 19% VAT). */
  readonly taxRate: number;
}

export interface Accessory {
  readonly id: string;
  readonly name: string;
  /** Net unit price in EUR (excluding VAT). */
  readonly price: number;
  /** Tax rate as a decimal fraction (e.g. 0.19 for 19% VAT). */
  readonly taxRate: number;
  readonly compatibleFrameTypes: readonly FrameType[];
  readonly maxAmount: number;
}

export interface Catalog {
  readonly bikes: readonly Bike[];
  readonly accessories: readonly Accessory[];
}

export interface PricedAccessorySelection {
  readonly accessory: Accessory;
  readonly quantity: number;
}

export interface PriceSummary {
  readonly netCents: number;
  readonly taxCents: number;
  readonly grossCents: number;
}

export interface CartAccessorySelection {
  readonly accessoryId: string;
  readonly quantity: number;
}

export interface CartBundle {
  readonly bundleId: string;
  readonly bikeId: string;
  readonly accessories: readonly CartAccessorySelection[];
}
