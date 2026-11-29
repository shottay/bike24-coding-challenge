import {
  getIncompatibilityReason,
  isWithinMaxAmount,
} from "./compatibility";
import {
  calculateBundlePrice,
  calculateCartPrice,
  calculateLineSummary,
  calculateUnitGrossCents,
} from "./pricing";
import type {
  CartAccessorySelection,
  CartBundle,
  Catalog,
  FrameType,
  PriceSummary,
  PricedAccessorySelection,
} from "./types";

export type OrderErrorCode =
  | "INVALID_PAYLOAD"
  | "EMPTY_ORDER"
  | "UNKNOWN_BIKE"
  | "UNKNOWN_ACCESSORY"
  | "INCOMPATIBLE_ACCESSORY"
  | "INVALID_QUANTITY"
  | "MAX_AMOUNT_EXCEEDED"
  | "DUPLICATE_ACCESSORY";

export interface OrderValidationIssue {
  readonly code: OrderErrorCode;
  readonly message: string;
  readonly bundleIndex?: number;
  readonly bundleId?: string;
  readonly bikeId?: string;
  readonly accessoryId?: string;
}

export interface ValidatedOrderAccessory {
  readonly accessoryId: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitGrossCents: number;
  readonly lineSummary: PriceSummary;
}

export interface ValidatedOrderBundle {
  readonly bundleId: string;
  readonly bikeId: string;
  readonly bikeName: string;
  readonly frameType: FrameType;
  readonly bikeUnitGrossCents: number;
  readonly accessories: readonly ValidatedOrderAccessory[];
  readonly summary: PriceSummary;
}

export interface ValidatedOrder {
  readonly bundles: readonly ValidatedOrderBundle[];
  readonly summary: PriceSummary;
}

export type OrderValidationResult =
  | { readonly ok: true; readonly order: ValidatedOrder }
  | {
      readonly ok: false;
      readonly httpStatus: 400 | 422;
      readonly issues: readonly OrderValidationIssue[];
    };

export interface CreateOrderRequest {
  readonly bundles: readonly CartBundle[];
}

export interface OrderCreatedResponse {
  readonly orderId: string;
  readonly createdAt: string;
  readonly bundles: readonly ValidatedOrderBundle[];
  readonly totalNetCents: number;
  readonly totalTaxCents: number;
  readonly totalGrossCents: number;
}

export type OrderApiErrorCode =
  | OrderErrorCode
  | "INVALID_JSON"
  | "INTERNAL_ERROR";

export interface OrderApiIssue {
  readonly code: OrderApiErrorCode;
  readonly message: string;
  readonly bundleIndex?: number;
  readonly bundleId?: string;
  readonly bikeId?: string;
  readonly accessoryId?: string;
}

