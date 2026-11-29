"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Alert, Badge, Button, ButtonLink, PriceTag } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import type {
  CreateOrderRequest,
  OrderCreatedResponse,
  OrderErrorResponse,
} from "@/domain/orderValidation";
import {
  calculateBundlePrice,
  calculateCartPrice,
  calculateLineSummary,
  calculateUnitGrossCents,
  DEFAULT_LOCALE,
  formatCurrency,
} from "@/domain/pricing";
import type {
  Accessory,
  Bike,
  CartBundle,
  PriceSummary,
  PricedAccessorySelection,
} from "@/domain/types";
import styles from "./CartViewClient.module.css";

export interface CartViewClientProps {
  readonly bikes: readonly Bike[];
  readonly accessories: readonly Accessory[];
}

interface ResolvedAccessoryLine {
  readonly accessoryId: string;
  readonly quantity: number;
  readonly accessory: Accessory | null;
  readonly unitGrossCents: number | null;
  readonly lineSummary: PriceSummary | null;
}

interface ResolvedCartBundle {
  readonly bundle: CartBundle;
  readonly bike: Bike | null;
  readonly bikeUnitGrossCents: number | null;
  readonly accessoryLines: readonly ResolvedAccessoryLine[];
  readonly summary: PriceSummary | null;
}

const ORDER_REQUEST_TIMEOUT_MS = 15_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOrderCreatedResponse(value: unknown): value is OrderCreatedResponse {
  return (
    isRecord(value) &&
    typeof value.orderId === "string" &&
    typeof value.createdAt === "string" &&
    Array.isArray(value.bundles) &&
    typeof value.totalNetCents === "number" &&
    typeof value.totalTaxCents === "number" &&
    typeof value.totalGrossCents === "number"
  );
}

function isOrderErrorResponse(value: unknown): value is OrderErrorResponse {
  return (
    isRecord(value) &&
    typeof value.error === "string" &&
    Array.isArray(value.issues)
  );
}

function formatOrderTimestamp(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }

  return new Intl.DateTimeFormat(DEFAULT_LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function createOrderRequestSignal(controller: AbortController): AbortSignal {
  if (
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function" &&
    typeof AbortSignal.any === "function"
  ) {
    return AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(ORDER_REQUEST_TIMEOUT_MS),
    ]);
  }

  return controller.signal;
}

