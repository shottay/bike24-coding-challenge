import { Alert, ButtonLink } from "@/components/ui";
import styles from "./not-found.module.css";

export default function BikeNotFound() {
  return (
    <section className={styles.fallback}>
      <h1 className={styles.heading}>Bike not found</h1>
      <Alert variant="info" title="Unknown bike model">
        The bike you requested does not exist in our catalog. Return to the
        catalog to pick an available model.
      </Alert>
      <div>
        <ButtonLink href="/" variant="primary">
          Back to bike catalog
        </ButtonLink>
      </div>
    </section>
  );
}
