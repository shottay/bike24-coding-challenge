"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  PriceTag,
  ProductCard,
  QuantitySlider,
} from "@/components/ui";
import { useCart } from "@/context/CartContext";
import {
  clampAccessoryQuantity,
  getIncompatibilityReason,
  partitionAccessoriesByCompatibility,
} from "@/domain/compatibility";
import {
  calculateBundlePrice,
  calculateLineSummary,
  calculateUnitGrossCents,
  formatCurrency,
  toCents,
} from "@/domain/pricing";
import type {
  Accessory,
  Bike,
  PricedAccessorySelection,
} from "@/domain/types";
import styles from "./BikeConfiguratorClient.module.css";

export interface BikeConfiguratorClientProps {
  readonly bike: Bike;
  readonly accessories: readonly Accessory[];
}

interface AddedBundleNotice {
  readonly grossCents: number;
  readonly accessoryUnits: number;
}

export function BikeConfiguratorClient({
  bike,
  accessories,
}: BikeConfiguratorClientProps) {
  const summaryHeadingId = useId();
  const { addBundle } = useCart();

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [addedNotice, setAddedNotice] = useState<AddedBundleNotice | null>(
    null,
  );

  const { compatible, incompatible } = useMemo(
    () => partitionAccessoriesByCompatibility(bike, accessories),
    [bike, accessories],
  );

  const selectedPricedAccessories = useMemo<PricedAccessorySelection[]>(() => {
    const selections: PricedAccessorySelection[] = [];

    for (const accessory of compatible) {
      const quantity = quantities[accessory.id] ?? 0;
      if (quantity > 0) {
        selections.push({ accessory, quantity });
      }
    }

    return selections;
  }, [compatible, quantities]);

  const bundlePrice = useMemo(
    () => calculateBundlePrice(bike, selectedPricedAccessories),
    [bike, selectedPricedAccessories],
  );

  const bikeGrossCents = calculateUnitGrossCents(bike.price, bike.taxRate);
  const bikeNetCents = toCents(bike.price);

  const selectedAccessoryUnits = selectedPricedAccessories.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  const handleQuantityChange = (accessory: Accessory, nextValue: number) => {
    const clamped = clampAccessoryQuantity(accessory, nextValue);
    setAddedNotice(null);
    setQuantities((prev) => {
      const next = { ...prev };
      if (clamped <= 0) {
        delete next[accessory.id];
      } else {
        next[accessory.id] = clamped;
      }
      return next;
    });
  };

  const handleResetAccessories = () => {
    setQuantities({});
    setAddedNotice(null);
  };

  const handleAddBundleToCart = () => {
    addBundle({
      bikeId: bike.id,
      accessories: selectedPricedAccessories.map(({ accessory, quantity }) => ({
        accessoryId: accessory.id,
        quantity,
      })),
    });

    setAddedNotice({
      grossCents: bundlePrice.grossCents,
      accessoryUnits: selectedAccessoryUnits,
    });
  };

  return (
    <div className={styles.page}>
      <nav aria-label="Breadcrumbs" className={styles.breadcrumb}>
        <ol>
          <li>
            <Link href="/">Catalog</Link>
          </li>
          <li>
            <Link href={`/bikes/${bike.id}`} aria-current="page">
              {bike.name}
            </Link>
          </li>
        </ol>
      </nav>

      <header className={styles.bikeHero}>
        <div className={styles.bikeHeroText}>
          <div>
            <Badge variant="brand">{bike.frameType} frame</Badge>
          </div>
          <h1 className={styles.bikeTitle}>{bike.name}</h1>
          <p className={styles.bikeSubtitle}>
            Customize your bike bundle with compatible accessories. Quantities
            are capped at each accessory&apos;s maximum limit per bike.
          </p>
        </div>

        <PriceTag
          label="Base bike price"
          grossCents={bikeGrossCents}
          netCents={bikeNetCents}
          taxRate={bike.taxRate}
          size="lg"
        />
      </header>

      <div className={styles.layout}>
        <div className={styles.accessoriesColumn}>
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                Compatible accessories ({compatible.length})
              </h2>
              <p className={styles.sectionLead}>
                Use the sliders to pick quantities for accessories that fit{" "}
                {bike.frameType} frames.
              </p>
            </div>

            <ul className={styles.accessoryList} role="list">
              {compatible.map((accessory) => {
                const quantity = quantities[accessory.id] ?? 0;
                const unitGrossCents = calculateUnitGrossCents(
                  accessory.price,
                  accessory.taxRate,
                );
                const lineSummary = calculateLineSummary(
                  accessory.price,
                  accessory.taxRate,
                  quantity,
                );

                return (
                  <li key={accessory.id} className={styles.accessoryItem}>
                    <ProductCard
                      title={accessory.name}
                      headingLevel="h3"
                      selected={quantity > 0}
                      badge={
                        quantity > 0 ? (
                          <Badge variant="success" size="sm">
                            Selected ×{quantity}
                          </Badge>
                        ) : (
                          <Badge variant="neutral" size="sm">
                            Compatible
                          </Badge>
                        )
                      }
                      price={
                        <PriceTag
                          grossCents={unitGrossCents}
                          taxRate={accessory.taxRate}
                          unitSuffix="/ unit"
                          size="sm"
                        />
                      }
                      footer={
                        quantity > 0 ? (
                          <span className={styles.lineSubtotal}>
                            Line total: {formatCurrency(lineSummary.grossCents)}
                          </span>
                        ) : (
                          <span className={styles.lineMuted}>
                            Not selected (0 of {accessory.maxAmount})
                          </span>
                        )
                      }
                      className={styles.accessoryCard}
                    >
                      <QuantitySlider
                        label={`${accessory.name} quantity`}
                        value={quantity}
                        min={0}
                        max={accessory.maxAmount}
                        step={1}
                        hint={`Up to ${accessory.maxAmount} per bike`}
                        onChange={(nextValue) =>
                          handleQuantityChange(accessory, nextValue)
                        }
                      />
                    </ProductCard>
                  </li>
                );
              })}
            </ul>
          </section>

          {incompatible.length > 0 ? (
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  Incompatible accessories ({incompatible.length})
                </h2>
                <p className={styles.sectionLead}>
                  Shown for transparency so you can see why these accessories
                  cannot be added to a {bike.frameType} bike.
                </p>
              </div>

              <ul className={styles.accessoryList} role="list">
                {incompatible.map((accessory) => {
                  const unitGrossCents = calculateUnitGrossCents(
                    accessory.price,
                    accessory.taxRate,
                  );
                  const reason =
                    getIncompatibilityReason(bike, accessory) ?? undefined;

                  return (
                    <li key={accessory.id} className={styles.accessoryItem}>
                      <ProductCard
                        title={accessory.name}
                        headingLevel="h3"
                        disabled
                        disabledReason={reason}
                        badge={
                          <Badge variant="neutral" size="sm">
                            Incompatible
                          </Badge>
                        }
                        price={
                          <PriceTag
                            grossCents={unitGrossCents}
                            taxRate={accessory.taxRate}
                            unitSuffix="/ unit"
                            size="sm"
                            align="end"
                          />
                        }
                        className={styles.accessoryCard}
                      >
                        <QuantitySlider
                          label={`${accessory.name} quantity`}
                          value={0}
                          min={0}
                          max={accessory.maxAmount}
                          step={1}
                          disabled
                          onChange={() => {}}
                        />
                      </ProductCard>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className={styles.summary} aria-labelledby={summaryHeadingId}>
          <h2 id={summaryHeadingId} className={styles.summaryTitle}>
            Bundle summary
          </h2>

          <dl className={styles.breakdownList}>
            <div className={styles.breakdownRow}>
              <dt className={styles.breakdownLabel}>{bike.name}</dt>
              <dd className={styles.breakdownValue}>
                {formatCurrency(bikeGrossCents)}
              </dd>
            </div>

            {selectedPricedAccessories.map(({ accessory, quantity }) => {
              const line = calculateLineSummary(
                accessory.price,
                accessory.taxRate,
                quantity,
              );
              return (
                <div key={accessory.id} className={styles.breakdownRow}>
                  <dt className={styles.breakdownLabel}>
                    {quantity} × {accessory.name}
                  </dt>
                  <dd className={styles.breakdownValue}>
                    {formatCurrency(line.grossCents)}
                  </dd>
                </div>
              );
            })}
          </dl>

          {selectedPricedAccessories.length === 0 ? (
            <p className={styles.emptyAccessories}>
              No accessories selected yet — you can still add the bike on its
              own.
            </p>
          ) : null}

          <div
            className={styles.totalsBox}
            aria-live="polite"
            aria-atomic="true"
          >
            <div className={styles.taxRow}>
              <span>Net subtotal</span>
              <span>{formatCurrency(bundlePrice.netCents)}</span>
            </div>
            <div className={styles.taxRow}>
              <span>VAT</span>
              <span>{formatCurrency(bundlePrice.taxCents)}</span>
            </div>
            <PriceTag
              label="Bundle total"
              grossCents={bundlePrice.grossCents}
              taxRate={bike.taxRate}
              size="lg"
            />
          </div>

          <div className={styles.summaryActions}>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleAddBundleToCart}
            >
              Add bundle to cart
            </Button>

            {selectedAccessoryUnits > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={handleResetAccessories}
              >
                Reset accessories
              </Button>
            ) : null}
          </div>

          {addedNotice ? (
            <Alert
              variant="success"
              title="Bundle added to cart"
              action={
                <ButtonLink href="/cart" variant="primary" size="sm">
                  Go to cart
                </ButtonLink>
              }
            >
              Added {bike.name} with {addedNotice.accessoryUnits}{" "}
              {addedNotice.accessoryUnits === 1 ? "accessory" : "accessories"} (
              {formatCurrency(addedNotice.grossCents)}).
            </Alert>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