export function CartViewClient({ bikes, accessories }: CartViewClientProps) {
  const baseId = useId();
  const summaryHeadingId = `${baseId}-summary-heading`;
  const confirmationHeadingRef = useRef<HTMLHeadingElement>(null);
  const submitInFlightRef = useRef(false);
  const activeControllerRef = useRef<AbortController | null>(null);

  const {
    bundles,
    isHydrated,
    bundleCount,
    totalItemCount,
    removeAccessory,
    removeBundle,
    clearCart,
  } = useCart();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<OrderErrorResponse | null>(
    null,
  );
  const [confirmedOrder, setConfirmedOrder] =
    useState<OrderCreatedResponse | null>(null);

  useEffect(() => {
    return () => {
      activeControllerRef.current?.abort();
    };
  }, []);

  const showConfirmation = confirmedOrder !== null && bundles.length === 0;

  useEffect(() => {
    if (!showConfirmation) {
      return;
    }

    const previousTitle = document.title;
    document.title = "Order Confirmed | BIKE24 Configurator";
    confirmationHeadingRef.current?.focus();

    return () => {
      document.title = previousTitle;
    };
  }, [showConfirmation]);

  const bikeById = useMemo(
    () => new Map(bikes.map((bike) => [bike.id, bike])),
    [bikes],
  );

  const accessoryById = useMemo(
    () => new Map(accessories.map((accessory) => [accessory.id, accessory])),
    [accessories],
  );

  const resolvedBundles = useMemo<readonly ResolvedCartBundle[]>(() => {
    return bundles.map((bundle) => {
      const bike = bikeById.get(bundle.bikeId) ?? null;
      const pricedSelections: PricedAccessorySelection[] = [];

      const accessoryLines: ResolvedAccessoryLine[] = bundle.accessories.map(
        (selection) => {
          const accessory = accessoryById.get(selection.accessoryId) ?? null;
          if (!accessory) {
            return {
              accessoryId: selection.accessoryId,
              quantity: selection.quantity,
              accessory: null,
              unitGrossCents: null,
              lineSummary: null,
            };
          }

          pricedSelections.push({ accessory, quantity: selection.quantity });
          return {
            accessoryId: selection.accessoryId,
            quantity: selection.quantity,
            accessory,
            unitGrossCents: calculateUnitGrossCents(
              accessory.price,
              accessory.taxRate,
            ),
            lineSummary: calculateLineSummary(
              accessory.price,
              accessory.taxRate,
              selection.quantity,
            ),
          };
        },
      );

      if (!bike) {
        return {
          bundle,
          bike: null,
          bikeUnitGrossCents: null,
          accessoryLines,
          summary: null,
        };
      }

      return {
        bundle,
        bike,
        bikeUnitGrossCents: calculateUnitGrossCents(bike.price, bike.taxRate),
        accessoryLines,
        summary: calculateBundlePrice(bike, pricedSelections),
      };
    });
  }, [bundles, bikeById, accessoryById]);

  const cartSummary = useMemo(() => {
    const validSummaries = resolvedBundles
      .map((entry) => entry.summary)
      .filter((summary): summary is PriceSummary => summary !== null);
    return calculateCartPrice(validSummaries);
  }, [resolvedBundles]);

  const handleRemoveAccessory = (bundleId: string, accessoryId: string) => {
    setSubmitError(null);
    removeAccessory(bundleId, accessoryId);
  };

  const handleRemoveBundle = (bundleId: string) => {
    setSubmitError(null);
    removeBundle(bundleId);
  };

  const handleClearCart = () => {
    setSubmitError(null);
    clearCart();
  };

  const handlePlaceOrder = async () => {
    if (submitInFlightRef.current || bundles.length === 0) {
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    const controller = new AbortController();
    activeControllerRef.current = controller;

    const requestBody: CreateOrderRequest = {
      bundles: bundles.map((bundle) => ({
        bundleId: bundle.bundleId,
        bikeId: bundle.bikeId,
        accessories: bundle.accessories.map((item) => ({
          accessoryId: item.accessoryId,
          quantity: item.quantity,
        })),
      })),
    };

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        signal: createOrderRequestSignal(controller),
      });

      let parsedBody: unknown = null;
      try {
        parsedBody = await response.json();
      } catch {
        parsedBody = null;
      }

      if (response.ok && isOrderCreatedResponse(parsedBody)) {
        setConfirmedOrder(parsedBody);
        setSubmitError(null);
        clearCart();
        return;
      }

      if (isOrderErrorResponse(parsedBody)) {
        setSubmitError(parsedBody);
        return;
      }

      setSubmitError({
        error: "Unable to place order.",
        issues: [
          {
            code: "INTERNAL_ERROR",
            message: `The server returned an unexpected response (HTTP ${response.status}). Please try again.`,
          },
        ],
      });
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      const isTimeout =
        (error instanceof DOMException || error instanceof Error) &&
        (error.name === "TimeoutError" || error.name === "AbortError");

      setSubmitError({
        error: isTimeout ? "Order request timed out." : "Network error.",
        issues: [
          {
            code: "INTERNAL_ERROR",
            message: isTimeout
              ? "The order request took too long to complete. Your cart is still saved — please try again."
              : "Could not reach the order service. Your cart is still saved — please check your connection and try again.",
          },
        ],
      });
    } finally {
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.headerText}>
            <h1 className={styles.title}>Shopping Cart</h1>
            <p className={styles.subtitle}>
              Review your configured bike bundles before placing your order.
            </p>
          </div>
        </header>

        <section className={styles.stateCard}>
          <p className={styles.stateCopy}>Loading your saved cart...</p>
        </section>
      </div>
    );
  }

  if (showConfirmation && confirmedOrder) {
    return (
      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.headerText}>
            <h1 className={styles.title}>Shopping Cart</h1>
          </div>
        </header>

        <section className={styles.confirmationCard}>
          <div className={styles.confirmationHeader}>
            <h2
              ref={confirmationHeadingRef}
              tabIndex={-1}
              className={styles.confirmationHeading}
            >
              Order confirmed
            </h2>
          </div>

          <Alert variant="success" title="Thank you for your order">
            Your bike bundle order{" "}
            <code className={styles.orderCode}>{confirmedOrder.orderId}</code>{" "}
            has been validated and submitted. Your cart has been cleared.
          </Alert>

          <dl className={styles.confirmationDetails}>
            <div className={styles.confirmationStat}>
              <dt>Order ID</dt>
              <dd>{confirmedOrder.orderId}</dd>
            </div>
            <div className={styles.confirmationStat}>
              <dt>Submitted</dt>
              <dd>{formatOrderTimestamp(confirmedOrder.createdAt)}</dd>
            </div>
            <div className={styles.confirmationStat}>
              <dt>Total (incl. VAT)</dt>
              <dd>{formatCurrency(confirmedOrder.totalGrossCents)}</dd>
            </div>
            <div className={styles.confirmationStat}>
              <dt>Net / VAT</dt>
              <dd>
                {formatCurrency(confirmedOrder.totalNetCents)} /{" "}
                {formatCurrency(confirmedOrder.totalTaxCents)}
              </dd>
            </div>
          </dl>

          <ul className={styles.orderedBundlesList} role="list">
            {confirmedOrder.bundles.map((bundle, index) => (
              <li key={bundle.bundleId} className={styles.orderedBundleItem}>
                <div className={styles.orderedBundleTop}>
                  <strong>
                    Bundle {index + 1}: {bundle.bikeName} ({bundle.frameType})
                  </strong>
                  <span className={styles.linePrice}>
                    {formatCurrency(bundle.summary.grossCents)}
                  </span>
                </div>
                {bundle.accessories.length > 0 ? (
                  <ul className={styles.orderedAccessoriesList} role="list">
                    {bundle.accessories.map((accessory) => (
                      <li key={accessory.accessoryId}>
                        {accessory.quantity} × {accessory.name} (
                        {formatCurrency(accessory.lineSummary.grossCents)})
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={styles.emptyAccessories}>
                    Bike only — no accessories included.
                  </p>
                )}
              </li>
            ))}
          </ul>

          <div className={styles.confirmationActions}>
            <ButtonLink href="/" variant="primary">
              Configure another bike
            </ButtonLink>
          </div>
        </section>
      </div>
    );
  }

  if (bundles.length === 0) {
    return (
      <div className={styles.page}>
        <header className={styles.header}>
          <div className={styles.headerText}>
            <h1 className={styles.title}>Shopping Cart</h1>
            <p className={styles.subtitle}>
              Review your configured bike bundles before placing your order.
            </p>
          </div>
        </header>

        <section className={styles.stateCard}>
          <h2 className={styles.stateHeading}>Your cart is empty</h2>
          <p className={styles.stateCopy}>
            Pick a bike from our catalog and add compatible accessories to build
            your first bundle.
          </p>
          <ButtonLink href="/" variant="primary">
            Browse bike catalog
          </ButtonLink>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <h1 className={styles.title}>Shopping Cart</h1>
          <p className={styles.subtitle}>
            {bundleCount} {bundleCount === 1 ? "bike bundle" : "bike bundles"} ·{" "}
            {totalItemCount} {totalItemCount === 1 ? "item" : "items"} total
          </p>
        </div>

        <Button
          variant="danger"
          size="sm"
          disabled={isSubmitting}
          onClick={handleClearCart}
        >
          Clear cart
        </Button>
      </header>

      <div className={styles.layout}>
        <section className={styles.bundlesColumn}>
          <h2 className={styles.sectionTitle}>
            Configured bundles ({bundleCount})
          </h2>

          <ul className={styles.bundleList} role="list">
            {resolvedBundles.map(
              (
                { bundle, bike, bikeUnitGrossCents, accessoryLines, summary },
                index,
              ) => {
                const bundleLabel = bike
                  ? `${bike.name} (bundle ${index + 1})`
                  : `unavailable bike ${bundle.bikeId} (bundle ${index + 1})`;
                const removeHintId = `${baseId}-remove-hint-${index}`;

                return (
                  <li key={bundle.bundleId} className={styles.bundleItem}>
                    <article className={styles.bundleCard}>
                      <div className={styles.bundleHeader}>
                        <div className={styles.bikeInfo}>
                          <div className={styles.bundleMeta}>
                            <span className={styles.bundleIndex}>
                              Bundle {index + 1}
                            </span>
                            {bike ? (
                              <Badge variant="brand" size="sm">
                                {bike.frameType} frame
                              </Badge>
                            ) : (
                              <Badge variant="warning" size="sm">
                                Unavailable
                              </Badge>
                            )}
                          </div>

                          <h3 className={styles.bikeTitle}>
                            {bike ? (
                              <Link
                                href={`/bikes/${bike.id}`}
                                className={styles.bikeLink}
                              >
                                {bike.name}
                              </Link>
                            ) : (
                              <>Unavailable bike ({bundle.bikeId})</>
                            )}
                          </h3>
                        </div>

                        {bike && bikeUnitGrossCents !== null ? (
                          <div className={styles.bikePriceBlock}>
                            <PriceTag
                              label="Base bike"
                              grossCents={bikeUnitGrossCents}
                              taxRate={bike.taxRate}
                              size="sm"
                              align="end"
                            />
                          </div>
                        ) : null}
                      </div>

                      {!bike ? (
                        <Alert variant="error" title="Bike no longer in catalog">
                          This bike could not be matched to the current catalog.
                          Remove this bundle before placing your order.
                        </Alert>
                      ) : null}

                      <div className={styles.accessoriesSection}>
                        <h4 className={styles.accessoriesHeading}>
                          Accessories ({accessoryLines.length})
                        </h4>

                        {accessoryLines.length > 0 ? (
                          <ul className={styles.accessoryList} role="list">
                            {accessoryLines.map((line) => {
                              const accessoryLabel = line.accessory
                                ? line.accessory.name
                                : `unavailable accessory ${line.accessoryId}`;

                              return (
                                <li
                                  key={line.accessoryId}
                                  className={styles.accessoryRow}
                                >
                                  <div className={styles.accessoryInfo}>
                                    <span className={styles.accessoryName}>
                                      {line.quantity} ×{" "}
                                      {line.accessory
                                        ? line.accessory.name
                                        : `Unavailable accessory (${line.accessoryId})`}
                                    </span>
                                    <span className={styles.accessoryMeta}>
                                      {line.unitGrossCents !== null
                                        ? `${formatCurrency(line.unitGrossCents)} / unit (incl. VAT)`
                                        : "No longer available in catalog"}
                                    </span>
                                  </div>

                                  <div className={styles.accessoryActions}>
                                    {line.lineSummary !== null ? (
                                      <span className={styles.linePrice}>
                                        {formatCurrency(
                                          line.lineSummary.grossCents,
                                        )}
                                      </span>
                                    ) : null}

                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={isSubmitting}
                                      onClick={() =>
                                        handleRemoveAccessory(
                                          bundle.bundleId,
                                          line.accessoryId,
                                        )
                                      }
                                    >
                                      Remove{" "}
                                      <span className="visually-hidden">
                                        {accessoryLabel} from {bundleLabel}
                                      </span>
                                    </Button>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className={styles.emptyAccessories}>
                            Bike only — no accessories selected in this bundle.
                          </p>
                        )}
                      </div>

                      <div className={styles.bundleFooter}>
                        <div className={styles.bundleRemoveGroup}>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isSubmitting}
                            aria-describedby={removeHintId}
                            onClick={() => handleRemoveBundle(bundle.bundleId)}
                          >
                            Remove bundle{" "}
                            <span className="visually-hidden">
                              {bundleLabel}
                            </span>
                          </Button>
                          <p
                            id={removeHintId}
                            className={styles.bundleRemoveHint}
                          >
                            Removing the bike deletes this entire bundle
                            {accessoryLines.length > 0
                              ? " and its accessories."
                              : "."}
                          </p>
                        </div>

                        {summary !== null ? (
                          <div className={styles.bundleSubtotal}>
                            <span className={styles.bundleSubtotalLabel}>
                              Bundle subtotal (incl. VAT)
                            </span>
                            <strong className={styles.bundleSubtotalAmount}>
                              {formatCurrency(summary.grossCents)}
                            </strong>
                          </div>
                        ) : null}
                      </div>
                    </article>
                  </li>
                );
              },
            )}
          </ul>
        </section>

        <aside className={styles.summary} aria-labelledby={summaryHeadingId}>
          <h2 id={summaryHeadingId} className={styles.summaryTitle}>
            Order summary
          </h2>

          <dl className={styles.summaryMetaList}>
            <div className={styles.summaryRow}>
              <dt>Bike bundles</dt>
              <dd>{bundleCount}</dd>
            </div>
            <div className={styles.summaryRow}>
              <dt>Total items</dt>
              <dd>{totalItemCount}</dd>
            </div>
          </dl>

          <div
            className={styles.totalsBox}
            aria-live="polite"
            aria-atomic="true"
          >
            <div className={styles.taxRow}>
              <span>Net subtotal</span>
              <span>{formatCurrency(cartSummary.netCents)}</span>
            </div>
            <div className={styles.taxRow}>
              <span>VAT</span>
              <span>{formatCurrency(cartSummary.taxCents)}</span>
            </div>
            <PriceTag
              label="Order total"
              grossCents={cartSummary.grossCents}
              size="lg"
            />
          </div>

          <div className={styles.summaryActions}>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              loadingLabel="Placing order..."
              onClick={handlePlaceOrder}
            >
              Place order
            </Button>

            <ButtonLink href="/" variant="secondary" size="sm" fullWidth>
              Continue shopping
            </ButtonLink>
          </div>

          {submitError ? (
            <Alert variant="error" title={submitError.error}>
              {submitError.issues.length > 1 ? (
                <ul className={styles.errorList}>
                  {submitError.issues.map((issue, issueIndex) => (
                    <li key={`${issue.code}-${issueIndex}`}>{issue.message}</li>
                  ))}
                </ul>
              ) : (
                <p>
                  {submitError.issues[0]?.message ??
                    "Please review your cart and try again."}
                </p>
              )}
            </Alert>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
