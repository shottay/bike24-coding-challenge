import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  FRAME_TYPES,
  type Accessory,
  type Bike,
  type Catalog,
  type FrameType,
} from "@/domain/types";

const DEFAULT_DATA_DIR = path.join(process.cwd(), "data");
const VALID_FRAME_TYPES = new Set<string>(FRAME_TYPES);

export class CatalogLoadError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "CatalogLoadError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFrameType(value: unknown): value is FrameType {
  return typeof value === "string" && VALID_FRAME_TYPES.has(value);
}

function isValidBike(value: unknown): value is Bike {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.name === "string" &&
    value.name.length > 0 &&
    isFrameType(value.frameType) &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    value.price >= 0 &&
    typeof value.taxRate === "number" &&
    Number.isFinite(value.taxRate) &&
    value.taxRate >= 0
  );
}

function isValidAccessory(value: unknown): value is Accessory {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.name === "string" &&
    value.name.length > 0 &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    value.price >= 0 &&
    typeof value.taxRate === "number" &&
    Number.isFinite(value.taxRate) &&
    value.taxRate >= 0 &&
    Array.isArray(value.compatibleFrameTypes) &&
    value.compatibleFrameTypes.every(isFrameType) &&
    typeof value.maxAmount === "number" &&
    Number.isInteger(value.maxAmount) &&
    value.maxAmount >= 1
  );
}

async function readJsonArray<T>(
  filePath: string,
  entityLabel: string,
  guard: (value: unknown) => value is T,
): Promise<readonly T[]> {
  let rawContent: string;
  try {
    rawContent = await readFile(filePath, "utf-8");
  } catch (err) {
    throw new CatalogLoadError(`Failed to read ${entityLabel} catalog data.`, {
      cause: err,
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawContent);
  } catch (err) {
    throw new CatalogLoadError(`Failed to parse ${entityLabel} catalog JSON.`, {
      cause: err,
    });
  }

  if (!Array.isArray(parsed) || !parsed.every(guard)) {
    throw new CatalogLoadError(
      `Invalid schema in ${entityLabel} catalog data.`,
    );
  }

  return parsed;
}

export async function getBikes(
  dataDir: string = DEFAULT_DATA_DIR,
): Promise<readonly Bike[]> {
  return readJsonArray(path.join(dataDir, "bikes.json"), "bikes", isValidBike);
}

export async function getBikeById(
  id: string,
  dataDir: string = DEFAULT_DATA_DIR,
): Promise<Bike | null> {
  const bikes = await getBikes(dataDir);
  return bikes.find((bike) => bike.id === id) ?? null;
}

export async function getAccessories(
  dataDir: string = DEFAULT_DATA_DIR,
): Promise<readonly Accessory[]> {
  return readJsonArray(
    path.join(dataDir, "accessories.json"),
    "accessories",
    isValidAccessory,
  );
}

export async function getCatalog(
  dataDir: string = DEFAULT_DATA_DIR,
): Promise<Catalog> {
  const [bikes, accessories] = await Promise.all([
    getBikes(dataDir),
    getAccessories(dataDir),
  ]);
  return { bikes, accessories };
}
