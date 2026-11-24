"use client";

import { useActionState } from "react";
import { CustomerFields } from "../customer-fields";
import type { CustomerValues } from "../customer-details";
import { updateCustomerDetails } from "./customer-action";
import styles from "./job.module.css";

export function CustomerForm({ jobId, version, values }: {
  jobId: string;
  version: string;
  values: CustomerValues;
}) {
  const [state, action, pending] = useActionState(updateCustomerDetails.bind(null, jobId, version), {});

  return (
    <form action={action} className={styles.workForm}>
      <CustomerFields values={state.values ?? values} disabled={pending} fieldClassName={styles.field} />
      <div className={styles.actions}>
        <button type="submit" disabled={pending}>{pending ? "Sparar…" : "Spara kunduppgifter"}</button>
      </div>
      {state.error && <p role="alert">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
