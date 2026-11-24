"use client";

import { useActionState } from "react";
import styles from "../../../jobs/new/quote.module.css";

type State = { error?: string; message?: string };
type Action = (state: State, form: FormData) => Promise<State>;

const fields = [
  ["name", "Namn", 100],
  ["address", "Adress", 200],
  ["postalCode", "Postnummer", 20],
  ["city", "Ort", 100],
  ["phone", "Telefonnummer", 40],
  ["bank", "Bank", 100],
  ["clearing", "Clearingnummer", 10],
  ["account", "Bankkontonummer", 30],
] as const;

export function ProfileForm({ action, values }: {
  action: Action;
  values: Record<(typeof fields)[number][0], string | null>;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className={styles.form} autoComplete="off">
      <fieldset disabled={pending}>
        <legend>Kontakt- och bankuppgifter</legend>
        {fields.map(([name, label, maxLength]) => (
          <label key={name}>{label}
            <input name={name} defaultValue={values[name] ?? ""} maxLength={maxLength}
              required={name === "name"} type={name === "phone" ? "tel" : "text"}
              inputMode={name === "clearing" || name === "account" ? "numeric" : undefined} />
          </label>
        ))}
        <button type="submit">{pending ? "Sparar…" : "Spara personaluppgifter"}</button>
        {state.error && <p role="alert">{state.error}</p>}
        {state.message && <p role="status">{state.message}</p>}
      </fieldset>
    </form>
  );
}

export function ArchiveForm({ action, archived }: { action: Action; archived: boolean }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className={styles.form}>
      <fieldset disabled={pending}>
        <legend>Personalkonto</legend>
        {archived ? <p>Kontot är arkiverat.</p> : (
          <label><input type="checkbox" name="confirm" required /> Stäng åtkomsten och behåll uppdrag och tidrapporter.</label>
        )}
        <button type="submit">{archived ? "Återaktivera konto" : "Arkivera konto"}</button>
        {state.error && <p role="alert">{state.error}</p>}
        {state.message && <p role="status">{state.message}</p>}
      </fieldset>
    </form>
  );
}
