"use client";

import { useActionState } from "react";
import { saveJobItem, type JobItemFields } from "./job-item-action";
import styles from "./job.module.css";

type Item = JobItemFields & { id: string };

const defaults: JobItemFields = { description: "", quantity: "1", unitPrice: "", vatPercent: "25" };
const fields = [
  ["description", "Beskrivning", 200],
  ["quantity", "Antal", 11],
  ["unitPrice", "À-pris (kr exkl. moms)", 13],
  ["vatPercent", "Moms (%)", 6],
] as const;

function ItemForm({ jobId, version, item }: { jobId: string; version: string; item?: Item }) {
  const [state, action, pending] = useActionState(
    saveJobItem.bind(null, jobId, version, item?.id ?? null), {},
  );
  const values = state.values ?? item ?? defaults;

  return (
    <form action={action} className={styles.workForm}>
      <fieldset disabled={pending}>
        <legend>{item?.description ?? "Ny rad"}</legend>
        {fields.map(([name, label, maxLength]) => (
          <label className={styles.field} key={name}>
            {label}
            <input name={name} defaultValue={values[name]} maxLength={maxLength} required
              inputMode={name === "description" ? undefined : "decimal"} />
          </label>
        ))}
        <div className={styles.actions}>
          <button type="submit" name="intent" value="save">
            {pending ? "Sparar…" : item ? "Spara rad" : "Lägg till rad"}
          </button>
          {item && <button type="submit" name="intent" value="remove" formNoValidate>Ta bort rad</button>}
        </div>
        {state.message && <p role="status">{state.message}</p>}
        {state.error && <p role="alert">{state.error}</p>}
      </fieldset>
    </form>
  );
}

export function JobItems({ jobId, version, editable, items }: {
  jobId: string;
  version: string;
  editable: boolean;
  items: Item[];
}) {
  return (
    <section aria-labelledby="job-items-heading">
      <h2 id="job-items-heading">Material och tillägg</h2>
      {editable ? (
        <div className={styles.workForm}>
          {items.map((item) => <ItemForm key={item.id} jobId={jobId} version={version} item={item} />)}
          <ItemForm jobId={jobId} version={version} />
        </div>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id}>{item.description} · {item.quantity.replace(".", ",")} ×{" "}
              {item.unitPrice.replace(".", ",")} kr exkl. moms · {item.vatPercent.replace(".", ",")} % moms</li>
          ))}
        </ul>
      )}
    </section>
  );
}
