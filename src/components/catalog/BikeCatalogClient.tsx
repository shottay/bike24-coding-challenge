"use client";

import { useId, useMemo, useState } from "react";
import { Badge, Button, PriceTag, ProductCard } from "@/components/ui";
import { filterBikes, getAvailableFrameTypes } from "@/domain/catalogFilter";
import { calculateUnitGrossCents } from "@/domain/pricing";
import type { Bike, FrameType } from "@/domain/types";
import styles from "./BikeCatalogClient.module.css";

export interface BikeCatalogClientProps {
  readonly bikes: readonly Bike[];
}

type FrameFilterValue = "ALL" | FrameType;

export function BikeCatalogClient({ bikes }: BikeCatalogClientProps) {
  const searchInputId = useId();
  const frameSelectId = useId();

  const [query, setQuery] = useState("");
  const [frameType, setFrameType] = useState<FrameFilterValue>("ALL");

  const frameTypes = useMemo(() => getAvailableFrameTypes(bikes), [bikes]);

  const filteredBikes = useMemo(
    () => filterBikes(bikes, { query, frameType }),
    [bikes, query, frameType],
  );

  const hasActiveFilters = query.trim().length > 0 || frameType !== "ALL";

  const handleResetFilters = () => {
    setQuery("");
    setFrameType("ALL");
  };

  return (
    <div className={styles.catalog}>
      <div className={styles.intro}>
        <h1 className={styles.heading}>Find your bike</h1>
        <p className={styles.lead}>
          Search by model name or filter by frame type, then select a bike to
          configure compatible accessories.
        </p>
      </div>

      <div role="search" className={styles.searchPanel} aria-label="Bike catalog filters">
        <form
          className={styles.filterForm}
          onSubmit={(event) => event.preventDefault()}
        >
          <div className={styles.field}>
            <label htmlFor={searchInputId} className={styles.label}>
              Search by bike name
            </label>
            <input
              id={searchInputId}
              name="q"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="e.g. Touring, Carbon, CargoLine"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              className={styles.input}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor={frameSelectId} className={styles.label}>
              Frame type
            </label>
            <select
              id={frameSelectId}
              name="frameType"
              value={frameType}
              onChange={(event) =>
                setFrameType(event.currentTarget.value as FrameFilterValue)
              }
              className={styles.select}
            >
              <option value="ALL">All frame types</option>
              {frameTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters ? (
            <div className={styles.resetAction}>
              <Button variant="secondary" onClick={handleResetFilters}>
                Reset filters
              </Button>
            </div>
          ) : null}
        </form>
      </div>

      <div className={styles.resultsBar}>
        <p className={styles.resultCount} role="status">
          Showing {filteredBikes.length} of {bikes.length}{" "}
          {bikes.length === 1 ? "bike" : "bikes"}
        </p>
      </div>

      {filteredBikes.length === 0 ? (
        <section className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>No bikes match your filters</h2>
          <p className={styles.emptyText}>
            Try a different model name or switch back to all frame types to see
            the full catalog.
          </p>
          <Button variant="primary" onClick={handleResetFilters}>
            Clear filters
          </Button>
        </section>
      ) : (
        <ul className={styles.grid} role="list">
          {filteredBikes.map((bike) => {
            const grossCents = calculateUnitGrossCents(
              bike.price,
              bike.taxRate,
            );

            return (
              <li key={bike.id} className={styles.gridItem}>
                <ProductCard
                  title={bike.name}
                  headingLevel="h2"
                  href={`/bikes/${bike.id}`}
                  badge={
                    <Badge variant="brand" size="sm">
                      {bike.frameType}
                    </Badge>
                  }
                  price={
                    <PriceTag
                      grossCents={grossCents}
                      taxRate={bike.taxRate}
                      size="md"
                    />
                  }
                  footer={
                    <>
                      <span className={styles.footerNote}>
                        Compatible accessories available
                      </span>
                      <span className={styles.ctaHint} aria-hidden="true">
                        Configure bike →
                      </span>
                    </>
                  }
                  className={styles.bikeCard}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
