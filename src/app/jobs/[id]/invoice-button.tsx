"use client";

import { useActionState } from "react";
import { prepareInvoice } from "./invoice-actions";
import styles from "./job.module.css";

export function InvoiceButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(prepareInvoice.bind(null, id), {});
  return (
    <form action={action}>
      <div className={styles.actions}>
        <button type="submit" disabled={pending}>
          {pending ? "Skapar…" : "Skapa fakturaunderlag"}
        </button>
      </div>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
