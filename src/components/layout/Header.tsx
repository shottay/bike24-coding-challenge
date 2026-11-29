"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import styles from "./Header.module.css";

export function Header() {
  const pathname = usePathname();
  const { isHydrated, totalItemCount } = useCart();

  const isCatalogCurrent = pathname === "/";
  const isCartCurrent = pathname === "/cart";

  return (
    <header className={styles.stickyRoot}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to main content
      </a>

      <div className={styles.bar}>
        <div className={`container ${styles.inner}`}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true">
              B24
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandName}>BIKE24</span>{" "}
              <span className={styles.brandSub}>Bundle Configurator</span>
            </span>
          </Link>

          <nav aria-label="Primary">
            <ul className={styles.navList}>
              <li>
                <Link
                  href="/"
                  className={styles.navLink}
                  aria-current={isCatalogCurrent ? "page" : undefined}
                >
                  Catalog
                </Link>
              </li>
              <li>
                <Link
                  href="/cart"
                  className={styles.navLink}
                  aria-current={isCartCurrent ? "page" : undefined}
                >
                  <span>Cart</span>{" "}
                  <span className={styles.badgeSlot}>
                    {isHydrated ? (
                      <Badge
                        size="sm"
                        variant={totalItemCount > 0 ? "brand" : "neutral"}
                      >
                        {totalItemCount}{" "}
                        <span className="visually-hidden">
                          {totalItemCount === 1 ? "item" : "items"}
                        </span>
                      </Badge>
                    ) : null}
                  </span>
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
