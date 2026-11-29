import type { Metadata } from "next";
import { CartViewClient } from "@/components/cart/CartViewClient";
import { Alert, ButtonLink } from "@/components/ui";
import type { Catalog } from "@/domain/types";
import { getCatalog } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Shopping Cart",
  description: "Review your configured bike bundles and place your order.",
};

export default async function CartPage() {
  let catalog: Catalog | null = null;

  try {
    catalog = await getCatalog();
  } catch {
    catalog = null;
  }

  if (!catalog) {
    return (
      <section>
        <h1>Shopping Cart</h1>
        <Alert
          variant="error"
          title="Cart temporarily unavailable"
          action={
            <ButtonLink href="/" variant="secondary" size="sm">
              Back to bike catalog
            </ButtonLink>
          }
        >
          We could not load current product catalog prices right now. Please
          refresh the page and try again.
        </Alert>
      </section>
    );
  }

  return (
    <CartViewClient bikes={catalog.bikes} accessories={catalog.accessories} />
  );
}
