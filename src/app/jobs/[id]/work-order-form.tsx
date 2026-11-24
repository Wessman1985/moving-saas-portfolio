"use client";

import { useActionState, useState } from "react";
import { maxActualMinutes, splitDuration } from "../../../lib/duration";
import { DurationFields } from "../duration-fields";
import { saveWorkOrder } from "./work-order-actions";
import styles from "./job.module.css";

type ChecklistItem = { id: string; label: string; completed: boolean };

function ChecklistCheckbox({ item }: { item: ChecklistItem }) {
  const [checked, setChecked] = useState(item.completed);
  return (
    <label className={styles.check}>
      <input type="checkbox" name="completedItem" value={item.id}
        checked={checked} onChange={(event) => setChecked(event.target.checked)} />
      {item.label}
    </label>
  );
}

export function WorkOrderForm({
  id, version, editable, completed, hourly, actualMinutes, items,
}: {
  id: string;
  version: string;
  editable: boolean;
  completed: boolean;
  hourly: boolean;
  actualMinutes: number | null;
  items: ChecklistItem[];
}) {
  const [state, action, pending] = useActionState(saveWorkOrder.bind(null, id, version), {});
  const actual = actualMinutes == null ? null : splitDuration(actualMinutes);
  const [name, setName] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  return (
    <section aria-labelledby="work-order-heading">
      <h2 id="work-order-heading">{editable ? "Arbetsorder" : "Checklista"}</h2>
      {editable ? (
        <form action={action} className={styles.workForm}>
          <fieldset disabled={pending}>
            <legend>Checklista</legend>
            {items.map((item) => <ChecklistCheckbox key={item.id} item={item} />)}
          </fieldset>

          <DurationFields prefix="actual" label="Faktisk tid för kunddebitering" disabled={pending}
            maxMinutes={maxActualMinutes} initialHours={actual?.hours.toString()}
            initialMinutes={actual?.minutes.toString()} />
          {hourly && <p>Faktisk arbetstid krävs vid godkännande av timpris.</p>}

          {completed && <fieldset disabled={pending}>
            <legend>Kundgodkännande</legend>
            <label className={styles.check}>
              <input type="checkbox" name="customerConfirmed" value="yes" checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)} />
              Kunden godkänner det utförda arbetet
            </label>
            <label className={styles.field}>
              Kundens namn
              <input name="approvedByName" maxLength={200} value={name}
                onChange={(event) => setName(event.target.value)} />
            </label>
          </fieldset>}

          <div className={styles.actions}>
            <button type="submit" name="intent" value="save" disabled={pending}>Spara arbetsorder</button>
            {completed ? (
              <button type="submit" name="intent" value="approve" disabled={pending}>Spara godkännande</button>
            ) : (
              <button type="submit" name="intent" value="complete" disabled={pending}>Markera som utförd</button>
            )}
            {pending && <span role="status">Sparar…</span>}
          </div>
        </form>
      ) : (
        items.length > 0 ? (
          <ul>
            {items.map((item) => (
              <li key={item.id}>{item.label} · {item.completed ? "Klar" : "Ej klar"}</li>
            ))}
          </ul>
        ) : <p>Inga checklistpunkter sparades.</p>
      )}
      {state.message && <p role="status">{state.message}</p>}
      {state.error && <p role="alert">{state.error}</p>}
    </section>
  );
}
