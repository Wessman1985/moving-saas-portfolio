"use client";

import { useActionState, useState } from "react";
import { Button } from "../../components/ui/button";
import styles from "../jobs/new/quote.module.css";

type State = { message?: string; error?: string };

export function RoleForm({ action, role, hasTemporaryRole }: {
  action: (state: State, form: FormData) => Promise<State>;
  role: "admin" | "staff" | "superadmin";
  hasTemporaryRole: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const [selectedKind, setKind] = useState("fixed");
  const kind = selectedKind === "revoke" && !hasTemporaryRole ? "fixed" : selectedKind;

  return (
    <details>
      <summary>Ändra roll</summary>
      <form action={submit} className={`${styles.form} ${styles.editorForm} mt-2`}>
        <fieldset disabled={pending}>
          <legend>Behörighet</legend>
          <label>Typ av ändring
            <select name="kind" value={kind} onChange={event => setKind(event.target.value)}>
              <option value="fixed">Fast roll</option>
              {role !== "superadmin" && <option value="temporary">Tillfällig roll</option>}
              {hasTemporaryRole && <option value="revoke">Avsluta tillfällig roll</option>}
            </select>
          </label>
          {kind !== "revoke" && <label>Roll
            <select key={kind} name="role" defaultValue={role}>
              <option value="staff">Personal</option>
              <option value="admin">Admin</option>
              {kind === "fixed" && <option value="superadmin">Superadmin</option>}
            </select>
          </label>}
          {kind === "temporary" && <label>Gäller till (svensk tid)
            <input type="datetime-local" name="expiresAt" required />
          </label>}
          {kind === "fixed" && hasTemporaryRole && <p>Den tillfälliga rollen avslutas när du sparar.</p>}
          <Button type="submit" className="justify-self-start" disabled={pending}>
            {pending ? "Sparar…" : "Spara rolländring"}
          </Button>
          {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
          {state.message && <p role="status">{state.message}</p>}
        </fieldset>
      </form>
    </details>
  );
}
