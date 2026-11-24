"use client";

import { useActionState } from "react";
import { Button } from "../../components/ui/button";
import { CustomerFields } from "../jobs/customer-fields";
import type { CustomerValues } from "../jobs/customer-details";
import styles from "../jobs/new/quote.module.css";
import { deleteCustomer, saveCustomer, setCustomerArchived } from "./actions";
import "../ui.css";

type Target = { id: string; version: string };

export function CustomerEditor({ target = null, values, warning }: {
  target?: Target | null;
  values?: CustomerValues;
  warning?: string | null;
}) {
  const [state, action, pending] = useActionState(saveCustomer.bind(null, target), {});

  return (
    <form className={`${styles.form} ${styles.editorForm}`} action={action}>
      <CustomerFields values={state.values ?? values} disabled={pending} showReference={false} />
      <fieldset disabled={pending}>
        <legend>Intern bokningsvarning</legend>
        <label>
          Anteckning inför nästa bokning
          <textarea name="bookingWarning" rows={3} maxLength={500} defaultValue={state.warning ?? warning ?? ""} />
        </label>
      </fieldset>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Sparar…" : "Spara kund"}</Button>
    </form>
  );
}

export function CustomerDeletion({ target, jobCount }: { target: Target; jobCount: number }) {
  const [state, action, pending] = useActionState(deleteCustomer.bind(null, target), {});

  if (jobCount > 0) {
    return <p>Kunden är kopplad till uppdrag och kan inte raderas.</p>;
  }

  return (
    <details className={styles.customerSearch}>
      <summary>Radera kund</summary>
      <form action={action} className={styles.form}>
        <p>Kundposten tas bort permanent.</p>
        <button type="submit" disabled={pending}>{pending ? "Raderar…" : "Bekräfta radering"}</button>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
      </form>
    </details>
  );
}

export function CustomerArchive({ target, archived }: { target: Target; archived: boolean }) {
  const [state, action, pending] = useActionState(setCustomerArchived.bind(null, target, !archived), {});

  return (
    <form action={action} className={`${styles.form} mt-5 grid gap-3 justify-items-start`}>
      <p>{archived ? "Kunden är arkiverad." : "Arkivering döljer kunden i offertsökningen och behåller uppdragshistoriken."}</p>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Sparar…" : archived ? "Återaktivera kund" : "Arkivera kund"}
      </Button>
      {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
    </form>
  );
}
