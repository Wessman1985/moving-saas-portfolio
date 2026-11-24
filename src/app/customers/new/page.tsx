import { requireAdmin } from "../../../lib/access";
import Link from "next/link";
import { CustomerEditor } from "../customer-editor";
import styles from "../../jobs/new/quote.module.css";

export default async function NewCustomerPage() {
  await requireAdmin();
  return (
    <main className={styles.page}>
      <Link href="/customers">← Kunder</Link>
      <h1>Ny kund</h1>
      <CustomerEditor />
    </main>
  );
}