export interface OrderErrorResponse {
  readonly error: string;
  readonly issues: readonly OrderApiIssue[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseOrderPayload(
  payload: unknown,
):
  | { readonly ok: true; readonly bundles: readonly CartBundle[] }
  | { readonly ok: false; readonly issues: readonly OrderValidationIssue[] } {
  if (!isRecord(payload) || !Array.isArray(payload.bundles)) {
    return {
      ok: false,
      issues: [
        {
          code: "INVALID_PAYLOAD",
          message: "Request body must be an object with a 'bundles' array.",
        },
      ],
    };
  }

  if (payload.bundles.length === 0) {
    return {
      ok: false,
      issues: [
        {
          code: "EMPTY_ORDER",
          message: "Order must contain at least one bike bundle.",
        },
      ],
    };
  }

  const issues: OrderValidationIssue[] = [];
  const parsedBundles: CartBundle[] = [];

  payload.bundles.forEach((rawBundle, bundleIndex) => {
    if (!isRecord(rawBundle)) {
      issues.push({
        code: "INVALID_PAYLOAD",
        message: `Bundle at index ${bundleIndex} must be an object.`,
        bundleIndex,
      });
      return;
    }

    const { bundleId, bikeId, accessories } = rawBundle;

    if (!isNonEmptyString(bundleId)) {
      issues.push({
        code: "INVALID_PAYLOAD",
        message: `Bundle at index ${bundleIndex} must include a non-empty 'bundleId'.`,
        bundleIndex,
      });
    }

    if (!isNonEmptyString(bikeId)) {
      issues.push({
        code: "INVALID_PAYLOAD",
        message: `Bundle at index ${bundleIndex} must include a non-empty 'bikeId'.`,
        bundleIndex,
      });
    }

    if (!Array.isArray(accessories)) {
      issues.push({
        code: "INVALID_PAYLOAD",
        message: `Bundle at index ${bundleIndex} must include an 'accessories' array.`,
        bundleIndex,
      });
      return;
    }

    const parsedAccessories: CartAccessorySelection[] = [];

    accessories.forEach((rawAccessory, accessoryIndex) => {
      if (!isRecord(rawAccessory)) {
        issues.push({
          code: "INVALID_PAYLOAD",
          message: `Accessory at index ${accessoryIndex} in bundle ${bundleIndex} must be an object.`,
          bundleIndex,
        });
        return;
      }

      const { accessoryId, quantity } = rawAccessory;

      if (!isNonEmptyString(accessoryId)) {
        issues.push({
          code: "INVALID_PAYLOAD",
          message: `Accessory at index ${accessoryIndex} in bundle ${bundleIndex} must include a non-empty 'accessoryId'.`,
          bundleIndex,
        });
      }

      if (typeof quantity !== "number" || !Number.isFinite(quantity)) {
        issues.push({
          code: "INVALID_PAYLOAD",
          message: `Accessory at index ${accessoryIndex} in bundle ${bundleIndex} must include a finite numeric 'quantity'.`,
          bundleIndex,
          accessoryId: isNonEmptyString(accessoryId) ? accessoryId : undefined,
        });
      }

      if (
        isNonEmptyString(accessoryId) &&
        typeof quantity === "number" &&
        Number.isFinite(quantity)
      ) {
        parsedAccessories.push({
          accessoryId: accessoryId.trim(),
          quantity,
        });
      }
    });

    if (isNonEmptyString(bundleId) && isNonEmptyString(bikeId)) {
      parsedBundles.push({
        bundleId: bundleId.trim(),
        bikeId: bikeId.trim(),
        accessories: parsedAccessories,
      });
    }
  });

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return { ok: true, bundles: parsedBundles };
}

export function validateOrder(
  payload: unknown,
  catalog: Catalog,
): OrderValidationResult {
  const parsed = parseOrderPayload(payload);
  if (!parsed.ok) {
    return {
      ok: false,
      httpStatus: 400,
      issues: parsed.issues,
    };
  }

  const bikeById = new Map(catalog.bikes.map((bike) => [bike.id, bike]));
  const accessoryById = new Map(
    catalog.accessories.map((accessory) => [accessory.id, accessory]),
  );

  const issues: OrderValidationIssue[] = [];
  const validatedBundles: ValidatedOrderBundle[] = [];

  parsed.bundles.forEach((bundle, bundleIndex) => {
    const bike = bikeById.get(bundle.bikeId);
    if (!bike) {
      issues.push({
        code: "UNKNOWN_BIKE",
        message: `Bike "${bundle.bikeId}" does not exist in catalog.`,
        bundleIndex,
        bundleId: bundle.bundleId,
        bikeId: bundle.bikeId,
      });
      return;
    }

    const seenAccessoryIds = new Set<string>();
    const pricedSelections: PricedAccessorySelection[] = [];
    const validatedAccessories: ValidatedOrderAccessory[] = [];

    for (const selection of bundle.accessories) {
      if (seenAccessoryIds.has(selection.accessoryId)) {
        issues.push({
          code: "DUPLICATE_ACCESSORY",
          message: `Accessory "${selection.accessoryId}" appears more than once in bundle "${bundle.bundleId}".`,
          bundleIndex,
          bundleId: bundle.bundleId,
          bikeId: bike.id,
          accessoryId: selection.accessoryId,
        });
        continue;
      }
      seenAccessoryIds.add(selection.accessoryId);

      const accessory = accessoryById.get(selection.accessoryId);
      if (!accessory) {
        issues.push({
          code: "UNKNOWN_ACCESSORY",
          message: `Accessory "${selection.accessoryId}" does not exist in catalog.`,
          bundleIndex,
          bundleId: bundle.bundleId,
          bikeId: bike.id,
          accessoryId: selection.accessoryId,
        });
        continue;
      }

      let accessoryHasError = false;

      if (!Number.isInteger(selection.quantity) || selection.quantity < 1) {
        issues.push({
          code: "INVALID_QUANTITY",
          message: `Quantity for "${accessory.name}" must be a positive integer.`,
          bundleIndex,
          bundleId: bundle.bundleId,
          bikeId: bike.id,
          accessoryId: accessory.id,
        });
        accessoryHasError = true;
      } else if (!isWithinMaxAmount(accessory, selection.quantity)) {
        issues.push({
          code: "MAX_AMOUNT_EXCEEDED",
          message: `Quantity ${selection.quantity} for "${accessory.name}" exceeds maximum allowed amount (${accessory.maxAmount}).`,
          bundleIndex,
          bundleId: bundle.bundleId,
          bikeId: bike.id,
          accessoryId: accessory.id,
        });
        accessoryHasError = true;
      }

      const incompatibilityReason = getIncompatibilityReason(bike, accessory);
      if (incompatibilityReason !== null) {
        issues.push({
          code: "INCOMPATIBLE_ACCESSORY",
          message: `"${accessory.name}": ${incompatibilityReason}.`,
          bundleIndex,
          bundleId: bundle.bundleId,
          bikeId: bike.id,
          accessoryId: accessory.id,
        });
        accessoryHasError = true;
      }

      if (!accessoryHasError) {
        pricedSelections.push({ accessory, quantity: selection.quantity });
        validatedAccessories.push({
          accessoryId: accessory.id,
          name: accessory.name,
          quantity: selection.quantity,
          unitGrossCents: calculateUnitGrossCents(
            accessory.price,
            accessory.taxRate,
          ),
          lineSummary: calculateLineSummary(
            accessory.price,
            accessory.taxRate,
            selection.quantity,
          ),
        });
      }
    }

    const bundleSummary = calculateBundlePrice(bike, pricedSelections);
    validatedBundles.push({
      bundleId: bundle.bundleId,
      bikeId: bike.id,
      bikeName: bike.name,
      frameType: bike.frameType,
      bikeUnitGrossCents: calculateUnitGrossCents(bike.price, bike.taxRate),
      accessories: validatedAccessories,
      summary: bundleSummary,
    });
  });

  if (issues.length > 0) {
    return {
      ok: false,
      httpStatus: 422,
      issues,
    };
  }

  return {
    ok: true,
    order: {
      bundles: validatedBundles,
      summary: calculateCartPrice(
        validatedBundles.map((bundle) => bundle.summary),
      ),
    },
  };
}
