"use client";

import { useActionState } from "react";
import { Button } from "../../components/ui/button";
import styles from "../jobs/new/quote.module.css";

type State = { message?: string; error?: string };

export function AccountForm({ action, setup = false }: {
  action: (state: State, form: FormData) => Promise<State>;
  setup?: boolean;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className={setup ? styles.form : `${styles.form} ${styles.editorForm}`}>
      <fieldset disabled={pending}>
        <legend>{setup ? "Första administratören" : "Nytt personalkonto"}</legend>
        {setup && <label>Startnyckel<input name="setupToken" type="password" autoComplete="off" required /></label>}
        <label>Namn<input name="name" autoComplete="name" maxLength={100} required /></label>
        <label>E-post<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
        <label>Lösenord<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
        {setup ? (
          <button type="submit">{pending ? "Sparar…" : "Skapa konto"}</button>
        ) : (
          <Button type="submit" className="justify-self-start" disabled={pending}>{pending ? "Sparar…" : "Skapa konto"}</Button>
        )}
        {state.error && <p role="alert" className={styles.error}>{state.error}</p>}
        {state.message && <p role="status">{state.message}</p>}
      </fieldset>
    </form>
  );
}
