import { FRAME_TYPES, type Bike, type FrameType } from "./types";

export interface BikeFilterCriteria {
  readonly query?: string;
  readonly frameType?: FrameType | "ALL" | "";
}

export function filterBikes(
  bikes: readonly Bike[],
  criteria: BikeFilterCriteria,
): Bike[] {
  const normalizedQuery = criteria.query?.trim().toLowerCase() ?? "";
  const selectedFrameType =
    criteria.frameType && criteria.frameType !== "ALL"
      ? criteria.frameType
      : null;

  return bikes.filter((bike) => {
    if (selectedFrameType && bike.frameType !== selectedFrameType) {
      return false;
    }

    if (
      normalizedQuery.length > 0 &&
      !bike.name.toLowerCase().includes(normalizedQuery)
    ) {
      return false;
    }

    return true;
  });
}

export function getAvailableFrameTypes(bikes: readonly Bike[]): FrameType[] {
  const presentTypes = new Set<FrameType>(bikes.map((bike) => bike.frameType));
  return FRAME_TYPES.filter((frameType) => presentTypes.has(frameType));
}
