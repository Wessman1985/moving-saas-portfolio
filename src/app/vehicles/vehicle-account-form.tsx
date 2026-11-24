"use client";

import { useActionState, useRef, useState } from "react";
import styles from "../jobs/new/quote.module.css";

type State = { error?: string; message?: string };

export function VehicleAccountForm({ action, account }: {
  action: (state: State, form: FormData) => Promise<State>;
  account: { email: string; active: boolean } | null;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const password = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const [generated, setGenerated] = useState(false);

  function suggestPassword() {
    if (!password.current) return;
    const random = crypto.getRandomValues(new Uint8Array(16));
    const hex = Array.from(random, value => value.toString(16).padStart(2, "0")).join("");
    password.current.value = `V!${hex}`;
    setVisible(true);
    setGenerated(true);
    password.current.focus();
  }
  return (
    <details>
      <summary>Fordonskonto</summary>
      <form action={submit} className={styles.form}>
        <fieldset disabled={pending}>
          <legend>Inloggning på surfplattan</legend>
          {account ? <>
            <p>{account.email} · {account.active ? "Aktivt" : "Avstängt"}</p>
            <button type="submit">{account.active ? "Stäng av konto" : "Aktivera konto"}</button>
          </> : <>
            <label>E-post<input name="email" type="email" autoComplete="off" required /></label>
            <label>Lösenord<input ref={password} name="password" type={visible ? "text" : "password"}
              autoComplete="new-password" minLength={12} maxLength={128} required onChange={() => setGenerated(false)} /></label>
            <button type="button" onClick={suggestPassword}>Generera lösenord</button>
            <button type="button" onClick={() => setVisible(!visible)}>{visible ? "Dölj lösenord" : "Visa lösenord"}</button>
            {generated && <p role="status">Lösenordsfältet är ifyllt. Klicka på Skapa fordonskonto för att spara kontot.</p>}
            <button type="submit">Skapa fordonskonto</button>
          </>}
          {state.error && <p role="alert">{state.error}</p>}
          {state.message && <p role="status">{state.message}</p>}
        </fieldset>
      </form>
    </details>
  );
}
