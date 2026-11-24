import { RequestForm } from "./request-form";
import styles from "../jobs/new/quote.module.css";

export default async function PublicQuoteRequestPage({ searchParams }: { searchParams: Promise<{ tack?: string }> }) {
  return (
    <main className={styles.page}>
      <h1>Begär offert för flytt</h1>
      {(await searchParams).tack === "1"
        ? <p role="status">Tack! Vi har tagit emot din offertförfrågan och återkommer till dig.</p>
        : <RequestForm />}
    </main>
  );
}
