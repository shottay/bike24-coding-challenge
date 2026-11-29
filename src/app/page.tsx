import { BikeCatalogClient } from "@/components/catalog/BikeCatalogClient";
import { Alert } from "@/components/ui";
import type { Bike } from "@/domain/types";
import { getBikes } from "@/lib/catalog";

export default async function HomePage() {
  let bikes: readonly Bike[] | null = null;

  try {
    bikes = await getBikes();
  } catch {
    bikes = null;
  }

  if (!bikes) {
    return (
      <section>
        <h1>Bike Catalog</h1>
        <Alert variant="error" title="Catalog temporarily unavailable">
          We could not load the bike catalog right now. Please refresh the page
          and try again.
        </Alert>
      </section>
    );
  }

  return <BikeCatalogClient bikes={bikes} />;
}
