"use client";

import { useActionState, useState } from "react";
import { assignStaff } from "./staff-action";
import styles from "./job.module.css";

export function StaffForm({ id, version, people, assigned }: {
  id: string;
  version: string;
  people: { id: string; name: string }[];
  assigned: string[];
}) {
  const [state, action, pending] = useActionState(assignStaff.bind(null, id, version), {});
  const [draft, setDraft] = useState<string[]>();
  const selected = draft ?? assigned;

  if (!people.length) return <p>Det finns inga registrerade användare att tilldela.</p>;

  return (
    <form action={action} className={styles.workForm}>
      <fieldset disabled={pending}>
        <legend>Tilldela personal</legend>
        {people.map((person) => (
          <label key={person.id} className={styles.check}>
            <input type="checkbox" name="staffId" value={person.id} checked={selected.includes(person.id)}
              onChange={(event) => setDraft(event.target.checked
                ? [...selected, person.id]
                : selected.filter((id) => id !== person.id))} />
            {person.name}
          </label>
        ))}
        <div className={styles.actions}>
          <button type="submit">{pending ? "Sparar…" : "Spara personal"}</button>
        </div>
      </fieldset>
      {state.error && <p role="alert">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
