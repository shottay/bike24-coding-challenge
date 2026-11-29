import { NextResponse } from "next/server";
import {
  validateOrder,
  type OrderCreatedResponse,
  type OrderErrorResponse,
  type OrderValidationIssue,
} from "@/domain/orderValidation";
import type { Catalog } from "@/domain/types";
import { getCatalog } from "@/lib/catalog";

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
} as const;

function createJsonResponse<T>(body: T, status: number): NextResponse<T> {
  return NextResponse.json(body, {
    status,
    headers: RESPONSE_HEADERS,
  });
}

function getValidationErrorSummary(
  httpStatus: 400 | 422,
  issues: readonly OrderValidationIssue[],
): string {
  if (httpStatus === 400) {
    return issues.some((issue) => issue.code === "EMPTY_ORDER")
      ? "Order cannot be empty."
      : "Invalid order payload.";
  }

  return "Order validation failed.";
}

export async function POST(
  request: Request,
): Promise<NextResponse<OrderCreatedResponse | OrderErrorResponse>> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return createJsonResponse<OrderErrorResponse>(
      {
        error: "Invalid JSON payload.",
        issues: [
          {
            code: "INVALID_JSON",
            message: "Request body must contain valid JSON.",
          },
        ],
      },
      400,
    );
  }

  let catalog: Catalog;
  try {
    catalog = await getCatalog();
  } catch (error) {
    console.error("[POST /api/orders] Failed to load catalog:", error);
    return createJsonResponse<OrderErrorResponse>(
      {
        error: "Unable to process order right now. Please try again later.",
        issues: [
          {
            code: "INTERNAL_ERROR",
            message: "Product catalog is temporarily unavailable.",
          },
        ],
      },
      500,
    );
  }

  const validation = validateOrder(payload, catalog);
  if (!validation.ok) {
    return createJsonResponse<OrderErrorResponse>(
      {
        error: getValidationErrorSummary(
          validation.httpStatus,
          validation.issues,
        ),
        issues: validation.issues,
      },
      validation.httpStatus,
    );
  }

  const responseBody: OrderCreatedResponse = {
    orderId: `ORD-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
    bundles: validation.order.bundles,
    totalNetCents: validation.order.summary.netCents,
    totalTaxCents: validation.order.summary.taxCents,
    totalGrossCents: validation.order.summary.grossCents,
  };

  return createJsonResponse(responseBody, 201);
}
