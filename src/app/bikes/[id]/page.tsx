import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BikeConfiguratorClient } from "@/components/configurator/BikeConfiguratorClient";
import { Alert, ButtonLink } from "@/components/ui";
import type { Accessory, Bike } from "@/domain/types";
import { getAccessories, getBikeById } from "@/lib/catalog";
import styles from "./not-found.module.css";

interface BikePageProps {
  readonly params: Promise<{ readonly id: string }>;
}

export async function generateMetadata({
  params,
}: BikePageProps): Promise<Metadata> {
  const { id } = await params;

  try {
    const bike = await getBikeById(id);
    if (!bike) {
      return { title: "Bike not found" };
    }
    return {
      title: bike.name,
      description: `Configure ${bike.name} (${bike.frameType}) with compatible accessories.`,
    };
  } catch {
    return { title: "Bike Configurator" };
  }
}

export default async function BikeConfiguratorPage({ params }: BikePageProps) {
  const { id } = await params;

  let bike: Bike | null = null;
  let accessories: readonly Accessory[] | null = null;
  let loadFailed = false;

  try {
    const [loadedBike, loadedAccessories] = await Promise.all([
      getBikeById(id),
      getAccessories(),
    ]);
    bike = loadedBike;
    accessories = loadedAccessories;
  } catch {
    loadFailed = true;
  }

  if (loadFailed || !accessories) {
    return (
      <section className={styles.fallback}>
        <h1 className={styles.heading}>Bike Configurator</h1>
        <Alert variant="error" title="Configurator temporarily unavailable">
          We could not load the bike or accessory catalog right now. Please
          refresh the page or return to the catalog.
        </Alert>
        <div>
          <ButtonLink href="/" variant="secondary">
            Back to bike catalog
          </ButtonLink>
        </div>
      </section>
    );
  }

  if (!bike) {
    notFound();
  }

  return <BikeConfiguratorClient bike={bike} accessories={accessories} />;
}
